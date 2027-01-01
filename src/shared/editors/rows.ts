import {
  entriesOf,
  firstValue,
  isObject,
  type Json,
  placeOf,
  textOf,
  valueAt,
  withValue,
} from "./data";
import type { Field } from "./parts";

/**
 * Links between a game's lists, and the rows a record holds (docs/game-editors.md,
 * "Links and rows"). Both are general: which lists there are, what a row can be
 * and what it is called all come from the editor of that one game.
 */

const KIND_KEY = "type";

/** What a pick may choose: the records of a list by their ids, or the words of a plain one. */
export function choicesOf(
  list: Json | undefined,
  name = "name",
): { value: string | number; label: string }[] {
  const words = (Array.isArray(list) ? list : []).filter(
    (one) => typeof one === "string" || typeof one === "number",
  );
  if (words.length > 0) return words.map((value) => ({ value, label: String(value) }));
  return entriesOf(list).map(({ key, value: record }) => {
    const called = textOf(valueAt(record, placeOf(name)));
    const { id } = record;
    // A list without ids is linked by name: a place in it would move.
    const value =
      typeof id === "string" || typeof id === "number"
        ? id
        : Array.isArray(list)
          ? called || key
          : key;
    return { value, label: called || String(value) };
  });
}

/** The fields with every pick's choices filled in from the game as it is now. */
export const withPicks = (fields: readonly Field[], data: Json): Field[] =>
  fields.map((field) => ({
    ...field,
    ...(field.kind === "pick" && field.from
      ? { options: choicesOf(valueAt(data, placeOf(field.from["@path"])), field.name) }
      : {}),
    ...(field.fields ? { fields: withPicks(field.fields, data) } : {}),
    ...(field.kinds
      ? { kinds: field.kinds.map((kind) => ({ ...kind, fields: withPicks(kind.fields, data) })) }
      : {}),
  }));

/** The row itself is the value, as in a deck that is a list of card ids. */
export const isBare = (field: Field): boolean => field.fields?.[0]?.key === "/";
export const holdsRow = (field: Field, row: Json): boolean => isBare(field) || isObject(row);

export const rowKindOf = (
  field: Field,
  row: Json,
): NonNullable<Field["kinds"]>[number] | undefined =>
  field.kinds?.find(({ value }) => value === valueAt(row, placeOf(field.by ?? KIND_KEY)));
/** Every field one row has: those of all rows, then those of its kind. */
export const fieldsOfRow = (field: Field, row: Json): Field[] => [
  ...(field.fields ?? []),
  ...(rowKindOf(field, row)?.fields ?? []),
];

const filled = (row: Json, fields: readonly Field[]): Json =>
  fields.reduce<Json>((held, field) => {
    const at = placeOf(field.key);
    if (field.optional || valueAt(held, at) !== undefined) return held;
    return withValue(held, at, firstValue(field)) ?? held;
  }, row);

/** A new row: the first kind, and a first value for all it cannot go without. */
export function newRow(field: Field): Json {
  const [first] = field.fields ?? [];
  if (first && isBare(field)) return firstValue(first);
  const row = ofKind(field, {}, field.kinds?.[0]?.value);
  const at = placeOf(field.weight ?? "");
  // A row that weighs nothing would never come up, and nobody would see why.
  return at.length > 0 && !valueAt(row, at) ? (withValue(row, at, 1) ?? row) : row;
}

/** The row as another kind: what both kinds have stays, and what only the old one had goes. */
export function ofKind(field: Field, row: Json, kind: string | undefined): Json {
  const next = field.kinds?.find(({ value }) => value === kind);
  const stays = new Set([...(field.fields ?? []), ...(next?.fields ?? [])].map(({ key }) => key));
  let held = row;
  for (const { key } of rowKindOf(field, row)?.fields ?? [])
    if (!stays.has(key)) held = withValue(held, placeOf(key), undefined) ?? held;
  if (next) held = withValue(held, placeOf(field.by ?? KIND_KEY), next.value) ?? held;
  return filled(held, [...(field.fields ?? []), ...(next?.fields ?? [])]);
}

/** A value as the person reads it: a choice or a link by its name, a list by its rows. */
export function shownAs(field: Field, value: Json | undefined): string {
  if (field.kind === "list" && Array.isArray(value))
    return value
      .map((row) => {
        const kind = rowKindOf(field, row);
        const [first] = fieldsOfRow(field, row);
        return kind?.label ?? (first ? shownAs(first, valueAt(row, placeOf(first.key))) : "");
      })
      .filter(Boolean)
      .join(", ");
  if (field.kind === "tags" && Array.isArray(value)) return value.map(textOf).join(", ");
  const option = field.options?.find((one) => String(one.value) === textOf(value));
  return option?.label ?? textOf(value);
}
