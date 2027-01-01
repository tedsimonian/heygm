import { randomBytes } from "node:crypto";
import { mkdir, open, readFile, rename, rm, stat } from "node:fs/promises";
import { dirname, join } from "node:path";
import { z } from "zod";

/**
 * The asset folder a game keeps (docs/game-assets.md, "The asset folder"):
 * `art/`, the same for every engine, and `art/assets.json`, one record per
 * asset saying where it came from and what its license allows.
 */

export const ART = "art";
export const RECORDS_FILE = "art/assets.json";
export const RULES_FILE = "art/style/rules.json";
export const SOUND_STYLE_FILE = "art/style/sound.md";
/** Its presence keeps Godot from loading `art/` beside the copies an import makes; other engines pass over it. */
export const GODOT_IGNORE_FILE = "art/.gdignore";
export const LICENSES_DIR = "art/LICENSES";
export const CREDITS_FILE = "art/CREDITS.md";

export const ASSET_FOLDERS = [
  "art/style",
  "art/refs",
  "art/source",
  "art/ready",
  LICENSES_DIR,
] as const;

/** Each kind of asset: how its names start, its folder in `art/ready`, and the files it may be. */
export const ASSET_KINDS = {
  sprite: { prefix: "spr", folder: "sprites", files: ["png"] },
  ui: { prefix: "ui", folder: "ui", files: ["png"] },
  texture: { prefix: "tex", folder: "textures", files: ["png", "jpg"] },
  model: { prefix: "mdl", folder: "models", files: ["glb", "fbx"] },
  animation: { prefix: "anm", folder: "animations", files: ["glb", "fbx"] },
  sound: { prefix: "sfx", folder: "audio", files: ["wav", "ogg", "mp3"] },
  music: { prefix: "mus", folder: "audio", files: ["wav", "ogg", "mp3"] },
  voice: { prefix: "vo", folder: "voice", files: ["wav", "ogg", "mp3"] },
  video: { prefix: "vid", folder: "videos", files: ["mp4", "webm", "ogv"] },
  font: { prefix: "fnt", folder: "fonts", files: ["ttf", "otf", "woff2"] },
} as const satisfies Record<string, { prefix: string; folder: string; files: readonly string[] }>;
export type AssetKind = keyof typeof ASSET_KINDS;
export const ASSET_KIND_NAMES = Object.keys(ASSET_KINDS) as AssetKind[];

export const ORIGINS = [
  "library",
  "purchased",
  "ai-generated",
  "own-work",
  "commissioned",
] as const;
export const STATUSES = ["placeholder", "draft", "approved"] as const;
/** What the person's account with the tool was when it made the asset; free plans often grant less. */
export const PLANS = ["free", "paid", "local"] as const;

const line = (max: number) =>
  z
    .string()
    .trim()
    .min(1)
    .max(max)
    .refine((text) => !/[\r\n]/.test(text), "must be one line");
const link = line(2000).refine((text) => /^https?:\/\//i.test(text), "must be a web address");

/** A record is loose, so a field a newer build adds survives this one. */
export const assetRecordSchema = z.looseObject({
  id: line(80),
  kind: z.enum(ASSET_KIND_NAMES as [AssetKind, ...AssetKind[]]),
  /** From the game's folder, with forward slashes. */
  file: line(300),
  status: z.enum(STATUSES),
  origin: z.enum(ORIGINS),
  license: line(80),
  license_url: link.optional(),
  source_url: link.optional(),
  /** The pack or bundle it came in, as its store names it. */
  pack: line(200).optional(),
  /** Who to credit, as the license asks for it. */
  credit: line(500).optional(),
  tool: line(80).optional(),
  plan_when_made: z.enum(PLANS).optional(),
  prompt: z.string().max(4000).optional(),
  references: z.array(line(300)).max(50).optional(),
  human_edits: line(1000).optional(),
  /** Why the person said no to earlier tries at this piece, oldest first. */
  refusals: z.array(line(500)).max(50).optional(),
  cost_usd: z.number().nonnegative().optional(),
  /** Its own terms bar sending it to an AI tool. */
  no_ai: z.boolean().optional(),
  /** The person was asked about this license, or this tool's commercial terms, and said yes. */
  person_confirmed: z.boolean().optional(),
  loop: z.boolean().optional(),
  /** Music: which mood of the project's sound style page it plays. */
  mood: line(80).optional(),
  /**
   * An animated move's timing, in milliseconds from its first frame: when it
   * can hit, and when the player may act again. Sound, effects and the rules
   * read these, so all three land together.
   */
  timing: z
    .strictObject({
      start: z.number().int().nonnegative(),
      hit: z.number().int().nonnegative(),
      control: z.number().int().positive(),
    })
    .refine((at) => at.start <= at.hit && at.hit <= at.control, "must run start, hit, control")
    .optional(),
  frame: z
    .strictObject({ w: z.number().int().positive(), h: z.number().int().positive() })
    .optional(),
  checksum: z.string().regex(/^sha256:[0-9a-f]{64}$/),
});
export type AssetRecord = z.infer<typeof assetRecordSchema>;

const recordsSchema = z.looseObject({ version: z.literal(1), assets: z.array(z.unknown()) });

/** What the project asks of every asset; each part absent is not checked against a number. */
export const assetRulesSchema = z.looseObject({
  /** The most pixels on a picture's longer side. */
  max_picture_px: z.number().int().positive().optional(),
  max_triangles: z.number().int().positive().optional(),
  /** Pixel art's palette, as `#rrggbb`: every solid pixel of a sprite is one of these. */
  palette: z
    .array(z.string().regex(/^#[0-9a-f]{6}$/i))
    .min(1)
    .max(1024)
    .optional(),
});
export type AssetRules = z.infer<typeof assetRulesSchema>;

export const STARTING_RULES: AssetRules = { max_picture_px: 4096, max_triangles: 100_000 };

/** The sound style page a new asset folder starts with, for the person and the GM to fill in. */
// i18n-exempt: a file of the game's own, whose language the project chooses
export const SOUND_STYLE_START = `# Sound style

Fill this in with the person, then follow it for every sound.

- In three words, the game sounds:
- Materials we hear, such as wood, metal or soft toys:
- Instruments, and ones to avoid:
- Voices, or none:
- The one sound the player must never miss:

## Music moods

One row for each mood the game moves between. Record each track with its mood's name.

| Mood | When it plays | How it feels | How it starts and ends |
| --- | --- | --- | --- |
`;

/** A mistake the crewmate can put right; its message is what the command prints. */
export class AssetRefusal extends Error {}

function firstIssue(error: z.ZodError): string {
  const issue = error.issues[0];
  const where = issue?.path.join(".");
  return `${where ? `${where}: ` : ""}${issue?.message ?? "is not valid"}`;
}

async function readJson(root: string, file: string): Promise<unknown> {
  let text: string;
  try {
    text = await readFile(join(root, file), "utf8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return undefined;
    throw new AssetRefusal(`${file} could not be read.`);
  }
  try {
    return JSON.parse(text.replace(/^\uFEFF/, ""));
  } catch {
    // Never written over: the records are the only proof of each license.
    throw new AssetRefusal(`${file} is not valid JSON. Repair it by hand or from Git first.`);
  }
}

export type BadRecord = { id: string; problem: string };
export type Records = { assets: AssetRecord[]; bad: BadRecord[]; extra: Record<string, unknown> };

/** Every record, with the ones this build cannot read named rather than dropped. */
export async function readRecords(root: string): Promise<Records | undefined> {
  const raw = await readJson(root, RECORDS_FILE);
  if (raw === undefined) return undefined;
  const parsed = recordsSchema.safeParse(raw);
  if (!parsed.success)
    throw new AssetRefusal(`${RECORDS_FILE} is not an asset list: ${firstIssue(parsed.error)}.`);
  const { version: _version, assets: rows, ...extra } = parsed.data;
  const assets: AssetRecord[] = [];
  const bad: BadRecord[] = [];
  rows.forEach((row, index) => {
    const record = assetRecordSchema.safeParse(row);
    if (record.success) assets.push(record.data);
    else {
      const id = (row as { id?: unknown } | null)?.id;
      bad.push({
        id: typeof id === "string" ? id : `record ${index + 1}`,
        problem: firstIssue(record.error),
      });
    }
  });
  return { assets, bad, extra };
}

export function parseRecord(value: unknown): AssetRecord {
  const parsed = assetRecordSchema.safeParse(value);
  if (!parsed.success) throw new AssetRefusal(`${firstIssue(parsed.error)}.`);
  return parsed.data;
}

export async function readRules(root: string): Promise<AssetRules> {
  const raw = await readJson(root, RULES_FILE);
  if (raw === undefined) return STARTING_RULES;
  const parsed = assetRulesSchema.safeParse(raw);
  if (!parsed.success)
    throw new AssetRefusal(`${RULES_FILE} is not valid: ${firstIssue(parsed.error)}.`);
  return parsed.data;
}

/** Replaces a file whole, so a stop midway leaves the old one. */
export async function replaceFile(path: string, content: string | Uint8Array): Promise<void> {
  await mkdir(dirname(path), { recursive: true });
  const partial = `${path}.${randomBytes(6).toString("hex")}.tmp`;
  try {
    const handle = await open(partial, "wx", 0o644);
    try {
      await handle.writeFile(content);
      await handle.sync();
    } finally {
      await handle.close();
    }
    await rename(partial, path);
  } catch (error) {
    await rm(partial, { force: true });
    throw error;
  }
}

const LOCK_FILE = "art/.assets.lock";
/** Longer than the command process may live, so a held lock is never taken from a live one. */
const LOCK_STALE_MS = 90_000;

/**
 * Runs one change to the records alone. Crewmates add several assets at
 * once, each from a process of its own, and the last to write would
 * otherwise drop the others' records.
 */
export async function withRecordsLock<T>(
  root: string,
  work: () => Promise<T>,
  waitMs = 10_000,
): Promise<T> {
  const path = join(root, LOCK_FILE);
  await mkdir(dirname(path), { recursive: true });
  const until = Date.now() + waitMs;
  for (;;) {
    try {
      await (await open(path, "wx")).close();
      break;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
      const held = await stat(path).catch(() => undefined);
      if (held && Date.now() - held.mtimeMs > LOCK_STALE_MS) {
        await rm(path, { force: true });
        continue;
      }
      if (Date.now() > until)
        throw new AssetRefusal("Another assets command is still writing. Run this again.");
      await new Promise((wake) => setTimeout(wake, 50));
    }
  }
  try {
    return await work();
  } finally {
    await rm(path, { force: true });
  }
}

/** Writes the records in id order, so two branches that add different assets rarely clash. */
export async function writeRecords(root: string, records: Records): Promise<void> {
  if (records.bad.length > 0)
    throw new AssetRefusal(
      `${RECORDS_FILE} holds a record that cannot be read (${records.bad[0]?.id}: ${records.bad[0]?.problem}). Repair it first, so it is not lost.`,
    );
  const assets = [...records.assets].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  await replaceFile(
    join(root, RECORDS_FILE),
    `${JSON.stringify({ version: 1, ...records.extra, assets }, null, 2)}\n`,
  );
}

const NAME = /^[a-z0-9]+(?:_[a-z0-9]+)+$/;

/** Why a name is refused, or nothing. */
export function nameProblem(id: string, kind: AssetKind): string | undefined {
  const { prefix } = ASSET_KINDS[kind];
  if (id.length > 64) return "is longer than 64 characters";
  if (!NAME.test(id) || !id.startsWith(`${prefix}_`))
    return `must be lower-case words joined by underscores that start with ${prefix}_, such as ${prefix}_player_run`;
  return undefined;
}
