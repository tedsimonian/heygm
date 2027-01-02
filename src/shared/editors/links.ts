import { entriesOf, type Json, placeOf, textOf, valueAt } from "./data";
import { type Editor, type EditorData, listOf, recordsOf, sourceOf } from "./editor";
import type { Field } from "./parts";
import { fieldsOfRow, withPicks } from "./rows";

/** A link from one record to another that is not in the game any more. */
export type LostLink = {
  /** The list the record stands in, by its path; none for a Record's one thing. */
  path?: string | undefined;
  id: string;
  /** The record as the person knows it. */
  name: string;
  /** The list the link leads into, and the id it names there. */
  source: string;
  to: string;
};

/** Every link one record holds, down through the rows of its lists. */
export function linksOf(field: Field, record: Json): { field: Field; to: Json }[] {
  const held = valueAt(record, placeOf(field.key));
  if (held === undefined || held === null || held === "") return [];
  if (field.kind === "pick") return [{ field, to: held }];
  if (field.kind !== "list" || !Array.isArray(held)) return [];
  return held.flatMap((row) => fieldsOfRow(field, row).flatMap((inside) => linksOf(inside, row)));
}

/**
 * Links that lead nowhere, such as an item whose set was removed. The person may
 * leave one so, and mend it later: it is said, and never stops a save.
 */
export function lostLinks(editor: Editor, data: EditorData): LostLink[] {
  const lost = new Map<string, LostLink>();
  for (const part of editor.components) {
    if (!("fields" in part)) continue;
    const fields = withPicks(part.fields, data);
    const path = listOf(part)?.["@path"];
    for (const { id, value } of recordsOf(part, data)) {
      const called = "name" in part ? textOf(valueAt(value, placeOf(part.name))) : "";
      for (const { field, to } of fields.flatMap((one) => linksOf(one, value))) {
        // A list that is not there at all is the editor's own problem (`dataProblems`).
        if (!field.from || valueAt(data, placeOf(field.from["@path"])) === undefined) continue;
        if (field.options?.some((one) => String(one.value) === String(to))) continue;
        const source = sourceOf(editor, field.from["@path"]);
        const link = {
          path,
          id,
          name: called || (path ? id : editor.title),
          source,
          to: String(to),
        };
        lost.set(JSON.stringify([path, id, source, link.to]), link);
      }
    }
  }
  return [...lost.values()];
}

/** What the records of an editor's lists are called now, so one that goes can still be named. */
export function namesIn(editor: Editor, data: EditorData): { at: string; name: string }[] {
  const picked = (field: Field): { at: string; name: string }[] => [
    ...(field.kind === "pick" && field.from
      ? (field.options ?? []).map(({ value, label }) => ({
          at: nameAt(sourceOf(editor, field.from?.["@path"] ?? ""), String(value)),
          name: label,
        }))
      : []),
    ...[...(field.fields ?? []), ...(field.kinds ?? []).flatMap((kind) => kind.fields)].flatMap(
      picked,
    ),
  ];
  return editor.components.flatMap((part) => {
    const path = listOf(part)?.["@path"];
    const own =
      path && "name" in part
        ? entriesOf(valueAt(data, placeOf(path))).map(({ id, value }) => ({
            at: nameAt(sourceOf(editor, path), id),
            name: textOf(valueAt(value, placeOf(part.name))) || id,
          }))
        : [];
    return [...own, ...("fields" in part ? withPicks(part.fields, data).flatMap(picked) : [])];
  });
}

export const nameAt = (source: string, id: string): string => JSON.stringify([source, id]);
