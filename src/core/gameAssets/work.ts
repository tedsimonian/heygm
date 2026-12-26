import { mkdir, realpath, rm, stat } from "node:fs/promises";
import { dirname, isAbsolute, join, relative } from "node:path";
import { placeOf } from "../image/pictureFiles";
import { endingsOf, fileReport } from "./assetFacts";
import {
  type CheckResult,
  checkAssets,
  checksumOf,
  creditsText,
  endingOf,
  readInside,
  readyPlace,
} from "./checks";
import { findProjects } from "./engines";
import { chooseProject, type ImportResult, importAssets } from "./importAssets";
import {
  ASSET_FOLDERS,
  ASSET_KINDS,
  type AssetKind,
  type AssetRecord,
  AssetRefusal,
  CREDITS_FILE,
  GODOT_IGNORE_FILE,
  nameProblem,
  parseRecord,
  RECORDS_FILE,
  type Records,
  RULES_FILE,
  readRecords,
  readRules,
  replaceFile,
  SOUND_STYLE_FILE,
  SOUND_STYLE_START,
  STARTING_RULES,
  withRecordsLock,
  writeRecords,
} from "./records";

/**
 * The assets command's work on one game's folder (docs/game-assets.md). It
 * runs in the command's own process, so reading a large picture never holds
 * the app, and writes only inside the task's working copy.
 */

const there = (path: string) =>
  stat(path).then(
    () => true,
    () => false,
  );

/**
 * The game's folder: the nearest one at or above the shell's that keeps
 * asset records, else the working copy itself.
 */
export async function gameFolder(cwd: string, workingCopy: string): Promise<string> {
  const top = await realpath(workingCopy);
  const from = await realpath(cwd || workingCopy).catch(() => top);
  const rel = relative(top, from);
  // i18n-exempt: every sentence below is read by a crewmate, in English
  if (rel === ".." || rel.startsWith("../") || rel.startsWith("..\\") || isAbsolute(rel))
    throw new AssetRefusal("Run this from inside the task's working copy.");
  for (let folder = from; ; folder = dirname(folder)) {
    if (await there(join(folder, RECORDS_FILE))) return folder;
    if (folder === top) return top;
  }
}

const NONE: Records = { assets: [], bad: [], extra: {} };

async function recordsOf(root: string): Promise<Records> {
  const records = await readRecords(root);
  if (!records)
    throw new AssetRefusal("This game has no asset folder yet. Run init in the game's folder.");
  return records;
}

/** Makes the asset folder's missing parts; what is there stays. */
export async function initAssets(root: string): Promise<string[]> {
  return withRecordsLock(root, async () => {
    const made: string[] = [];
    for (const folder of ASSET_FOLDERS) {
      if (await there(join(root, folder))) continue;
      await mkdir(join(root, folder), { recursive: true });
      made.push(folder);
    }
    if (!(await there(join(root, RULES_FILE)))) {
      await replaceFile(join(root, RULES_FILE), `${JSON.stringify(STARTING_RULES, null, 2)}\n`);
      made.push(RULES_FILE);
    }
    if (!(await there(join(root, SOUND_STYLE_FILE)))) {
      await replaceFile(join(root, SOUND_STYLE_FILE), SOUND_STYLE_START);
      made.push(SOUND_STYLE_FILE);
    }
    if (!(await there(join(root, GODOT_IGNORE_FILE))))
      await replaceFile(join(root, GODOT_IGNORE_FILE), "");
    if (!(await readRecords(root))) {
      await writeRecords(root, NONE);
      made.push(RECORDS_FILE);
    }
    return made;
  });
}

export type AddAsset = {
  /** The file to take, as the crewmate named it from its shell's folder. */
  from: string;
  cwd: string;
  /** Folders a source may be in beside the game's: the working copy and the task's own. */
  roots: readonly string[];
  replace: boolean;
  /** The record without its file and checksum, unchecked. */
  record: Record<string, unknown> & { id: string; kind: AssetKind };
};

export type Added = { record: AssetRecord; facts: Record<string, unknown>; warnings: string[] };

/** Takes a file into `art/ready` with its record, or refuses and writes nothing. */
export async function addAsset(root: string, input: AddAsset): Promise<Added> {
  const { id, kind } = input.record;
  const named = nameProblem(id, kind);
  if (named) throw new AssetRefusal(`The name ${id} ${named}.`);
  const ending = endingOf(input.from);
  const files: readonly string[] = ASSET_KINDS[kind].files;
  if (!files.includes(ending))
    throw new AssetRefusal(`A ${kind} is one of ${endingsOf(files)}, not .${ending || "nothing"}.`);
  const source = await readInside(root, input.from, [root, ...input.roots], input.cwd);
  if ("problem" in source) throw new AssetRefusal(`${input.from} ${source.problem}.`);
  const file = readyPlace(input.record, ending);
  const checksum = checksumOf(source.bytes);
  const record = parseRecord({ ...input.record, file, checksum });
  const report = fileReport(source.bytes, ending, record, await readRules(root));
  if (report.errors.length > 0)
    throw new AssetRefusal(`${input.from} ${report.errors.join("; and ")}. Nothing was added.`);
  return withRecordsLock(root, async () => {
    const records = (await readRecords(root)) ?? NONE;
    const before = records.assets.find((asset) => asset.id === id);
    if (before && !input.replace)
      throw new AssetRefusal(
        `${id} already exists. Use --replace to put this file in its place, so the game keeps its name.`,
      );
    const place = await placeOf(file, root, [root]);
    if ("problem" in place) throw new AssetRefusal(`${file} leads outside the game's folder.`);
    const standing = await readInside(root, file);
    if (
      !before &&
      !input.replace &&
      "bytes" in standing &&
      checksumOf(standing.bytes) !== record.checksum
    )
      throw new AssetRefusal(`${file} is there with no record. Use --replace to write over it.`);
    // Checked before the file moves: a record that cannot be written leaves the old file.
    if (records.bad.length > 0) await writeRecords(root, records);
    if (!("bytes" in standing) || checksumOf(standing.bytes) !== record.checksum)
      await replaceFile(place.path, source.bytes);
    // The next try keeps why the earlier ones were refused.
    if (before?.refusals) record.refusals = before.refusals;
    await writeRecords(root, {
      ...records,
      assets: [...records.assets.filter((asset) => asset.id !== id), record],
    });
    // Its old file under another ending would be left with no record.
    if (before && before.file !== file && before.file.startsWith("art/ready/")) {
      const old = await placeOf(before.file, root, [join(root, "art/ready")]);
      if (!("problem" in old)) await rm(old.path, { force: true });
    }
    return { record, facts: report.facts, warnings: report.warnings };
  });
}

/** Changes a record's facts. The file's checksum moves only when the caller says what was edited. */
export async function updateAsset(
  root: string,
  id: string,
  changes: Record<string, unknown>,
): Promise<AssetRecord> {
  return withRecordsLock(root, async () => {
    const records = await recordsOf(root);
    const before = records.assets.find((asset) => asset.id === id);
    if (!before)
      throw new AssetRefusal(`There is no asset ${id}. Run the bare command for a list.`);
    let checksum = before.checksum;
    if (changes.human_edits !== undefined) {
      const read = await readInside(root, before.file);
      if ("problem" in read) throw new AssetRefusal(`${before.file} ${read.problem}.`);
      checksum = checksumOf(read.bytes);
    }
    // Each no is kept beside the ones before it, and a refused piece is a draft again.
    const { refused, ...rest } = changes;
    const refusals =
      refused === undefined
        ? {}
        : { refusals: [...(before.refusals ?? []), refused], status: "draft" };
    const record = parseRecord({ ...before, ...refusals, ...rest, checksum });
    await writeRecords(root, {
      ...records,
      assets: records.assets.map((asset) => (asset.id === id ? record : asset)),
    });
    return record;
  });
}

export async function check(
  root: string,
  release: boolean,
): Promise<{ records: Records; result: CheckResult }> {
  const records = await recordsOf(root);
  return { records, result: await checkAssets(root, records, await readRules(root), release) };
}

export async function importReady(
  root: string,
  named: { engine?: string; project?: string; to?: string; force: boolean; dryRun: boolean },
): Promise<ImportResult & { engine: string; staged: boolean }> {
  const { project, row } = chooseProject(await findProjects(root), named);
  return withRecordsLock(root, async () => {
    const { records, result } = await check(root, false);
    const done = await importAssets(root, records.assets, result.sound, {
      ...(row ? { row } : {}),
      project,
      ...(named.to ? { to: named.to } : {}),
      force: named.force,
      dryRun: named.dryRun,
    });
    return { ...done, engine: row?.name ?? "another engine", staged: row?.staged === true };
  });
}

/** Writes the credits, and names the AI-made assets a store's form asks about. */
export async function writeCredits(
  root: string,
): Promise<{ file: string; credited: number; aiMade: Record<string, string[]> }> {
  const { assets } = await recordsOf(root);
  await replaceFile(join(root, CREDITS_FILE), creditsText(assets));
  const aiMade: Record<string, string[]> = {};
  for (const asset of assets.filter((each) => each.origin === "ai-generated"))
    aiMade[asset.kind] = [...(aiMade[asset.kind] ?? []), asset.id];
  return {
    file: CREDITS_FILE,
    credited: assets.filter((asset) => asset.credit).length,
    aiMade,
  };
}
