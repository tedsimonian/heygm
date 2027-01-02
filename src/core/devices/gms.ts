import { randomUUID } from "node:crypto";
import { chmodSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import type { DeviceGrant } from "@shared/devices";
import { z } from "zod";
import { writePrivate } from "./identity";
import { type Joined, JoinedHome, type LeftNote } from "./joinedHome";

/**
 * The GMs a desktop keeps, and which one its window shows
 * (docs/view.md, "Several GMs"), in `userData/joined/`, which this
 * class and `JoinedHome` alone write.
 *
 * The list is one file, `gms.json`, written whole in one rename, so a
 * save cut short leaves the list as it was before or as it is after. Each
 * kept GM's grant, name and addresses are a `JoinedHome` of its own:
 * the first one a computer with no GM of its own joined stays in
 * `home.json` at the folder's top, where an older version still reads it and
 * starts as before, and every other one sits in `kept/<id>/`, which no older
 * version reads. A computer that hosts its own GM therefore keeps no
 * `home.json`, and an older version opened there starts as its own GM.
 *
 * Only the top entry, `home`, can run work here: every other GM this
 * computer joins it only controls (docs/devices.md, "A computer that only
 * controls"), so an account runs work for at most one GM.
 */

/** The top entry: the grant in `home.json`, the one an older version reads. */
export const PRIMARY = "home";
/** This computer's own GM, as the shown one. */
export const OWN = "own";

const LIST_FILE = "gms.json";
const KEPT_DIR = "kept";

const idSchema = z.string().regex(/^(home|[0-9a-f-]{36})$/);

const listSchema = z.strictObject({
  version: z.literal(1),
  /** Whether this computer hosts its own GM. */
  own: z.boolean(),
  /** Which GM the window shows: `own`, or a kept one's id. */
  shown: z.union([z.literal(OWN), idSchema]),
  entries: z
    .array(
      z.strictObject({
        id: idSchema,
        addedAt: z.number().int().nonnegative(),
        /** When the window last showed it; 0 for never. */
        shownAt: z.number().int().nonnegative(),
      }),
    )
    .max(64),
  /**
   * The grant of the top entry this computer left or was removed from, whose
   * `home.json` goes after the list stops naming it: a `home.json` with that
   * grant is one a leave cut short left, never one an older version joined.
   */
  leftPrimary: z.string().min(1).max(64).optional(),
});
export type GmsList = z.infer<typeof listSchema>;
export type KeptEntry = GmsList["entries"][number];

export class Gms {
  constructor(
    private readonly dir: string,
    private readonly onProblem: (text: string) => void = (text) => console.warn(`[gms] ${text}`),
  ) {}

  /** The top entry's store, `home.json` at the folder's top, as before this list. */
  primary(): JoinedHome {
    return new JoinedHome(this.dir, this.onProblem);
  }

  /** The store that holds one kept GM's grant. */
  store(id: string): JoinedHome {
    return id === PRIMARY
      ? this.primary()
      : new JoinedHome(join(this.dir, KEPT_DIR, id), this.onProblem);
  }

  /**
   * The list as saved, made to agree with what is on disk: an older version
   * may have joined (a `home.json` the list does not name, which made this
   * computer a view of it) or left (a `home` entry with no `home.json`, which
   * started its own GM again). With no list saved, it is read from
   * `home.json` alone, as an older version left it.
   */
  read(): GmsList {
    const saved = this.readSaved();
    const primary = this.primary().read();
    const primaryThere = primary !== null && primary.grant.deviceId !== saved?.leftPrimary;
    // Joined when `home.json` was written, as `adoptPrimary` would have saved it.
    const top = { id: PRIMARY, addedAt: primary?.joinedAt ?? 0, shownAt: primary?.joinedAt ?? 0 };
    if (!saved)
      return primaryThere
        ? { version: 1, own: false, shown: PRIMARY, entries: [top] }
        : { version: 1, own: true, shown: OWN, entries: [] };
    let list = saved;
    const named = list.entries.some((entry) => entry.id === PRIMARY);
    if (primaryThere && !named)
      list = {
        version: 1,
        own: false,
        shown: PRIMARY,
        entries: [top, ...list.entries],
      };
    else if (!primaryThere && named)
      list = {
        version: 1,
        own: true,
        shown: OWN,
        entries: list.entries.filter((entry) => entry.id !== PRIMARY),
      };
    // An entry whose grant cannot be read is no GM to show.
    const entries = list.entries.filter(
      (entry) => entry.id === PRIMARY || this.store(entry.id).read() !== null,
    );
    // With none left to show, this computer starts its own GM, as `remove` does.
    const own = list.own || entries.length === 0;
    return { ...list, own, entries, shown: shownOf(own, list.shown, entries) };
  }

  /** Each kept GM with its saved record, in the list's order. */
  kept(): { id: string; record: Joined }[] {
    return this.read().entries.flatMap((entry) => {
      const record = this.store(entry.id).read();
      return record ? [{ id: entry.id, record }] : [];
    });
  }

  /**
   * Keeps one more GM, which this computer only controls, and shows
   * it. Its grant lands in a folder of its own before the list names it, so a
   * save cut short leaves a folder no list names and the list as before.
   */
  add(grant: DeviceGrant, at: number, name: string | null = null): string {
    const list = this.read();
    const id = randomUUID();
    const store = this.store(id);
    mkdirSync(join(this.dir, KEPT_DIR), { recursive: true, mode: 0o700 });
    store.join(grant, at, name);
    this.save({
      ...list,
      shown: id,
      entries: [...list.entries, { id, addedAt: at, shownAt: at }],
    });
    // A note of which GM this computer left or was removed by no longer holds once it keeps another.
    this.primary().clearLeftWords();
    return id;
  }

  /**
   * The top entry was just written as `home.json` by one of the ways a
   * computer with no GM of its own begins (a join at its first
   * launch, following along, the GM moving away): this computer no
   * longer hosts its own GM, and the window shows that one.
   */
  adoptPrimary(at: number): void {
    const list = this.read();
    const others = list.entries.filter((entry) => entry.id !== PRIMARY);
    this.save({
      version: 1,
      own: false,
      shown: PRIMARY,
      entries: [{ id: PRIMARY, addedAt: at, shownAt: at }, ...others],
    });
  }

  /**
   * The top entry joined by one of the ways a computer with no GM of
   * its own begins: its grant as `home.json`, then the list (`adoptPrimary`).
   */
  joinAsTop(grant: DeviceGrant, at: number, name: string | null = null): Joined {
    const joined = this.primary().join(grant, at, name);
    this.adoptPrimary(at);
    return joined;
  }

  /** Shows a kept GM, or this computer's own; false when it is neither. */
  show(id: string, at: number): boolean {
    const list = this.read();
    if (id === OWN ? !list.own : !list.entries.some((entry) => entry.id === id)) return false;
    this.save({
      ...list,
      shown: id,
      entries: list.entries.map((entry) => (entry.id === id ? { ...entry, shownAt: at } : entry)),
    });
    return true;
  }

  /**
   * Forgets one kept GM (Leave, or a removal there) and answers what
   * the window shows now: the most recently shown other, else this
   * computer's own, which with none kept is the first launch. The list goes
   * first and the folder after, so a save cut short leaves a folder no list
   * names. The top entry's own files are `JoinedHome.leave`'s to delete; the
   * list keeps which grant they hold, so a leave cut short before they go
   * still reads as left.
   */
  remove(id: string): string {
    const list = this.read();
    const entries = list.entries.filter((entry) => entry.id !== id);
    if (entries.length === list.entries.length) return list.shown;
    // With none kept, this computer starts its own GM again, as at its first launch.
    const own = list.own || entries.length === 0;
    const shown = list.shown === id ? (fallbackOf(own, entries) ?? OWN) : list.shown;
    const leftPrimary = id === PRIMARY ? this.primary().read()?.grant.deviceId : list.leftPrimary;
    this.save({ ...list, own, shown, entries, ...(leftPrimary ? { leftPrimary } : {}) });
    if (id !== PRIMARY) rmSync(join(this.dir, KEPT_DIR, id), { recursive: true, force: true });
    return shown;
  }

  /**
   * Leave, or a removal there, of one kept GM (`remove`), and answers
   * what the window shows now. The top entry's own files go with Leave's
   * note, and so does the note alone when this computer, with no GM
   * of its own, kept no other: it starts over at its first launch, saying
   * which it left. A removal there of another, back on this computer's own
   * GM, notes it too. Every other kept GM's grant and the look they share stay
   * as they were.
   */
  leave(id: string, note: LeftNote): string {
    const before = this.read();
    const deviceId = this.store(id).read()?.grant.deviceId;
    const next = this.remove(id);
    const firstLaunch = !before.own && next === OWN;
    if (id === PRIMARY || firstLaunch)
      this.primary().leave(note, undefined, id === PRIMARY ? deviceId : undefined, !firstLaunch);
    // Back on its own GM after a removal there, which the person did not see happen,
    // this computer says which one removed it (docs/reset.md, "Computers out of reach");
    // the top grant, if any, stays.
    else if (next === OWN && note.reason === "removed") this.primary().noteLeft(note);
    return next;
  }

  /** Deletes what a save cut short left: folders the list no longer names, and a top grant it left. */
  tidy(): void {
    const saved = this.readSaved();
    // A list there that cannot be read, such as a later version's, still names
    // its folders: deleting them would lose those GMs' grants for good.
    if (!saved && existsSync(join(this.dir, LIST_FILE))) return;
    const left = saved?.leftPrimary;
    if (left && this.primary().read()?.grant.deviceId === left) this.primary().dropGrant();
    const kept = join(this.dir, KEPT_DIR);
    if (!existsSync(kept)) return;
    const named = new Set(this.read().entries.map((entry) => entry.id));
    for (const each of readdirSync(kept))
      if (!named.has(each)) rmSync(join(kept, each), { recursive: true, force: true });
  }

  private readSaved(): GmsList | null {
    const path = join(this.dir, LIST_FILE);
    if (!existsSync(path)) return null;
    try {
      return listSchema.parse(JSON.parse(readFileSync(path, "utf8")));
    } catch {
      // i18n-exempt: a log line, never shown to a person
      this.onProblem("The list of GMs cannot be read; it is read from home.json alone.");
      return null;
    }
  }

  private save(list: GmsList): void {
    mkdirSync(this.dir, { recursive: true, mode: 0o700 });
    chmodSync(this.dir, 0o700);
    writePrivate(join(this.dir, LIST_FILE), `${JSON.stringify(listSchema.parse(list), null, 2)}\n`);
  }
}

/** The shown GM when it is still one this computer keeps, else the fallback. */
function shownOf(own: boolean, shown: string, entries: readonly KeptEntry[]): string {
  if (shown === OWN ? own : entries.some((entry) => entry.id === shown)) return shown;
  return fallbackOf(own, entries) ?? OWN;
}

/** The most recently shown kept GM, else this computer's own, else none. */
export function fallbackOf(own: boolean, entries: readonly KeptEntry[]): string | null {
  const recent = [...entries].sort((a, b) => b.shownAt - a.shownAt)[0];
  if (recent && recent.shownAt > 0) return recent.id;
  if (own) return OWN;
  return entries[0]?.id ?? null;
}

/**
 * The kept GMs whose work runs on this computer: only the top entry
 * of a computer with no GM of its own, with a grant made for a
 * computer that runs work.
 */
export function runsWorkFor(list: GmsList, kindOf: (id: string) => string | null): string[] {
  if (list.own) return [];
  return list.entries
    .filter((entry) => entry.id === PRIMARY && kindOf(entry.id) === "mac")
    .map((entry) => entry.id);
}
