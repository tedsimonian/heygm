import { z } from "zod";

/**
 * The game data a board shows (docs/game-boards.md, "Edits"): where a value
 * sits, how one is read, and how an edit is applied to it. A place is the
 * keys on the way to the value, written as a JSON Pointer in a board's file.
 */

export type Json = string | number | boolean | null | Json[] | { [key: string]: Json };
export type JsonObject = { [key: string]: Json };

/** One edit: the value the person saw and the one they left. A missing side is an absent value. */
export type BoardEdit = { at: string[]; was?: Json | undefined; now?: Json | undefined };

const place = z.array(z.string().max(200)).min(1).max(24);
export const boardEditSchema: z.ZodType<BoardEdit> = z.strictObject({
  at: place,
  was: z.json().optional(),
  now: z.json().optional(),
});

export const isObject = (value: unknown): value is JsonObject =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** `/powers/list/0` as its keys; the empty pointer is the whole. */
export function placeOf(pointer: string): string[] {
  if (pointer === "" || pointer === "/") return [];
  return pointer
    .replace(/^\//, "")
    .split("/")
    .map((key) => key.replaceAll("~1", "/").replaceAll("~0", "~"));
}

const index = (list: Json[], key: string): number | null =>
  /^(0|[1-9]\d*)$/.test(key) && Number(key) <= list.length ? Number(key) : null;

/** The value at a place, or undefined when nothing is there. */
export function valueAt(data: Json | undefined, at: readonly string[]): Json | undefined {
  let here = data;
  for (const key of at) {
    if (Array.isArray(here)) {
      const n = index(here, key);
      here = n === null ? undefined : here[n];
    } else if (isObject(here) && Object.hasOwn(here, key)) here = here[key];
    else return undefined;
  }
  return here;
}

/** A copy of the data with the value at a place set, or taken out when it is undefined. Null when the place cannot be. */
export function withValue(
  data: Json | undefined,
  at: readonly string[],
  now: Json | undefined,
): Json | null {
  const [key, ...rest] = at;
  if (key === undefined) return now ?? null;
  if (Array.isArray(data)) {
    const n = index(data, key);
    if (n === null) return null;
    // A hole in a list would move every later item, so a list changes whole.
    if (rest.length === 0 && now === undefined) return null;
    if (rest.length > 0 && n === data.length) return null;
    const inside = rest.length === 0 ? (now as Json) : withValue(data[n], rest, now);
    if (inside === null && rest.length > 0) return null;
    return [...data.slice(0, n), inside, ...data.slice(n + 1)];
  }
  if (!isObject(data)) return null;
  // Assigning this name would change the object itself rather than add a value.
  if (key === "__proto__") return null;
  if (rest.length === 0 && now === undefined) {
    const { [key]: _gone, ...kept } = data;
    return kept;
  }
  const inside =
    rest.length === 0
      ? (now as Json)
      : withValue(Object.hasOwn(data, key) ? data[key] : {}, rest, now);
  if (inside === null && rest.length > 0) return null;
  return { ...data, [key]: inside };
}

/** The same value, whatever order an object's keys are in. */
export function sameValue(a: Json | undefined, b: Json | undefined): boolean {
  if (a === b) return true;
  if (Array.isArray(a) && Array.isArray(b))
    return a.length === b.length && a.every((item, n) => sameValue(item, b[n]));
  if (isObject(a) && isObject(b)) {
    const keys = Object.keys(a);
    return (
      keys.length === Object.keys(b).length &&
      keys.every((key) => Object.hasOwn(b, key) && sameValue(a[key], b[key]))
    );
  }
  return false;
}

/** The records of a list, or of an object that names each record by its key. */
export type Entry = { key: string; id: string; value: JsonObject };
export function entriesOf(data: Json | undefined, idKey = "id"): Entry[] {
  const all: [string, Json][] = Array.isArray(data)
    ? data.map((value, n) => [String(n), value])
    : isObject(data)
      ? Object.entries(data)
      : [];
  return all.flatMap(([key, value]) => {
    if (!isObject(value)) return [];
    const own = value[idKey];
    const id = typeof own === "string" || typeof own === "number" ? String(own) : key;
    return [{ key, id, value }];
  });
}

/** A name no record has yet: `fire`, then `fire-2`. */
export function freeId(base: string, taken: ReadonlySet<string>): string {
  if (!taken.has(base)) return base;
  let n = 2;
  while (taken.has(`${base}-${n}`)) n++;
  return `${base}-${n}`;
}

/** The records with one more, in the shape they are kept in. */
export function withEntry(
  data: Json | undefined,
  record: JsonObject,
  idKey = "id",
): { data: Json; id: string } {
  const entries = entriesOf(data, idKey);
  const given = record[idKey];
  const base = typeof given === "string" && given ? given.replace(/-\d+$/, "") : "new";
  const id = freeId(base, new Set(entries.map((entry) => entry.id)));
  if (isObject(data)) {
    const inside = Object.hasOwn(record, idKey) ? { ...record, [idKey]: id } : record;
    return { data: { ...data, [id]: inside }, id };
  }
  const list = Array.isArray(data) ? data : [];
  const numbered = entries.length > 0 && entries.every((e) => typeof e.value[idKey] === "number");
  if (numbered) {
    const next = Math.max(...entries.map((e) => Number(e.id))) + 1;
    return { data: [...list, { ...record, [idKey]: next }], id: String(next) };
  }
  return { data: [...list, { ...record, [idKey]: id }], id };
}

/** The records without the one under a key. */
export function withoutEntry(data: Json | undefined, key: string): Json {
  if (isObject(data)) {
    const { [key]: _gone, ...kept } = data;
    return kept;
  }
  return Array.isArray(data) ? data.filter((_, n) => String(n) !== key) : [];
}

export const numberOf = (value: Json | undefined): number =>
  typeof value === "number" && Number.isFinite(value) ? value : 0;

export const textOf = (value: Json | undefined): string =>
  value === undefined || value === null
    ? ""
    : typeof value === "object"
      ? JSON.stringify(value)
      : String(value);
