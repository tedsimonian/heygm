import {
  type EditorEdit,
  editsBetween,
  entriesOf,
  isObject,
  type Json,
  placeOf,
  sameValue,
  textOf,
  valueAt,
} from "./data";
import { type Editor, listOf } from "./editor";
import type { EditorComponent, Field } from "./parts";

/**
 * What the person changed on an editor, in plain lines (docs/game-editors.md,
 * "Who hears of a change"): the only thing a helper is sent, so it never
 * reads the whole file to find one number.
 */

const LINES_MAX = 30;
const VALUE_MAX = 80;
const NAMES_MAX = 12;

const short = (value: Json | undefined): string => {
  // i18n-exempt: a line a helper reads, in English
  if (value === undefined) return "nothing";
  const text = typeof value === "string" ? value : JSON.stringify(value);
  return text.length > VALUE_MAX ? `${text.slice(0, VALUE_MAX)}…` : text;
};

/** The keys that name a record and place it, from the parts that show its list. */
function listsOf(editor: Editor): { at: string[]; name: string; quiet: string[] }[] {
  return editor.components.flatMap((part: EditorComponent) => {
    if (part.component === "SkillTree")
      return [{ at: placeOf(part.nodes["@path"]), name: part.name, quiet: [part.x, part.y] }];
    return "items" in part
      ? [{ at: placeOf(part.items["@path"]), name: part.name, quiet: [] }]
      : [];
  });
}

function differences(was: Json | undefined, now: Json | undefined, at: string[]): EditorEdit[] {
  if (sameValue(was, now)) return [];
  if (isObject(was) && isObject(now))
    return [...new Set([...Object.keys(was), ...Object.keys(now)])].flatMap((key) =>
      differences(was[key], now[key], [...at, key]),
    );
  // The rows inside a record are told one by one, when none left the middle.
  if (Array.isArray(was) && Array.isArray(now) && [...was, ...now].every(isObject))
    return editsBetween(was, now, at);
  return [{ at, was, now }];
}

/** The properties one of the editor's lists shows that the other editor's same list does not. */
function moreFields(editor: Editor, than: Editor): Map<string, Field[]> {
  const fieldsAt = (of: Editor) =>
    new Map(
      of.components.flatMap((part) =>
        "fields" in part
          ? [
              [
                (listOf(part) ?? ("value" in part ? part.value : { "@path": "" }))["@path"],
                part.fields,
              ],
            ]
          : [],
      ),
    );
  const others = fieldsAt(than);
  return new Map(
    [...fieldsAt(editor)].map(([path, fields]) => {
      const keys = new Set(others.get(path)?.map(({ key }) => key));
      return [placeOf(path).join("/"), fields.filter(({ key }) => !keys.has(key))];
    }),
  );
}

/**
 * The lines for every place where the data differs, each record by its name.
 * `before` is the editor as it was, when the person changed its properties.
 */
export function changeLines(
  editor: Editor,
  was: Record<string, Json>,
  now: Record<string, Json>,
  before: Editor = editor,
): string[] {
  const lists = listsOf(editor);
  const [added, removed] = [moreFields(editor, before), moreFields(before, editor)];
  const lines: string[] = [];
  for (const file of Object.keys(editor.data)) {
    let old = was[file];
    let next = now[file];
    const moved: string[] = [];
    for (const list of lists.filter(({ at }) => at[0] === file)) {
      const place = list.at.slice(1);
      const [had, has] = [recordsOf(valueAt(old, place)), recordsOf(valueAt(next, place))];
      const nameOf = (record: Json | undefined, id: string) =>
        textOf(valueAt(record, placeOf(list.name))) || id;
      // A property is told once for the whole list, not once for each record.
      const told = new Set<string>();
      for (const field of added.get(list.at.join("/")) ?? []) {
        told.add(field.key);
        const [on, off]: [string[], string[]] = [[], []];
        for (const [id, record] of has) {
          const value = valueAt(record, placeOf(field.key));
          if (value === undefined) off.push(nameOf(record, id));
          else on.push(`${nameOf(record, id)} ${short(value)}`);
        }
        const kind = field.unit ? `${field.kind}, in ${field.unit}` : field.kind;
        lines.push(
          // i18n-exempt: a line a helper reads, in English
          `new property ${field.label} (${field.key}, ${kind}), which the game does not read yet: ${on.slice(0, NAMES_MAX).join(", ") || "none has it"}${off.length > 0 ? `; without it: ${off.slice(0, NAMES_MAX).join(", ")}` : ""}`,
        );
      }
      for (const field of removed.get(list.at.join("/")) ?? []) {
        told.add(field.key);
        // i18n-exempt: a line a helper reads, in English
        lines.push(`removed the property ${field.label} (${field.key}) from all of them`);
      }
      for (const [id, record] of has) {
        const held = had.get(id);
        if (held === undefined) {
          // i18n-exempt: a line a helper reads, in English
          lines.push(`added ${nameOf(record, id)} (${id}): ${short(record)}`);
          continue;
        }
        for (const edit of differences(held, record, [])) {
          if (told.has(edit.at.join("/"))) continue;
          if (list.quiet.includes(edit.at.join("/"))) moved.push(nameOf(record, id));
          else
            lines.push(
              `${nameOf(held, id)} (${id}): ${edit.at.join("/")} ${short(edit.was)} → ${short(edit.now)}`,
            );
        }
      }
      // i18n-exempt: a line a helper reads, in English
      for (const [id, record] of had)
        if (!has.has(id)) lines.push(`removed ${nameOf(record, id)} (${id})`);
      // A list told by its records is not told again as part of the file.
      old = blank(old, place);
      next = blank(next, place);
    }
    // i18n-exempt: a line a helper reads, in English
    if (moved.length > 0) lines.push(`moved on the editor: ${[...new Set(moved)].join(", ")}`);
    for (const edit of differences(old, next, []))
      lines.push(`${edit.at.join("/") || file}: ${short(edit.was)} → ${short(edit.now)}`);
  }
  const all = [...new Set(lines)];
  return all.length > LINES_MAX
    ? // i18n-exempt: a line a helper reads, in English
      [...all.slice(0, LINES_MAX), `and ${all.length - LINES_MAX} more; read the file`]
    : all;
}

/** One value that the person and a helper both changed: whose it is, what it is called, and both values. */
export type Clash = { name: string; label: string; mine?: Json; theirs?: Json };

/** What the person is asked about when a helper changed the same thing meanwhile, by the names on the editor. */
export function clashesOf(
  editor: Editor,
  was: Record<string, Json>,
  mine: Record<string, Json>,
  theirs: Record<string, Json>,
): Clash[] {
  const lists = editor.components.flatMap((part) => {
    const bound = listOf(part);
    return bound && "name" in part
      ? [
          {
            at: placeOf(bound["@path"]),
            name: part.name,
            fields: "fields" in part ? part.fields : [],
          },
        ]
      : [];
  });
  return editsBetween(was, mine).flatMap(({ at, was: seen, now }): Clash[] => {
    const list = lists.find((one) => one.at.every((key, n) => key === at[n]));
    const record =
      list && entriesOf(valueAt(was, list.at)).find(({ key }) => key === at[list.at.length]);
    if (!list || !record) {
      const held = valueAt(theirs, at);
      const place = at.join("/");
      const labels = editor.components.flatMap((one): [string, string][] => {
        if (!("value" in one)) return [];
        const start = placeOf(one.value["@path"]).join("/");
        return "fields" in one
          ? one.fields.map(({ key, label }) => [`${start}/${key}`, label])
          : [[start, one.label]];
      });
      const label = labelAt(labels, place) ?? at.at(-1) ?? "";
      return sameValue(held, seen) ? [] : [{ name: "", label, mine: now, theirs: held }];
    }
    // The helper may have moved it to another place in its list.
    const place = at.slice(list.at.length + 1);
    const moved = entriesOf(valueAt(theirs, list.at)).find(({ id }) => id === record.id);
    const held = valueAt(moved?.value, place);
    if (moved && sameValue(held, seen)) return [];
    const key = place.join("/");
    return [
      {
        name: textOf(valueAt(record.value, placeOf(list.name))) || record.id,
        label:
          labelAt(
            list.fields.map((field) => [field.key, field.label]),
            key,
          ) ?? key,
        mine: now,
        theirs: held,
      },
    ];
  });
}

/** The label of the field that holds a place, a row of its list included. */
const labelAt = (labels: readonly (readonly [string, string])[], place: string) =>
  labels.find(([key]) => place === key || place.startsWith(`${key}/`))?.[1];

const recordsOf = (list: Json | undefined): Map<string, Json> =>
  new Map(
    Array.isArray(list)
      ? list.map((one, n) => {
          const id = isObject(one) ? one.id : undefined;
          return [typeof id === "string" || typeof id === "number" ? String(id) : String(n), one];
        })
      : isObject(list)
        ? Object.entries(list)
        : [],
  );

function blank(data: Json | undefined, at: readonly string[]): Json | undefined {
  const [key, ...rest] = at;
  if (key === undefined) return null;
  if (!isObject(data) || !Object.hasOwn(data, key)) return data;
  return { ...data, [key]: blank(data[key], rest) ?? null };
}
