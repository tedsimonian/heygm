import { readFile, stat } from "node:fs/promises";
import { basename, join, posix } from "node:path";
import { z } from "zod";
import { placeOf } from "../image/pictureFiles";
import { checksumOf, endingOf, readInside } from "./checks";
import { ENGINES, type EngineProject, type EngineRow } from "./engines";
import { ASSET_KINDS, type AssetRecord, AssetRefusal, replaceFile } from "./records";

/**
 * Copies finished assets into the engine's project (docs/game-assets.md,
 * "Import"). `art/imports.json` keeps what was written there, so a file the
 * person or the engine changed since is left alone and named.
 */

const IMPORTS_FILE = "art/imports.json";
/** Each place imported to, with the files written there and each one's checksum. */
const importsSchema = z.object({ places: z.record(z.string(), z.record(z.string(), z.string())) });
type Places = z.infer<typeof importsSchema>["places"];

export type ImportPlan = {
  /** The engine's row, or none for a folder the caller named. */
  row?: EngineRow;
  project: EngineProject;
  /** The folder the files go in, in place of the engine's own. */
  to?: string;
  force: boolean;
  dryRun: boolean;
};

export type ImportResult = {
  copied: string[];
  unchanged: number;
  skipped: { asset: string; problem: string }[];
  /** Files an earlier import wrote whose asset is gone. */
  left: string[];
  next: string[];
};

async function readImports(root: string): Promise<Places> {
  let text: string;
  try {
    text = await readFile(join(root, IMPORTS_FILE), "utf8");
  } catch {
    return {};
  }
  try {
    return importsSchema.parse(JSON.parse(text)).places;
  } catch {
    throw new AssetRefusal(`${IMPORTS_FILE} cannot be read. Restore it from Git, or delete it.`);
  }
}

/** A path inside the game's folder, with forward slashes and no way out. */
function inside(path: string): string {
  const clean = posix.normalize(path.replaceAll("\\", "/")).replace(/\/$/, "");
  if (
    posix.isAbsolute(clean) ||
    clean === ".." ||
    clean.startsWith("../") ||
    /^[a-z]:/i.test(clean)
  )
    throw new AssetRefusal(`${path} is outside the game's folder. Name a folder inside it.`);
  return clean;
}

async function exists(path: string): Promise<boolean> {
  return stat(path).then(
    () => true,
    () => false,
  );
}

export async function importAssets(
  root: string,
  assets: readonly AssetRecord[],
  sound: ReadonlySet<string>,
  plan: ImportPlan,
): Promise<ImportResult> {
  // i18n-exempt: every sentence below is read by a crewmate, in English
  const { row, project } = plan;
  const base = inside(project.folder);
  const web = project.engine === "web";
  // A bundler serves `public` as the site's top; without one the game's folder is.
  const own =
    web && !plan.to && (await exists(join(root, base, "public"))) ? "public/assets" : row?.to;
  const to = plan.to ? inside(plan.to) : inside(posix.join(base, own ?? "."));
  if (to === "art" || to.startsWith("art/"))
    throw new AssetRefusal("The art folder is where assets come from. Name the engine's folder.");
  const places = await readImports(root);
  const written: Record<string, string> = { ...places[`${project.engine} ${to}`] };
  const result: ImportResult = { copied: [], unchanged: 0, skipped: [], left: [], next: [] };
  const placed: AssetRecord[] = [];
  const listed: Record<string, unknown> = {};
  const kept = new Set<string>();

  const put = async (target: string, bytes: Buffer, asset: string): Promise<boolean> => {
    kept.add(target);
    const place = await placeOf(target, root, [root]);
    if ("problem" in place) {
      result.skipped.push({ asset, problem: `${target} leads outside the game's folder` });
      return false;
    }
    const sum = checksumOf(bytes);
    const there = await readInside(root, target);
    if ("bytes" in there) {
      const now = checksumOf(there.bytes);
      if (now === sum) {
        written[target] = sum;
        result.unchanged += 1;
        return true;
      }
      if (now !== written[target] && !plan.force) {
        result.skipped.push({
          asset,
          problem: `${target} was changed or made by someone else; look at it, then use --force to replace it`,
        });
        return false;
      }
    } else if (await exists(place.path)) {
      result.skipped.push({ asset, problem: `${target} ${there.problem}` });
      return false;
    }
    if (!plan.dryRun) await replaceFile(place.path, bytes);
    written[target] = sum;
    result.copied.push(target);
    return true;
  };

  for (const asset of assets) {
    const ending = endingOf(asset.file);
    const folder = !plan.to && row?.folders?.[asset.kind];
    const target = folder
      ? posix.join(base, folder, basename(asset.file))
      : posix.join(to, ASSET_KINDS[asset.kind].folder, basename(asset.file));
    // An asset passed over this time still owns the copy an earlier import made.
    kept.add(target);
    if (!sound.has(asset.id)) {
      result.skipped.push({ asset: asset.id, problem: "has a failed check" });
      continue;
    }
    if (row && !row.takes.includes(ending)) {
      result.skipped.push({
        asset: asset.id,
        problem: `${row.name} does not load .${ending} files; it takes ${row.takes.join(", ")}`,
      });
      continue;
    }
    const read = await readInside(root, asset.file);
    if ("problem" in read) {
      result.skipped.push({ asset: asset.id, problem: `its file ${read.problem}` });
      continue;
    }
    if (!(await put(target, read.bytes, asset.id))) continue;
    placed.push(asset);
    listed[asset.id] = {
      file: posix.relative(to, target),
      kind: asset.kind,
      ...(asset.frame ? { frame: asset.frame } : {}),
      ...(asset.loop ? { loop: true } : {}),
      ...(asset.mood ? { mood: asset.mood } : {}),
      ...(asset.timing ? { timing: asset.timing } : {}),
    };
  }
  if (web && placed.length > 0)
    await put(
      posix.join(to, "assets.json"),
      Buffer.from(`${JSON.stringify(listed, null, 2)}\n`),
      "assets.json",
    );
  for (const file of Object.keys(written)) {
    if (kept.has(file)) continue;
    if (await exists(join(root, file))) result.left.push(file);
    else delete written[file];
  }
  if (!plan.dryRun) {
    const sorted = <T>(rows: Record<string, T>) =>
      Object.fromEntries(Object.entries(rows).sort(([a], [b]) => (a < b ? -1 : 1)));
    places[`${project.engine} ${to}`] = sorted(written);
    await replaceFile(
      join(root, IMPORTS_FILE),
      `${JSON.stringify({ places: sorted(places) }, null, 2)}\n`,
    );
  }
  result.next = row && placed.length > 0 ? await row.next(placed, join(root, base)) : [];
  return result;
}

/** The project an import goes to: the one named, else the only one there is. */
export function chooseProject(
  found: readonly EngineProject[],
  named: { engine?: string; project?: string; to?: string },
): { project: EngineProject; row?: EngineRow } {
  if (named.engine && named.engine !== "other" && !Object.hasOwn(ENGINES, named.engine))
    throw new AssetRefusal(
      `There is no import for ${named.engine}. Use --engine other --to <folder>, the folder the engine loads files from.`,
    );
  if (named.engine === "other" || (!named.engine && named.to && found.length !== 1)) {
    if (!named.to) throw new AssetRefusal("Name the folder the engine loads files from with --to.");
    return { project: { engine: "other", folder: named.project ?? "." } };
  }
  const folder = named.project ? inside(named.project) : undefined;
  const fits = found.filter(
    (project) =>
      (!named.engine || project.engine === named.engine) &&
      (folder === undefined || project.folder === folder),
  );
  const only = fits.length === 1 ? fits[0] : undefined;
  if (only) return { project: only, ...rowOf(only.engine) };
  if (fits.length > 1)
    throw new AssetRefusal(
      `There are several game projects here: ${fits.map((p) => `${p.folder} (${p.engine})`).join(", ")}. Name one with --project.`,
    );
  if (named.engine)
    return { project: { engine: named.engine, folder: folder ?? "." }, ...rowOf(named.engine) };
  throw new AssetRefusal(
    "No engine project was found in the game's folder. Name one with --engine, or use --engine other --to <folder>.",
  );
}

function rowOf(engine: string): { row?: EngineRow } {
  const row = Object.hasOwn(ENGINES, engine) ? ENGINES[engine] : undefined;
  return row ? { row } : {};
}
