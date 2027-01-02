import { z } from "zod";

/**
 * The game data an editor shows (docs/game-editors.md, "Edits"): where a value
 * sits, how one is read, and how an edit is applied to it. A place is the
 * keys on the way to the value, written as a JSON Pointer in an editor's file.
 */

export type Json = string | number | boolean | null | Json[] | { [key: string]: Json };
export type JsonObject = { [key: string]: Json };

/** One edit: the value the person saw and the one they left. A missing side is an absent value. */
export type EditorEdit = { at: string[]; was?: Json | undefined; now?: Json | undefined };

const place = z.array(z.string().max(200)).min(1).max(24);
export const editorEditSchema: z.ZodType<EditorEdit> = z.strictObject({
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

const namesItself = (one: Json | undefined): one is JsonObject =>
  isObject(one) && (typeof one.id === "string" || typeof one.id === "number");

/**
 * The fewest edits that turn one value into the other. A list whose length
 * changed goes whole, but records added at its end go one by one, so a helper's
 * change to another record still fits beside them.
 */
export function editsBetween(
  was: Json | undefined,
  now: Json | undefined,
  at: string[] = [],
): EditorEdit[] {
  if (sameValue(was, now)) return [];
  if (isObject(was) && isObject(now))
    return [...new Set([...Object.keys(was), ...Object.keys(now)])].flatMap((key) =>
      editsBetween(was[key], now[key], [...at, key]),
    );
  if (Array.isArray(was) && Array.isArray(now)) {
    const grew =
      now.length > was.length &&
      now.every(isObject) &&
      was.every((one, n) => !namesItself(one) || one.id === (now[n] as JsonObject).id);
    if (grew || now.length === was.length)
      return now.flatMap((one, n) => editsBetween(was[n], one, [...at, String(n)]));
  }
  return [{ at, was, now }];
}

/**
 * The same edits, each first naming the list record it is inside. A place in a
 * list is a number, and a record a helper put in front moves every number on:
 * without the name, an edit could land in a neighbor that holds the same value.
 */
export function namedEdits(was: JsonObject, now: JsonObject): EditorEdit[] {
  const edits = editsBetween(was, now);
  const names = new Map<string, EditorEdit>();
  for (const { at } of edits)
    for (let n = 1; n < at.length; n++) {
      const record = valueAt(was, at.slice(0, n));
      if (!namesItself(record) || !Array.isArray(valueAt(was, at.slice(0, n - 1)))) continue;
      const id = [...at.slice(0, n), "id"];
      names.set(id.join("/"), { at: id, was: record.id, now: record.id });
    }
  return [...names.values(), ...edits];
}

/** The data with every edit in, or null when one no longer finds what the person saw. */
export function withEdits(data: JsonObject, edits: readonly EditorEdit[]): JsonObject | null {
  let next: Json = data;
  for (const { at, was, now } of edits) {
    if (at.length < 2 && now === undefined) return null;
    if (!sameValue(valueAt(next, at), was)) return null;
    const after = withValue(next, at, now);
    if (after === null) return null;
    next = after;
  }
  return next as JsonObject;
}

/**
 * The edits put over data that moved on since, whatever it holds there now. A
 * record is found again by its id; an edit to one that is gone falls away.
 */
export function withEditsOver(
  was: JsonObject,
  now: JsonObject,
  edits: readonly EditorEdit[],
): JsonObject {
  let next: Json = now;
  for (const edit of edits) {
    const at: string[] = [];
    let gone = false;
    edit.at.forEach((key, n) => {
      const seen = valueAt(was, edit.at.slice(0, n + 1));
      const list = valueAt(next, at);
      if (!Array.isArray(list)) at.push(key);
      else if (namesItself(seen)) {
        const place = list.findIndex((one) => namesItself(one) && one.id === seen.id);
        if (place < 0) gone = true;
        at.push(String(place));
        // A record the person added goes to the end of the list as it is now.
      } else at.push(seen === undefined && isObject(edit.now) ? String(list.length) : key);
    });
    if (!gone) next = withValue(next, at, edit.now) ?? next;
  }
  return next as JsonObject;
}

/** A key for a property the person named, written the way the record's other keys are. */
export function keyFor(label: string, taken: readonly string[]): string {
  const parts = label
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .match(/[a-z0-9]+/g) ?? ["property"];
  const line = taken.some((key) => key.includes("_"))
    ? "_"
    : taken.some((key) => key.includes("-"))
      ? "-"
      : "";
  const joined = line
    ? parts.join(line)
    : parts.map((part, n) => (n === 0 ? part : part[0]?.toUpperCase() + part.slice(1))).join("");
  const base = /^\d/.test(joined) ? `property${line}${joined}` : joined;
  let n = 2;
  let key = base.slice(0, 60);
  while (taken.includes(key)) key = `${base.slice(0, 60)}${line}${n++}`;
  return key;
}

/** What a record holds under a property it just got. */
export function firstValue(field: {
  kind: string;
  min?: number | undefined;
  max?: number | undefined;
  options?: readonly { value: Json }[] | undefined;
}): Json {
  if (field.kind === "number")
    return Math.min(
      field.max ?? Number.POSITIVE_INFINITY,
      Math.max(field.min ?? Number.NEGATIVE_INFINITY, 0),
    );
  if (field.kind === "yesno") return false;
  if (field.kind === "tags" || field.kind === "list") return [];
  if (field.kind === "choice" || field.kind === "pick") return field.options?.[0]?.value ?? "";
  return "";
}
