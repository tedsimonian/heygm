import type { Stats } from "node:fs";
import { mkdir, readdir, readFile, realpath, stat } from "node:fs/promises";
import { homedir } from "node:os";
import { basename, dirname, isAbsolute, join, posix, relative, resolve } from "node:path";
import { z } from "zod";
import { fileReport } from "./assetFacts";
import { ASSET_BYTES_MAX, checksumOf, endingOf } from "./checks";
import {
  ASSET_KIND_NAMES,
  ASSET_KINDS,
  type AssetKind,
  AssetRefusal,
  nameProblem,
  readRecords,
  readRules,
  replaceFile,
} from "./records";
import { addAsset } from "./work";

/**
 * Bringing in a folder of files the person already has, such as a pack they
 * bought (docs/game-assets.md, "Bringing in a pack"). `scanPack` only reads:
 * it measures each file and writes a plan outside the game, one row per file
 * with a suggested kind and name. The crewmate marks the rows the game needs,
 * and `bringPack` adds those through the same door as any other asset.
 */

/** Past this many files a folder is more than one pack, and the scan says so. */
const PACK_FILES_MAX = 20_000;
/** Each half stops here and says what is left, so its answer comes before the command's own limit. */
const PACK_WORK_MS = 40_000;

const rowSchema = z.looseObject({
  /** From the pack's folder, with forward slashes. */
  file: z.string().min(1),
  /** Whether this file goes into the game; the scan marks none. */
  bring: z.boolean(),
  name: z.string(),
  kind: z.enum(ASSET_KIND_NAMES as [AssetKind, ...AssetKind[]]),
  /** One frame of a sprite sheet, such as `32x32`. */
  frame: z
    .string()
    .regex(/^[1-9]\d{0,4}x[1-9]\d{0,4}$/)
    .optional(),
  loop: z.boolean().optional(),
  mood: z.string().optional(),
  /** Puts this file in place of an asset the game has under the same name, such as a stand-in. */
  replace: z.boolean().optional(),
});
const planSchema = z.looseObject({
  pack: z.string().min(1),
  folder: z.string().min(1),
  files: z.array(rowSchema),
});
type PlanRow = z.infer<typeof rowSchema>;

export type PackScan = {
  plan: string;
  files: number;
  /** How many of each kind passed their check. */
  ready: Record<string, number>;
  problems: { file: string; problem: string }[];
  duplicates: number;
  alreadyInGame: number;
  unmeasured: number;
  /** Files the game folder does not take as they are: each ending, how many, and what to do. */
  notTaken: { ending: string; files: number; next: string }[];
  /** License and read-me files, which say what the pack allows. */
  terms: string[];
};

// i18n-exempt: every sentence below is read by a crewmate, in English

const UNPACK = "unpack it into a new empty folder outside the game, then scan that folder";
/** What to do with an ending no kind takes. An ending not here is only counted. */
const CONVERT: Readonly<Record<string, string>> = {
  zip: UNPACK,
  "7z": UNPACK,
  rar: UNPACK,
  gz: UNPACK,
  tar: UNPACK,
  unitypackage:
    "a Unity package: import it in Unity, or unpack it as .tar.gz and read each pathname",
  gltf: "export it as one .glb with its .bin and pictures packed in",
  obj: "export it as .glb from Blender",
  blend: "export it as .glb from Blender",
  dae: "export it as .glb from Blender",
  max: "ask the maker for .fbx or .glb",
  ma: "ask the maker for .fbx or .glb",
  mb: "ask the maker for .fbx or .glb",
  psd: "export it as .png",
  ai: "export it as .png",
  svg: "export it as .png at the size the game needs",
  aseprite: "export it as a .png sheet",
  ase: "export it as a .png sheet",
  tga: "convert it to .png",
  tif: "convert it to .png",
  tiff: "convert it to .png",
  bmp: "convert it to .png",
  gif: "convert it to a .png sheet",
  webp: "convert it to .png",
  exr: "keep it for the engine's own sky or light import",
  hdr: "keep it for the engine's own sky or light import",
  flac: "convert it to .ogg",
  aif: "convert it to .wav",
  aiff: "convert it to .wav",
  m4a: "convert it to .ogg",
  mid: "play it through an instrument and save it as .ogg",
  mov: "convert it to .mp4, or to .ogv for Godot",
  avi: "convert it to .mp4, or to .ogv for Godot",
  mkv: "convert it to .mp4, or to .ogv for Godot",
  uasset: "Unreal's own file: add it from Unreal's editor",
  umap: "Unreal's own file: add it from Unreal's editor",
  prefab: "Unity's own file: add it from Unity's editor",
  mat: "Unity's own file: add it from Unity's editor",
};

/** The words of a path, split at marks, digits and capitals, so `UI/btnClick` holds `ui` and `btn`. */
function wordsOf(path: string): string[] {
  return path
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .toLowerCase()
    .split(/[^a-z]+/)
    .filter(Boolean);
}

const UI = ["ui", "gui", "hud", "icon", "icons", "button", "buttons", "btn", "cursor", "menu"];
const TEXTURE = [
  ...["texture", "textures", "albedo", "basecolor", "diffuse", "normal", "roughness"],
  ...["metallic", "ao", "occlusion", "emissive", "height", "displacement", "specular", "material"],
];
const MUSIC = ["music", "bgm", "theme", "soundtrack", "ost", "song", "track", "tracks"];
const VOICE = ["voice", "voices", "vo", "dialog", "dialogue", "speech"];
const ANIMATION = ["animation", "animations", "anim", "anims", "mocap"];

/** The kind a file most likely is. A suggestion the crewmate can change, never a verdict. */
export function suggestedKind(file: string): AssetKind | undefined {
  const ending = endingOf(file);
  const words = new Set(wordsOf(file.slice(0, -(ending.length + 1))));
  const says = (list: readonly string[]) => list.some((word) => words.has(word));
  if (ending === "jpg") return "texture";
  if (ending === "png") return says(TEXTURE) ? "texture" : says(UI) ? "ui" : "sprite";
  if (ending === "glb" || ending === "fbx") return says(ANIMATION) ? "animation" : "model";
  if (ending === "wav" || ending === "ogg" || ending === "mp3")
    return says(MUSIC) ? "music" : says(VOICE) ? "voice" : "sound";
  return ASSET_KIND_NAMES.find((kind) =>
    (ASSET_KINDS[kind].files as readonly string[]).includes(ending),
  );
}

/** A frame size the file's own name gives, such as `run_32x32.png` or `run_strip8.png`, when it divides the picture. */
export function namedFrame(file: string, size: string): string | undefined {
  const [width = 0, height = 0] = size.split("x").map(Number);
  const strip = /strip[_-]?(\d{1,3})(?!\d)/i.exec(basename(file));
  if (strip) {
    const frames = Number(strip[1]);
    return frames > 1 && width % frames === 0 ? `${width / frames}x${height}` : undefined;
  }
  const named = /(?<!\d)(\d{1,4})x(\d{1,4})(?!\d)/i.exec(basename(file));
  const w = Number(named?.[1]);
  const h = Number(named?.[2]);
  if (!w || !h || (w === width && h === height)) return undefined;
  return width % w === 0 && height % h === 0 ? `${w}x${h}` : undefined;
}

const slug = (text: string) =>
  text
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");

/** A name for the file that no other asset has. */
function nameFor(file: string, kind: AssetKind, taken: Set<string>): string {
  const { prefix } = ASSET_KINDS[kind];
  const own = slug(basename(file).slice(0, -(endingOfRaw(file).length + 1))) || "piece";
  const parent = slug(basename(dirname(file)));
  const start = own.startsWith(`${prefix}_`) ? own : `${prefix}_${own}`;
  const tries = [start, ...(parent ? [`${prefix}_${parent}_${own}`] : [])];
  for (const name of tries.map((each) => each.slice(0, 58).replace(/_+$/, "")))
    if (!taken.has(name)) {
      taken.add(name);
      return name;
    }
  const base = start.slice(0, 58).replace(/_+$/, "");
  for (let count = 2; ; count += 1) {
    const name = `${base}_${count}`;
    if (taken.has(name)) continue;
    taken.add(name);
    return name;
  }
}

const endingOfRaw = (file: string) => file.slice(file.lastIndexOf(".") + 1);

function holds(outer: string, inner: string): boolean {
  const rel = relative(outer, inner);
  return rel === "" || (!/^\.\.([\\/]|$)/.test(rel) && !isAbsolute(rel));
}

/** The pack's folder, which may be anywhere the person named except a whole home or drive. */
async function packFolder(named: string, cwd: string): Promise<string> {
  const folder = await realpath(resolve(cwd, named)).catch(() => undefined);
  const facts = folder ? await stat(folder) : undefined;
  if (!folder || !facts?.isDirectory())
    throw new AssetRefusal(
      `${named} is not a folder here. For a .zip or another packed file, ${UNPACK}.`,
    );
  const home = await realpath(homedir()).catch(() => homedir());
  if (holds(folder, home) || dirname(folder) === folder)
    throw new AssetRefusal(
      `${named} holds the person's whole home folder or drive. Ask which folder inside it has the assets.`,
    );
  return folder;
}

/** Every plain file under a folder. Links and hidden files are passed over, so nothing outside it is read. */
async function packFiles(folder: string): Promise<string[]> {
  const found: string[] = [];
  const walk = async (at: string): Promise<void> => {
    const entries = await readdir(join(folder, at), { withFileTypes: true });
    entries.sort((a, b) => (a.name < b.name ? -1 : 1));
    for (const entry of entries) {
      if (entry.name.startsWith(".") || entry.name === "__MACOSX") continue;
      const path = posix.join(at, entry.name);
      if (entry.isDirectory()) await walk(path);
      else if (entry.isFile()) found.push(path);
      if (found.length > PACK_FILES_MAX)
        throw new AssetRefusal(
          `The folder holds more than ${PACK_FILES_MAX} files. Scan one pack or one folder inside it at a time.`,
        );
    }
  };
  await walk("");
  return found;
}

const TERMS = /licen[cs]e|read[ _-]?me|terms|eula|credits/i;
const TERMS_ENDINGS = new Set(["txt", "md", "pdf", "rtf", "html", "url", "license", ""]);

const readable = (facts: Stats | undefined) => facts?.isFile() && facts.size <= ASSET_BYTES_MAX;

/** Measures a pack and writes its plan to `planFolder`. The pack and the game are only read. */
export async function scanPack(
  root: string,
  named: string,
  pack: string,
  cwd: string,
  planFolder: string,
): Promise<PackScan> {
  const until = Date.now() + PACK_WORK_MS;
  const folder = await packFolder(named, cwd);
  const files = await packFiles(folder);
  const rules = await readRules(root);
  const records = (await readRecords(root))?.assets ?? [];
  const inGame = new Set(records.map((record) => record.checksum));
  const taken = new Set(records.map((record) => record.id));
  const seen = new Set<string>();
  const others = new Map<string, number>();
  const rows: Record<string, unknown>[] = [];
  const scan: PackScan = {
    plan: join(planFolder, `${slug(pack) || "pack"}-plan.json`),
    files: files.length,
    ready: {},
    problems: [],
    duplicates: 0,
    alreadyInGame: 0,
    unmeasured: 0,
    notTaken: [],
    terms: [],
  };
  for (const file of files) {
    const ending = basename(file).includes(".") ? endingOf(file) : "";
    if (TERMS.test(basename(file)) && TERMS_ENDINGS.has(ending)) {
      scan.terms.push(file);
      continue;
    }
    const kind = suggestedKind(file);
    if (!kind) {
      others.set(ending, (others.get(ending) ?? 0) + 1);
      continue;
    }
    const row = { file, bring: false, kind };
    if (Date.now() > until) {
      scan.unmeasured += 1;
      rows.push({ ...row, name: nameFor(file, kind, taken), unmeasured: true });
      continue;
    }
    const path = join(folder, file);
    const facts = await stat(path).catch(() => undefined);
    const bytes = readable(facts) ? await readFile(path).catch(() => undefined) : undefined;
    if (!bytes) {
      scan.problems.push({ file, problem: "cannot be read, or is larger than 256 MB" });
      continue;
    }
    const checksum = checksumOf(bytes);
    if (inGame.has(checksum)) {
      scan.alreadyInGame += 1;
      continue;
    }
    if (seen.has(checksum)) {
      scan.duplicates += 1;
      continue;
    }
    seen.add(checksum);
    const report = fileReport(bytes, ending, { kind }, rules);
    if (report.errors.length > 0) {
      const problem = report.errors.join("; ");
      scan.problems.push({ file, problem });
      rows.push({ ...row, name: nameFor(file, kind, taken), problem });
      continue;
    }
    const size = report.facts.size;
    const frame =
      kind === "sprite" && typeof size === "string" ? namedFrame(file, size) : undefined;
    scan.ready[kind] = (scan.ready[kind] ?? 0) + 1;
    rows.push({
      ...row,
      name: nameFor(file, kind, taken),
      ...(frame ? { frame } : {}),
      measured: report.facts,
      ...(report.warnings.length ? { warnings: report.warnings } : {}),
    });
  }
  scan.notTaken = [...others]
    .sort((a, b) => b[1] - a[1])
    .map(([ending, count]) => ({
      ending: ending ? `.${ending}` : "no ending",
      files: count,
      next: CONVERT[ending] ?? "nothing takes it; leave it in the pack",
    }));
  await mkdir(planFolder, { recursive: true });
  // One row per line, so a long plan can be searched and changed by line.
  const lines = rows.map((row) => `    ${JSON.stringify(row)}`).join(",\n");
  await replaceFile(
    scan.plan,
    `{\n  "pack": ${JSON.stringify(pack)},\n  "folder": ${JSON.stringify(folder)},\n  "files": [\n${lines}\n  ]\n}\n`,
  );
  return scan;
}

export type PackBrought = {
  added: string[];
  already: number;
  skipped: { file: string; problem: string }[];
  /** Rows not reached in time; the same command goes on with them. */
  left: number;
};

async function readPlan(path: string): Promise<z.infer<typeof planSchema>> {
  const text = await readFile(path, "utf8").catch(() => undefined);
  if (text === undefined) throw new AssetRefusal(`${path} could not be read. Run scan first.`);
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    throw new AssetRefusal(`${path} is not valid JSON. Repair it, or run scan again.`);
  }
  const plan = planSchema.safeParse(value);
  if (plan.success) return plan.data;
  const issue = plan.error.issues[0];
  throw new AssetRefusal(`${path}: ${issue?.path.join(".")}: ${issue?.message}.`);
}

/** Adds a plan's marked rows, each with the pack's own facts. A row added before is passed over. */
export async function bringPack(
  root: string,
  planPath: string,
  facts: Record<string, unknown>,
  every: boolean,
): Promise<PackBrought> {
  const until = Date.now() + PACK_WORK_MS;
  const plan = await readPlan(planPath);
  const folder = await packFolder(plan.folder, root);
  const wanted = plan.files.filter((row) => row.bring || (every && !("problem" in row)));
  if (wanted.length === 0)
    throw new AssetRefusal(
      'No row is marked. Set "bring": true on the files the game needs, or use --all for a small pack.',
    );
  const before = new Map(
    ((await readRecords(root))?.assets ?? []).map((record) => [record.id, record.checksum]),
  );
  const done: PackBrought = { added: [], already: 0, skipped: [], left: 0 };
  for (const row of wanted) {
    if (Date.now() > until) {
      done.left += 1;
      continue;
    }
    try {
      const source = await realpath(resolve(folder, row.file)).catch(() => undefined);
      if (!source || !holds(folder, source))
        throw new AssetRefusal("is missing, or leads outside the pack");
      if (before.has(row.name) && before.get(row.name) === checksumOf(await readFile(source))) {
        done.already += 1;
        continue;
      }
      await addAsset(root, {
        from: source,
        cwd: folder,
        roots: [folder],
        replace: row.replace === true,
        record: { status: "draft", ...facts, pack: plan.pack, ...rowFacts(row) },
      });
      done.added.push(row.name);
    } catch (error) {
      if (!(error instanceof AssetRefusal)) throw error;
      done.skipped.push({ file: row.file, problem: error.message });
    }
  }
  return done;
}

function rowFacts(row: PlanRow): { id: string; kind: AssetKind } & Record<string, unknown> {
  const problem = nameProblem(row.name, row.kind);
  if (problem) throw new AssetRefusal(`its name ${row.name} ${problem}`);
  const [w, h] = (row.frame ?? "").split("x").map(Number);
  return {
    id: row.name,
    kind: row.kind,
    ...(w && h ? { frame: { w, h } } : {}),
    ...(row.loop ? { loop: true } : {}),
    ...(row.mood ? { mood: row.mood } : {}),
  };
}
