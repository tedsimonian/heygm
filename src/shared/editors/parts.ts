import { z } from "zod";

/**
 * The parts an editor is built from (docs/game-editors.md, "The parts"), each
 * described once: this schema checks an editor's file, and `partsPage` turns
 * the same schema into the page a helper reads. An editor is written in
 * Google's A2UI 1.0 (https://a2ui.org) and drawn by its library: a flat list
 * of named components, and `{"@path": "/file/place"}` for a value that lives
 * in the game's data.
 */

// These words are read by a helper, in English.

// i18n-exempt: the parts page and its refusals, served to a crewmate in English
const id = z
  .string()
  .regex(/^[A-Za-z][\w-]{0,63}$/, "a name of letters, digits, _ and -")
  // A2UI takes no dash in an id, and helpers write them.
  .transform((name) => name.replaceAll("-", "_"));
const words = z.string().min(1).max(200);
/** A key in a record; `effect/damage` reaches a value inside another. */
const key = z.string().min(1).max(120);
// i18n-exempt: the parts page and its refusals, served to a crewmate in English
const bound = z.strictObject({
  "@path": z.string().regex(/^\/[^/]/, "a place that starts with / and a name under data"),
});
export type Bound = z.infer<typeof bound>;

const option = z.strictObject({
  label: words,
  value: z.union([z.string().max(200), z.number(), z.boolean()]),
});

export const FIELD_KINDS = [
  "text",
  "long",
  "number",
  "yesno",
  "choice",
  "tags",
  "picture",
  "pick",
  "list",
] as const;
const plainField = {
  key,
  label: words,
  kind: z.enum(FIELD_KINDS).default("text"),
  min: z.number().optional(),
  max: z.number().optional(),
  step: z.number().positive().optional(),
  unit: z.string().max(20).optional(),
  options: z.array(option).max(100).optional(),
  /** A record may go without it, and the person switches it on or off for each one. */
  optional: z.boolean().optional(),
  /** Where a pick's choices are: any list of the game this editor names. */
  from: bound.optional(),
  /** The key those records are called by. */
  name: key.optional(),
};
type PlainField = z.output<z.ZodObject<typeof plainField, z.core.$strict>>;
export type Field = PlainField & {
  /** What every row of a list has. */
  fields?: Field[] | undefined;
  /** The kinds a row can be, in the game's own words, and what only that kind has. */
  kinds?: { value: string; label: string; fields: Field[] }[] | undefined;
  /** The key that holds a row's kind. */
  by?: string | undefined;
  /** The key of a row's weight, for lists one row is drawn from. */
  weight?: string | undefined;
};
const withRows = (inside: z.ZodType<Field>) =>
  z.strictObject({
    ...plainField,
    fields: z.array(inside).max(40).optional(),
    kinds: z
      .array(
        z.strictObject({ value: words, label: words, fields: z.array(inside).max(40).default([]) }),
      )
      .min(1)
      .max(100)
      .optional(),
    by: key.optional(),
    weight: key.optional(),
  });
/** A list may hold a list, as a rule holds what it does; more than that no person can follow. */
export const fieldSchema = withRows(withRows(z.strictObject(plainField)));
const fields = z.array(fieldSchema).min(1).max(40);

const children = z.array(id).min(1).max(60);
const about = (text: string) => ({ description: text });
/** What it means for a player that nothing leads to a record; without it, that is nothing to look at. */
const unreached = words.optional();

/**
 * Google's parts, from A2UI's basic catalog: each takes no more than Google's
 * own schema does, so its library accepts whatever passes here
 * (`EditorSurface.test.ts`). Left out are the parts that call an agent, load
 * something from the web, or would write a number as words.
 */
// i18n-exempt: the parts page and its refusals, served to a crewmate in English
const GOOGLE_SCHEMAS = {
  Column: z.strictObject({ children }).meta(about("Its children, one under another.")),
  Row: z.strictObject({ children }).meta(about("Its children, side by side; they wrap.")),
  Tabs: z
    .strictObject({
      tabs: z
        .array(z.strictObject({ title: words, child: id }))
        .min(1)
        .max(12),
    })
    .meta(about("One child at a time, picked by its title.")),
  Card: z.strictObject({ child: id }).meta(about("A frame around one child.")),
  Divider: z.strictObject({}).meta(about("A line between two children.")),
  Text: z
    .strictObject({
      text: z.union([z.string().max(2000), bound]),
      variant: z.enum(["body", "caption"]).default("body"),
    })
    .meta(about("Words, or a value of the game shown as words. Markdown: ### starts a heading.")),
  TextField: z
    .strictObject({
      label: words,
      value: bound,
      variant: z.enum(["shortText", "longText"]).default("shortText"),
    })
    .meta(about("Edits one text.")),
  CheckBox: z.strictObject({ label: words, value: bound }).meta(about("Edits one yes or no.")),
  ChoicePicker: z
    .strictObject({
      label: words,
      value: bound,
      options: z
        .array(z.strictObject({ label: words, value: z.string().max(200) }))
        .min(2)
        .max(100),
      variant: z.enum(["mutuallyExclusive", "multipleSelection"]).default("mutuallyExclusive"),
      displayStyle: z.enum(["checkbox", "chips"]).default("chips"),
    })
    .meta(about("Edits one text picked from a few, or with multipleSelection a list of texts.")),
} as const;

/** Our own parts, for what games have and Google's catalog does not. */
// i18n-exempt: the parts page and its refusals, served to a crewmate in English
const GAME_SCHEMAS = {
  Stat: z
    .strictObject({
      label: words,
      value: bound,
      min: z.number(),
      max: z.number(),
      step: z.number().positive().optional(),
      unit: z.string().max(20).optional(),
    })
    .meta(about("Edits one number, by sliding or typing.")),
  Collection: z
    .strictObject({
      items: bound,
      name: key,
      fields,
      picture: key.optional(),
      group: key.optional(),
      unreached,
    })
    .meta(
      about(
        "Many of one kind as cards: powers, items, enemies. Open one to edit, copy or remove it, or add a property to all. group is a key to filter by, such as rarity. unreached is what a player notices when nothing leads to a record, see step 4.",
      ),
    ),
  Record: z
    .strictObject({ value: bound, fields })
    .meta(
      about(
        "The fields of one thing that is in no list of its kind: the player, the rules of a game.",
      ),
    ),
  Table: z
    .strictObject({ items: bound, name: key, fields, unreached })
    .meta(
      about(
        "Many of one kind as a sheet, to compare and edit numbers side by side. unreached as in Collection.",
      ),
    ),
  SkillTree: z
    .strictObject({
      nodes: bound,
      name: key,
      fields,
      x: key.default("x"),
      y: key.default("y"),
      links: key.default("links"),
      oneWay: z.boolean().default(false),
      cost: key.optional(),
      start: key.optional(),
      size: key.optional(),
      picture: key.optional(),
      totals: z
        .array(z.strictObject({ key, label: words }))
        .max(12)
        .default([]),
    })
    .meta(
      about(
        "Points joined by lines: a passive tree, a level-up tree, a tech tree. Move, join, add and edit points, or try a build. links holds the ids a point is joined to, on either side; with oneWay a line leads only from the point that names it. start marks where a build begins (true). size is 1 to 3. totals adds up number fields of the points taken.",
      ),
    ),
  Curve: z
    .strictObject({
      points: bound,
      label: words,
      y: key.optional(),
      step: z.string().min(1).max(40).optional(),
      min: z.number().default(0),
      max: z.number().optional(),
      round: z.boolean().default(true),
    })
    .meta(
      about(
        "One number for each step, drawn as bars to drag: experience per level, enemy health per wave. points is a list of numbers, or of records with y as the number's key. step names one step, such as Level. It has its own frame and heading, so it needs no Card.",
      ),
    ),
  Chances: z
    .strictObject({ items: bound, name: key, weight: key.default("weight") })
    .meta(
      about(
        "A drop table: each item's weight, its real chance, and a test of many drops. It has its own frame and heading, so it needs no Card.",
      ),
    ),
  MapGrid: z
    .strictObject({
      rows: bound,
      tiles: z
        .array(
          z.strictObject({
            value: z.union([z.string().max(40), z.number()]),
            label: words,
            color: z
              .string()
              .regex(/^#[0-9a-f]{6}$/i, "a color such as #3a7bd5")
              .optional(),
            picture: words.optional(),
          }),
        )
        .min(1)
        .max(60),
    })
    .meta(
      about(
        "A grid to paint: a level, a room, a bag. rows is a list of texts with one character for each tile, or a list of lists. A tile's picture is the path of the game's own tile picture.",
      ),
    ),
  Try: z
    .strictObject({
      // i18n-exempt: the parts page and its refusals, served to a crewmate in English
      run: z.string().regex(/^[\w-]{1,60}\.[jt]s$/, "a file beside the editor, such as drops.js"),
      button: words,
      label: words,
      unit: z.string().max(20).optional(),
      max: z.number().positive().optional(),
      pick: bound.optional(),
      name: key.default("name"),
    })
    .meta(
      about(
        "Tries the numbers as they stand, saved or not: a button that does one thing once, and bars that compare one number before and with the change. run is a file with the game's own rule, see Try it. label says what the bars measure, unit follows the number, max is a full bar. pick is a list the person picks one of to try.",
      ),
    ),
} as const;

const PART_SCHEMAS = { ...GOOGLE_SCHEMAS, ...GAME_SCHEMAS };
export const GOOGLE_PARTS = Object.keys(GOOGLE_SCHEMAS) as (keyof typeof GOOGLE_SCHEMAS)[];
export const GAME_PARTS = Object.keys(GAME_SCHEMAS) as (keyof typeof GAME_SCHEMAS)[];
export type PartName = keyof typeof PART_SCHEMAS;
export const PART_NAMES = Object.keys(PART_SCHEMAS) as PartName[];
export type PartProps<Name extends PartName> = z.output<(typeof PART_SCHEMAS)[Name]>;
export type EditorComponent = {
  [Name in PartName]: { id: string; component: Name } & PartProps<Name>;
}[PartName];

/** What an editor shows of the game besides words: the lists its parts edit. */
export const boundOf = (part: EditorComponent): string[] => [
  ...Object.values(part).flatMap((value) =>
    typeof value === "object" && value !== null && "@path" in value
      ? [String((value as Bound)["@path"])]
      : [],
  ),
  ...("fields" in part ? part.fields.flatMap(pickedFrom) : []),
];

/** The fields inside a list's rows, whatever kind a row is. */
export const insideOf = (field: Field): Field[] => [
  ...(field.fields ?? []),
  ...(field.kinds ?? []).flatMap((kind) => kind.fields),
];
const pickedFrom = (field: Field): string[] => [
  ...(field.from ? [field.from["@path"]] : []),
  ...insideOf(field).flatMap(pickedFrom),
];

export const childrenOf = (part: EditorComponent): string[] =>
  part.component === "Tabs"
    ? part.tabs.map(({ child }) => child)
    : "children" in part
      ? part.children
      : "child" in part
        ? [part.child]
        : [];

/** A component read from a file, or what is wrong with it. */
export function readComponent(raw: unknown): { part: EditorComponent } | { problem: string } {
  const named = z.looseObject({ id, component: z.string() }).safeParse(raw);
  // i18n-exempt: served to a crewmate in English
  if (!named.success) return { problem: "every component needs an id and a component" };
  const { id: own, component, ...props } = named.data;
  if (!Object.hasOwn(PART_SCHEMAS, component))
    return {
      // i18n-exempt: served to a crewmate in English
      problem: `"${own}": there is no part named ${component}. The parts are ${PART_NAMES.join(", ")}`,
    };
  const read = PART_SCHEMAS[component as PartName].safeParse(props);
  if (!read.success)
    return {
      problem: read.error.issues
        .slice(0, 4)
        .map((issue) => `"${own}" (${component}) ${[...issue.path, issue.message].join(" ")}`)
        .join("; "),
    };
  return { part: { id: own, component, ...read.data } as EditorComponent };
}

type Shape = {
  type?: string;
  description?: string;
  properties?: Record<string, Shape>;
  required?: string[];
  items?: Shape;
  enum?: unknown[];
  anyOf?: Shape[];
  default?: unknown;
};

function shapeWords(shape: Shape): string {
  if (shape.properties?.["@path"]) return "@path";
  if (shape.enum) return shape.enum.map(String).join("|");
  if (shape.anyOf) return [...new Set(shape.anyOf.map(shapeWords))].join("|");
  if (shape.type === "array") return `[${shape.items ? shapeWords(shape.items) : ""}]`;
  if (shape.properties) return `{${propWords(shape)}}`;
  return shape.type ?? "any";
}

function propWords(shape: Shape): string {
  return Object.entries(shape.properties ?? {})
    .map(([name, of]) => {
      const spare = of.default;
      const optional = spare !== undefined || !shape.required?.includes(name);
      if (name === "fields") return `fields${optional ? "?" : ""}: [Field]`;
      const usual = spare === undefined || Array.isArray(spare) ? "" : ` = ${String(spare)}`;
      return `${name}${optional ? "?" : ""}: ${shapeWords(of)}${usual}`;
    })
    .join(", ");
}

const shapeOf = (schema: z.ZodType) => z.toJSONSchema(schema, { io: "input" }) as Shape;

/** The parts as one short page: a name, what it takes and what it is for. */
export function partsPage(names: readonly PartName[] = PART_NAMES): string {
  const rows = names.map((name) => {
    const shape = shapeOf(PART_SCHEMAS[name]);
    return `${name} {${propWords(shape)}}\n  ${shape.description ?? ""}`;
  });
  // i18n-exempt: served to a crewmate in English
  return [
    ...rows,
    `Field {${propWords(shapeOf(fieldSchema))}}\n  With optional a record may lack the key, and the person switches it on or off for each: only where the game copes without it.
  pick links to a record of another list: from is that list, name the key its records are called by (= name). It holds the record's id, or the word itself in a list of words. The person can press it to open that record in the editor that shows it.
  list holds rows: effects, loot, waves, a deck, a recipe, what happens when. Each row has fields, and with kinds also those of its own kind, whose value is under the key by (= type). The key "/" is the row itself, for a list of words, numbers or ids. weight names a number each row has, and shows its real chance. A list inside a row works once.`,
  ].join("\n");
}
