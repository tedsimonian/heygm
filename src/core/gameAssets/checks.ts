import { createHash } from "node:crypto";
import { readdir, readFile, stat } from "node:fs/promises";
import { extname, join } from "node:path";
import { placeOf } from "../image/pictureFiles";
import { fileReport } from "./assetFacts";
import { licenseProblems, licenseRule } from "./licenses";
import {
  ASSET_KINDS,
  type AssetRecord,
  type AssetRules,
  LICENSES_DIR,
  nameProblem,
  type Records,
} from "./records";

/** The checks over a whole asset folder (docs/game-assets.md, "The checks"). */

/** The largest file the command reads: past it a game asset is a mistake, not a master. */
export const ASSET_BYTES_MAX = 256 * 1024 * 1024;

export type Finding = { asset: string; problem: string };
export type CheckResult = {
  errors: Finding[];
  warnings: Finding[];
  /** The ids whose file and record are whole, so an import may take them. */
  sound: Set<string>;
};

export const checksumOf = (bytes: Uint8Array): string =>
  `sha256:${createHash("sha256").update(bytes).digest("hex")}`;

/** A file's ending in lower case, with `.jpeg` read as `.jpg`. */
export function endingOf(path: string): string {
  const ending = extname(path).slice(1).toLowerCase();
  return ending === "jpeg" ? "jpg" : ending;
}

/** The `art/ready` place a record's file has, whichever case or folder it was made in. */
export function readyPlace(record: Pick<AssetRecord, "id" | "kind">, ending: string): string {
  return `art/ready/${ASSET_KINDS[record.kind].folder}/${record.id}.${ending}`;
}

/** An asset's bytes from inside the game's folder, or why they cannot be read. */
export async function readInside(
  root: string,
  file: string,
  roots: readonly string[] = [root],
  from: string = root,
): Promise<{ bytes: Buffer } | { problem: string }> {
  // i18n-exempt: the assets command's answers are read by a crewmate, in English
  const place = await placeOf(file, from, roots);
  if ("problem" in place) return { problem: "is outside the game's folder" };
  try {
    const facts = await stat(place.path);
    if (!facts.isFile()) return { problem: "is not a file" };
    if (facts.size > ASSET_BYTES_MAX) return { problem: "is larger than 256 MB" };
    return { bytes: await readFile(place.path) };
  } catch {
    return { problem: "is missing" };
  }
}

async function filesUnder(root: string, folder: string): Promise<string[]> {
  const entries = await readdir(join(root, folder), { withFileTypes: true }).catch(() => []);
  const found: string[] = [];
  for (const entry of entries) {
    if (entry.name.startsWith(".")) continue;
    const path = `${folder}/${entry.name}`;
    if (entry.isDirectory()) found.push(...(await filesUnder(root, path)));
    else found.push(path);
  }
  return found;
}

/** Every asset's file, name and record, and with `release` everything that stops a release. */
export async function checkAssets(
  root: string,
  records: Records,
  rules: AssetRules,
  release: boolean,
): Promise<CheckResult> {
  // i18n-exempt: every sentence below is read by a crewmate, in English
  const errors: Finding[] = records.bad.map(({ id, problem }) => ({
    asset: id,
    problem: `its record cannot be read: ${problem}`,
  }));
  const warnings: Finding[] = [];
  const sound = new Set<string>();
  const atRelease = release ? errors : warnings;
  const ids = new Set<string>();
  const claimed = new Set<string>();
  for (const record of records.assets) {
    const own: string[] = [];
    const named = nameProblem(record.id, record.kind);
    if (named) own.push(`its name ${named}`);
    if (ids.has(record.id)) own.push("has two records");
    ids.add(record.id);
    claimed.add(record.file);
    const ending = endingOf(record.file);
    if (!(ASSET_KINDS[record.kind].files as readonly string[]).includes(ending))
      own.push(`a ${record.kind} cannot be a .${ending} file`);
    else if (record.file !== readyPlace(record, ending))
      own.push(`its file should be ${readyPlace(record, ending)}`);
    const read = await readInside(root, record.file);
    if ("problem" in read) own.push(`its file ${read.problem}`);
    else {
      if (checksumOf(read.bytes) !== record.checksum)
        own.push(
          "its file changed since it was recorded; run set with --human-edits to say what changed",
        );
      const report = fileReport(read.bytes, ending, record, rules);
      own.push(...report.errors);
      for (const problem of report.warnings) warnings.push({ asset: record.id, problem });
    }
    for (const problem of own) errors.push({ asset: record.id, problem });
    if (own.length === 0) sound.add(record.id);

    for (const problem of licenseProblems(record)) atRelease.push({ asset: record.id, problem });
    if (record.status !== "approved")
      atRelease.push({ asset: record.id, problem: `is still a ${record.status}` });
  }
  for (const license of licensesNeedingText(records.assets)) {
    const file = `${LICENSES_DIR}/${license}.txt`;
    const there = await stat(join(root, file)).catch(() => undefined);
    if (!there?.isFile() || there.size === 0)
      atRelease.push({ asset: license, problem: `its full text is missing from ${file}` });
  }
  for (const file of await filesUnder(root, "art/ready"))
    if (!claimed.has(file))
      errors.push({ asset: file, problem: "has no record, so nobody knows its license" });
  return { errors, warnings, sound };
}

export function licensesNeedingText(assets: readonly AssetRecord[]): string[] {
  return [
    ...new Set(assets.filter((a) => licenseRule(a.license).text).map((a) => a.license)),
  ].sort();
}

/** The credits a game shows, from the same records the checks read. */
export function creditsText(assets: readonly AssetRecord[]): string {
  // i18n-exempt: a file for the game's own credits, whose language the project chooses
  const lines = ["# Asset credits", ""];
  const credited = assets.filter((asset) => asset.credit);
  if (credited.length === 0) lines.push("No asset needs a credit.");
  const groups = new Map<string, Set<string>>();
  for (const asset of credited) {
    const source = asset.source_url ? ` (${asset.source_url})` : "";
    const line = `${asset.credit}${source}, ${asset.license}`;
    groups.set(line, (groups.get(line) ?? new Set()).add(asset.id));
  }
  for (const [line, ids] of [...groups].sort(([a], [b]) => (a < b ? -1 : 1)))
    lines.push(`- ${line}: ${[...ids].sort().join(", ")}`);
  return `${lines.join("\n")}\n`;
}
