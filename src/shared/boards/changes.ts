import type { Board } from "./board";
import { type BoardEdit, isObject, type Json, placeOf, sameValue, textOf, valueAt } from "./data";
import type { BoardComponent } from "./parts";

/**
 * What the person changed on a board, in plain lines (docs/game-boards.md,
 * "Who hears of a change"): the only thing a helper is sent, so it never
 * reads the whole file to find one number.
 */

const LINES_MAX = 30;
const VALUE_MAX = 80;

const short = (value: Json | undefined): string => {
  // i18n-exempt: a line a helper reads, in English
  if (value === undefined) return "nothing";
  const text = typeof value === "string" ? value : JSON.stringify(value);
  return text.length > VALUE_MAX ? `${text.slice(0, VALUE_MAX)}…` : text;
};

/** The keys that name a record and place it, from the parts that show its list. */
function listsOf(board: Board): { at: string[]; name: string; quiet: string[] }[] {
  return board.components.flatMap((part: BoardComponent) => {
    if (part.component === "SkillTree")
      return [{ at: placeOf(part.nodes["@path"]), name: part.name, quiet: [part.x, part.y] }];
    return "items" in part
      ? [{ at: placeOf(part.items["@path"]), name: part.name, quiet: [] }]
      : [];
  });
}

function differences(was: Json | undefined, now: Json | undefined, at: string[]): BoardEdit[] {
  if (sameValue(was, now)) return [];
  if (isObject(was) && isObject(now))
    return [...new Set([...Object.keys(was), ...Object.keys(now)])].flatMap((key) =>
      differences(was[key], now[key], [...at, key]),
    );
  return [{ at, was, now }];
}

/** The lines for every place where the data differs, each record by its name. */
export function changeLines(
  board: Board,
  was: Record<string, Json>,
  now: Record<string, Json>,
): string[] {
  const lists = listsOf(board);
  const lines: string[] = [];
  for (const file of Object.keys(board.data)) {
    let before = was[file];
    let after = now[file];
    const moved: string[] = [];
    for (const list of lists.filter(({ at }) => at[0] === file)) {
      const place = list.at.slice(1);
      const [old, next] = [recordsOf(valueAt(before, place)), recordsOf(valueAt(after, place))];
      const nameOf = (record: Json | undefined, id: string) =>
        textOf(valueAt(record, placeOf(list.name))) || id;
      for (const [id, record] of next) {
        const held = old.get(id);
        if (held === undefined) {
          // i18n-exempt: a line a helper reads, in English
          lines.push(`added ${nameOf(record, id)} (${id}): ${short(record)}`);
          continue;
        }
        for (const edit of differences(held, record, [])) {
          if (list.quiet.includes(edit.at.join("/"))) moved.push(nameOf(record, id));
          else
            lines.push(
              `${nameOf(held, id)} (${id}): ${edit.at.join("/")} ${short(edit.was)} → ${short(edit.now)}`,
            );
        }
      }
      // i18n-exempt: a line a helper reads, in English
      for (const [id, record] of old)
        if (!next.has(id)) lines.push(`removed ${nameOf(record, id)} (${id})`);
      // A list told by its records is not told again as part of the file.
      before = blank(before, place);
      after = blank(after, place);
    }
    // i18n-exempt: a line a helper reads, in English
    if (moved.length > 0) lines.push(`moved on the board: ${[...new Set(moved)].join(", ")}`);
    for (const edit of differences(before, after, []))
      lines.push(`${edit.at.join("/") || file}: ${short(edit.was)} → ${short(edit.now)}`);
  }
  const all = [...new Set(lines)];
  return all.length > LINES_MAX
    ? // i18n-exempt: a line a helper reads, in English
      [...all.slice(0, LINES_MAX), `and ${all.length - LINES_MAX} more; read the file`]
    : all;
}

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
