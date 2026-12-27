import { z } from "zod";
import { type BoardEdit, boardEditSchema, entriesOf, type Json, placeOf, valueAt } from "./data";
import { type BoardComponent, boundOf, childrenOf, type Field, readComponent } from "./parts";

/**
 * A board (docs/game-boards.md): a screen a helper makes for one system of a
 * game, such as its powers or its passive tree. The file holds no code. It
 * names the game's own data files and puts the app's parts together over
 * them, so the person edits what the game itself reads.
 */

export const BOARDS_FOLDER = ".heygm/boards";
export const BOARD_VERSION = 1;
export const BOARD_FILE_MAX_BYTES = 256 * 1024;
export const BOARD_DATA_MAX_BYTES = 2 * 1024 * 1024;

/** A board's name in the folder, without `.json`. */
export const boardIdSchema = z
  .string()
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/)
  .max(60);

/** A JSON file inside the game, by a plain path that cannot climb out of it or reach hidden folders. */
// i18n-exempt: what is wrong with a board file, for the crewmate that mends it; the person reads boardProblem above it
const dataFile = z
  .string()
  .max(300)
  .regex(
    /^(?!.*(^|\/)\.)[^\\:*?"<>|\0]+\.json$/i,
    "a .json file inside the game, such as data/powers.json",
  )
  .refine((path) => path.split("/").every((part) => part !== ""), "a path from the game's folder");

// i18n-exempt: what is wrong with a board file, for the crewmate that mends it; the person reads boardProblem above it
const fileSchema = z.strictObject({
  $schema: z.string().optional(),
  version: z.literal(BOARD_VERSION),
  title: z.string().min(1).max(60),
  about: z.string().max(200).optional(),
  data: z
    .record(z.string().regex(/^[A-Za-z][\w-]{0,39}$/), dataFile)
    .refine((data) => Object.keys(data).length > 0, "at least one data file")
    .refine((data) => Object.keys(data).length <= 12, "at most 12 data files"),
  components: z.array(z.unknown()).min(1).max(200),
});

export type Board = {
  title: string;
  about?: string | undefined;
  data: Record<string, string>;
  components: BoardComponent[];
};

// What is wrong with a board is read by a helper, in English.

// i18n-exempt: what is wrong with a board file, for the crewmate that mends it; the person reads boardProblem above it
const WRONG = {
  name: (part: string, path: string, name: string | undefined) =>
    `"${part}": ${path} starts with ${name}, which is not a name under data`,
  sameId: "two components have the same id",
  noRoot: 'one component needs the id "root": it is the whole board',
  noPart: (from: string, id: string) => `"${from}" names "${id}", which is not here`,
  twice: (id: string) => `"${id}" is used twice`,
  unseen: (id: string) => `"${id}" is never shown`,
  nothing: (path: string, file: string | undefined) => `nothing is at ${path} in ${file}`,
  value: (part: string) => `its value is not of the kind a ${part} edits`,
  sameRecord: "two records have the same id",
  noKey: (key: string) => `no record has ${key}`,
  noOptions: (key: string) => `the choice ${key} needs options`,
  kind: (field: Field, id: string) => `${field.key} of ${id} is not of the kind ${field.kind}`,
  noJoin: (id: string, to: unknown) => `${id} is joined to ${String(to)}, which is not here`,
  noAxis: (id: string, axis: string) => `${id} has no ${axis}`,
  curve: "needs a list of at least two numbers, or records with y as the number's key",
  rows: "rows is a list of texts or of lists",
  tiles: "rows are texts, so each tile's value is one character",
};

/** A board's file read and checked by itself, with everything wrong with it. */
export function readBoard(raw: unknown): { board: Board } | { problems: string[] } {
  const file = fileSchema.safeParse(raw);
  if (!file.success)
    return {
      problems: file.error.issues
        .slice(0, 10)
        .map((issue) => [issue.path.join("/"), issue.message].filter(Boolean).join(": ")),
    };
  const problems: string[] = [];
  const components: BoardComponent[] = [];
  for (const one of file.data.components) {
    const read = readComponent(one);
    if ("problem" in read) problems.push(read.problem);
    else components.push(read.part);
  }
  if (problems.length > 0) return { problems };
  const { title, about, data } = file.data;
  problems.push(...treeProblems(components));
  for (const part of components)
    for (const path of boundOf(part)) {
      const [name = ""] = placeOf(path);
      if (!Object.hasOwn(data, name)) problems.push(WRONG.name(part.id, path, name));
    }
  return problems.length > 0 ? { problems } : { board: { title, about, data, components } };
}

function treeProblems(components: readonly BoardComponent[]): string[] {
  const byId = new Map(components.map((part) => [part.id, part]));
  if (byId.size < components.length) return [WRONG.sameId];
  if (!byId.has("root")) return [WRONG.noRoot];
  const problems: string[] = [];
  const seen = new Set<string>();
  const walk = (id: string, from: string) => {
    const part = byId.get(id);
    if (!part) problems.push(WRONG.noPart(from, id));
    else if (seen.has(id)) problems.push(WRONG.twice(id));
    else {
      seen.add(id);
      for (const child of childrenOf(part)) walk(child, id);
    }
  };
  walk("root", "root");
  for (const { id } of components) if (!seen.has(id)) problems.push(WRONG.unseen(id));
  return problems;
}

/** The files' contents, each under the name the board gives it. */
export type BoardData = Record<string, Json>;

const FITS: Record<Field["kind"], (value: Json) => boolean> = {
  text: (value) => typeof value === "string" || typeof value === "number",
  long: (value) => typeof value === "string",
  number: (value) => typeof value === "number",
  yesno: (value) => typeof value === "boolean",
  choice: () => true,
  tags: (value) => Array.isArray(value) && value.every((one) => typeof one === "string"),
  picture: (value) => typeof value === "string",
};

/** Whether a part that edits one value can edit this one and leave it the kind it is. */
function fitsPart(part: BoardComponent, value: Json): boolean {
  if (part.component === "Stat") return typeof value === "number";
  if (part.component === "CheckBox") return typeof value === "boolean";
  if (part.component === "ChoicePicker" && part.variant === "multipleSelection")
    return FITS.tags(value);
  return typeof value === "string";
}

/** What a board and the game's data disagree about: a place that is not there, a value of another kind. */
export function dataProblems(board: Board, data: BoardData): string[] {
  const problems: string[] = [];
  const say = (part: BoardComponent, words: string) => problems.push(`"${part.id}": ${words}`);
  for (const part of board.components) {
    for (const path of boundOf(part))
      if (valueAt(data, placeOf(path)) === undefined)
        say(part, WRONG.nothing(path, board.data[placeOf(path)[0] ?? ""]));
    const one = "value" in part ? valueAt(data, placeOf(part.value["@path"])) : undefined;
    if (one !== undefined && !fitsPart(part, one)) say(part, WRONG.value(part.component));
    const items =
      part.component === "SkillTree" ? part.nodes : "items" in part ? part.items : undefined;
    if (items) {
      const entries = entriesOf(valueAt(data, placeOf(items["@path"])));
      const ids = new Set(entries.map(({ id }) => id));
      if (ids.size < entries.length) say(part, WRONG.sameRecord);
      const named = [
        ...("name" in part ? [part.name] : []),
        ...(part.component === "Chances" ? [part.weight] : []),
      ];
      for (const key of named)
        if (
          entries.length > 0 &&
          entries.every(({ value }) => valueAt(value, placeOf(key)) === undefined)
        )
          say(part, WRONG.noKey(key));
      for (const field of "fields" in part ? part.fields : []) {
        if (field.kind === "choice" && !field.options?.length)
          say(part, WRONG.noOptions(field.key));
        const odd = entries.find(({ value }) => {
          const held = valueAt(value, placeOf(field.key));
          return held !== undefined && held !== null && !FITS[field.kind](held);
        });
        if (odd) say(part, WRONG.kind(field, odd.id));
      }
      if (part.component === "SkillTree")
        for (const { id, value } of entries) {
          const links = valueAt(value, placeOf(part.links));
          for (const to of Array.isArray(links) ? links : [])
            if (!ids.has(String(to))) say(part, WRONG.noJoin(id, to));
          for (const axis of [part.x, part.y])
            if (typeof valueAt(value, placeOf(axis)) !== "number")
              say(part, WRONG.noAxis(id, axis));
        }
    }
    if (part.component === "Curve") {
      const points = valueAt(data, placeOf(part.points["@path"]));
      const numbers = Array.isArray(points)
        ? points.map((one) => (part.y ? valueAt(one, placeOf(part.y)) : one))
        : [];
      if (
        points !== undefined &&
        (numbers.length < 2 || numbers.some((n) => typeof n !== "number"))
      )
        say(part, WRONG.curve);
    }
    if (part.component === "MapGrid") {
      const rows = valueAt(data, placeOf(part.rows["@path"]));
      const plain =
        Array.isArray(rows) && rows.every((row) => typeof row === "string" || Array.isArray(row));
      if (rows !== undefined && (!plain || rows.length === 0)) say(part, WRONG.rows);
      if (
        Array.isArray(rows) &&
        rows.some((row) => typeof row === "string") &&
        part.tiles.some(({ value }) => [...String(value)].length !== 1)
      )
        say(part, WRONG.tiles);
    }
    if (problems.length > 40) break;
  }
  return [...new Set(problems)];
}

// What a window asks and hears.

export const boardListingSchema = z.strictObject({
  repoId: z.string(),
  game: z.string(),
  id: z.string(),
  title: z.string(),
  about: z.string().optional(),
  /** What is wrong with its file; a board with a problem still lists, so it can be mended. */
  problem: z.string().optional(),
});
export type BoardListing = z.infer<typeof boardListingSchema>;

export const boardViewSchema = z.strictObject({
  repoId: z.string(),
  id: z.string(),
  /** The board's file as it is, checked again by the window that draws it. */
  file: z.json(),
  data: z.record(z.string(), z.json()),
  problems: z.array(z.string()),
  /** Its files are in the game's history. */
  kept: z.boolean(),
});
export type BoardView = z.infer<typeof boardViewSchema>;

export const boardSaveSchema = z.strictObject({
  repoId: z.string().min(1).max(64),
  id: boardIdSchema,
  edits: z.array(boardEditSchema).min(1),
});
export type BoardSave = { repoId: string; id: string; edits: BoardEdit[] };

/** `moved` when the game's file no longer holds what the person saw; the view is what it holds now. */
export const boardSavedSchema = z.strictObject({ saved: z.boolean(), view: boardViewSchema });
export type BoardSaved = z.infer<typeof boardSavedSchema>;
