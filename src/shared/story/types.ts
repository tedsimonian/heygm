import { z } from "zod";

/**
 * A game's story (docs/story.md): one book per project, made of pages that
 * can each link to any other. A page has a draft, which the person and the
 * helpers' suggestions change, and an approved version, which only the
 * person's click makes and which is all a helper ever reads.
 */

/**
 * What a page is about. `rules` holds the few facts no page may break;
 * `note` is the person's own scratch paper, which no helper reads.
 */
export const STORY_PAGE_KINDS = [
  "rules",
  "character",
  "place",
  "group",
  "item",
  "term",
  "lore",
  "secret",
  "scene",
  "note",
] as const;
export type StoryPageKind = (typeof STORY_PAGE_KINDS)[number];

/** The kinds a helper or the writing model may suggest: a note is the person's alone. */
export const SUGGESTED_PAGE_KINDS = STORY_PAGE_KINDS.filter((kind) => kind !== "note");

export const STORY_LIMITS = {
  title: 200,
  body: 100_000,
  fact: 1_000,
  facts: 100,
  aliases: 30,
  links: 200,
  beats: 60,
  choices: 30,
  effects: 30,
  expression: 300,
  chapters: 200,
  scenes: 1_000,
  variables: 200,
  /** The words a person gives the writing model, and a suggestion's reason. */
  ask: 4_000,
} as const;

const id = z.string().min(1).max(80);
const expression = z.string().max(STORY_LIMITS.expression);

const factSchema = z.object({
  text: z.string().max(STORY_LIMITS.fact),
  /** `believed`: people in the story say so, and it is not true. */
  truth: z.enum(["true", "believed"]),
});
export type StoryFact = z.infer<typeof factSchema>;

const linkSchema = z.object({ to: id, label: z.string().max(STORY_LIMITS.title) });
export type StoryLink = z.infer<typeof linkSchema>;

const choiceSchema = z.object({
  label: z.string().max(STORY_LIMITS.title),
  /** The scene it leads to; empty while the person has not chosen one. */
  to: z.string().max(80),
  condition: expression,
  effects: z.array(expression).max(STORY_LIMITS.effects),
  /** How the game shows the player it noticed this choice. */
  noticed: z.string().max(STORY_LIMITS.fact),
});
export type StoryChoice = z.infer<typeof choiceSchema>;

const sceneSchema = z.object({
  synopsis: z.string().max(STORY_LIMITS.body),
  beats: z.array(z.string().max(STORY_LIMITS.fact)).max(STORY_LIMITS.beats),
  /** When this scene may play, such as `trust >= 3`; empty means always. */
  condition: expression,
  /** What playing it changes, such as `trust += 1`. */
  effects: z.array(expression).max(STORY_LIMITS.effects),
  choices: z.array(choiceSchema).max(STORY_LIMITS.choices),
});
export type StoryScene = z.infer<typeof sceneSchema>;

/** Everything a page says. A scene's `body` is its script. */
export const storyContentSchema = z.object({
  kind: z.enum(STORY_PAGE_KINDS),
  title: z.string().min(1).max(STORY_LIMITS.title),
  aliases: z.array(z.string().max(STORY_LIMITS.title)).max(STORY_LIMITS.aliases),
  body: z.string().max(STORY_LIMITS.body),
  facts: z.array(factSchema).max(STORY_LIMITS.facts),
  links: z.array(linkSchema).max(STORY_LIMITS.links),
  /** A place's: what a player can find there that shows what happened. */
  clues: z.array(z.string().max(STORY_LIMITS.fact)).max(STORY_LIMITS.facts),
  /** A secret's: the scene the player learns it in. Empty: not decided. */
  revealedIn: z.string().max(80),
  scene: sceneSchema.nullable(),
});
export type StoryContent = z.infer<typeof storyContentSchema>;

/**
 * What a suggestion changes; every other part stays as the draft has it. A
 * suggestion adds facts, names and connections and never takes one out, so
 * accepting it cannot lose something the person wrote.
 */
export const storyChangeSchema = z
  .object({
    kind: z.enum(STORY_PAGE_KINDS),
    title: storyContentSchema.shape.title,
    body: storyContentSchema.shape.body,
    synopsis: sceneSchema.shape.synopsis,
    beats: sceneSchema.shape.beats,
    addAliases: storyContentSchema.shape.aliases,
    addFacts: storyContentSchema.shape.facts,
    addLinks: storyContentSchema.shape.links,
    addClues: storyContentSchema.shape.clues,
  })
  .partial();
export type StoryChange = z.infer<typeof storyChangeSchema>;

const variableName = z.string().regex(/^[A-Za-z_][A-Za-z0-9_]{0,59}$/);
/** Something the game remembers, such as `trust` or `mara_alive`. */
export const storyVariableSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("number"),
    id: variableName,
    description: z.string().max(STORY_LIMITS.fact),
    initial: z.number(),
  }),
  z.object({
    type: z.literal("boolean"),
    id: variableName,
    description: z.string().max(STORY_LIMITS.fact),
    initial: z.boolean(),
  }),
  z.object({
    type: z.literal("enum"),
    id: variableName,
    description: z.string().max(STORY_LIMITS.fact),
    values: z.array(variableName).min(1).max(40),
    initial: variableName,
  }),
]);
export type StoryVariable = z.infer<typeof storyVariableSchema>;
export type StoryValue = number | boolean | string;
export type StoryState = Readonly<Record<string, StoryValue>>;

export const storyChapterSchema = z.object({
  id,
  title: z.string().max(STORY_LIMITS.title),
  scenes: z.array(id).max(STORY_LIMITS.scenes),
});
export type StoryChapter = z.infer<typeof storyChapterSchema>;

/** A book's own shape: its name, its chapters in order and what the game remembers. */
export const storyOutlineSchema = z.object({
  title: z.string().max(STORY_LIMITS.title),
  chapters: z.array(storyChapterSchema).max(STORY_LIMITS.chapters),
  variables: z.array(storyVariableSchema).max(STORY_LIMITS.variables),
});
export type StoryOutline = z.infer<typeof storyOutlineSchema>;

export const storyPageSchema = z.object({
  id,
  draft: storyContentSchema,
  /** Rises with every saved draft; a save names the one it was made from. */
  revision: z.number().int(),
  updatedAt: z.number(),
  /** The last version the person approved. Absent until the first approval. */
  approved: z
    .object({ version: z.number().int(), at: z.number(), content: storyContentSchema })
    .optional(),
});
export type StoryPage = z.infer<typeof storyPageSchema>;

/** Who wrote a suggestion: the person's chosen writing model, or a helper at work on a task. */
export const storySuggestionSchema = z.object({
  id,
  /** The page it changes; absent for a new page. */
  pageId: id.optional(),
  change: storyChangeSchema,
  note: z.string(),
  by: z.enum(["writer", "helper"]),
  /** The model that wrote it, as `provider/id`. */
  model: z.string().optional(),
  taskId: z.string().optional(),
  createdAt: z.number(),
});
export type StorySuggestion = z.infer<typeof storySuggestionSchema>;

/** A task that read a page, and the newest approved version it read. */
export const storyUseSchema = z.object({
  pageId: id,
  taskId: z.string(),
  taskTitle: z.string(),
  version: z.number().int(),
  at: z.number(),
});
export type StoryUse = z.infer<typeof storyUseSchema>;

/** Two quotes the person said do not fight each other, so no check raises them again. */
export const storyOnPurposeSchema = z.object({
  pageId: id,
  key: z.string().min(1).max(300),
});
export type StoryOnPurpose = z.infer<typeof storyOnPurposeSchema>;

export const storyBookSchema = z.object({
  projectId: id,
  outline: storyOutlineSchema,
  revision: z.number().int(),
  pages: z.array(storyPageSchema),
  suggestions: z.array(storySuggestionSchema),
  uses: z.array(storyUseSchema),
  onPurpose: z.array(storyOnPurposeSchema),
});
export type StoryBook = z.infer<typeof storyBookSchema>;

/** Each project's story in one line, for the picker. */
export const storyShelfSchema = z.object({
  books: z.array(
    z.object({
      projectId: id,
      projectName: z.string(),
      pages: z.number().int(),
      /** Drafts to approve plus suggestions to answer. */
      waiting: z.number().int(),
    }),
  ),
});
export type StoryShelf = z.infer<typeof storyShelfSchema>;

/** One clash the check found: what this page says against what an approved page says. */
export const storyClashSchema = z.object({
  key: z.string(),
  message: z.string(),
  here: z.string(),
  pageId: id,
  there: z.string(),
});
export type StoryClash = z.infer<typeof storyClashSchema>;

/** The model that writes for the story: the one the person picked, the one used now, and all they may pick. */
export const storyModelRefSchema = z.object({ provider: z.string(), id: z.string() });
export type StoryModelRef = z.infer<typeof storyModelRefSchema>;
export const storyWriterViewSchema = z.object({
  /** Null: HeyGM picks. */
  picked: storyModelRefSchema.nullable(),
  /** What writes right now, or null when no connected model can. */
  using: storyModelRefSchema.extend({ name: z.string() }).nullable(),
  models: z.array(storyModelRefSchema.extend({ name: z.string() })),
});
export type StoryWriterView = z.infer<typeof storyWriterViewSchema>;

/** Why the writing model gave nothing. */
export const STORY_WRITER_FAILURES = [
  "no-model",
  "model-gone",
  "timeout",
  "provider",
  "unreadable",
] as const;
export type StoryWriterFailure = (typeof STORY_WRITER_FAILURES)[number];
const failed = z.object({ failed: z.enum(STORY_WRITER_FAILURES) });
export const storyWrittenSchema = z.union([z.object({ suggestionId: id }), failed]);
export type StoryWritten = z.infer<typeof storyWrittenSchema>;
export const storyCheckedSchema = z.union([
  z.object({ clashes: z.array(storyClashSchema), compared: z.number().int() }),
  failed,
]);
export type StoryChecked = z.infer<typeof storyCheckedSchema>;

/** A save lands, or the page moved since the copy it was made from. */
export const storySavedSchema = z.union([
  z.object({ saved: z.literal(true), id, revision: z.number().int() }),
  z.object({ saved: z.literal(false) }),
]);
export type StorySaved = z.infer<typeof storySavedSchema>;
export const storyPageSaveSchema = z.object({
  projectId: id,
  /** Absent for a new page. */
  page: z.object({ id, revision: z.number().int() }).optional(),
  draft: storyContentSchema,
});
export type StoryPageSave = z.infer<typeof storyPageSaveSchema>;
export const storyWriteAskSchema = z.object({
  projectId: id,
  pageId: id.optional(),
  /** What to make when there is no page yet. */
  kind: z.enum(STORY_PAGE_KINDS).optional(),
  ask: z.string().min(1).max(STORY_LIMITS.ask),
});
export type StoryWriteAsk = z.infer<typeof storyWriteAskSchema>;

export type StoryPageState = "draft" | "changed" | "approved";

/** Whether helpers see this page as it stands, an older version of it, or none. */
export function storyPageState(page: StoryPage): StoryPageState {
  if (!page.approved) return "draft";
  return sameContent(page.draft, page.approved.content) ? "approved" : "changed";
}

export function sameContent(a: StoryContent, b: StoryContent): boolean {
  return (
    JSON.stringify(storyContentSchema.parse(a)) === JSON.stringify(storyContentSchema.parse(b))
  );
}

/** How many pages and suggestions wait for the person. A note never waits: it is theirs alone. */
export function storyWaiting(book: Pick<StoryBook, "pages" | "suggestions">): number {
  const drafts = book.pages.filter(
    (page) => page.draft.kind !== "note" && storyPageState(page) !== "approved",
  );
  return drafts.length + book.suggestions.length;
}

export const EMPTY_SCENE: StoryScene = {
  synopsis: "",
  beats: [],
  condition: "",
  effects: [],
  choices: [],
};

export function emptyContent(kind: StoryPageKind, title: string): StoryContent {
  return {
    kind,
    title,
    aliases: [],
    body: "",
    facts: [],
    links: [],
    clues: [],
    revealedIn: "",
    scene: kind === "scene" ? { ...EMPTY_SCENE } : null,
  };
}

/** A draft with a suggestion put in. */
export function withChange(draft: StoryContent, change: StoryChange): StoryContent {
  const kind = change.kind ?? draft.kind;
  const scene = draft.scene ?? EMPTY_SCENE;
  const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
  const names = change.addAliases ?? [];
  const facts = change.addFacts ?? [];
  const links = change.addLinks ?? [];
  return {
    ...draft,
    kind,
    title: change.title ?? draft.title,
    body: change.body ?? draft.body,
    aliases: [
      ...draft.aliases,
      ...names.filter((name) => !draft.aliases.some((held) => same(held, name))),
    ].slice(0, STORY_LIMITS.aliases),
    facts: [
      ...draft.facts,
      ...facts.filter((fact) => !draft.facts.some((held) => same(held.text, fact.text))),
    ].slice(0, STORY_LIMITS.facts),
    clues: [
      ...draft.clues,
      ...(change.addClues ?? []).filter((clue) => !draft.clues.some((held) => same(held, clue))),
    ].slice(0, STORY_LIMITS.facts),
    links: [
      ...draft.links,
      ...links.filter((link) => !draft.links.some((held) => held.to === link.to)),
    ].slice(0, STORY_LIMITS.links),
    scene:
      kind === "scene"
        ? {
            ...scene,
            synopsis: change.synopsis ?? scene.synopsis,
            beats: change.beats ?? scene.beats,
          }
        : null,
  };
}

/** Every scene id in the order the chapters give. */
export function sceneOrder(outline: Pick<StoryOutline, "chapters">): string[] {
  return outline.chapters.flatMap((chapter) => chapter.scenes);
}

/** All the words of a page a name or a clash can be found in. */
export function pageText(content: StoryContent): string {
  const { scene } = content;
  return [
    ...(scene ? [scene.synopsis, ...scene.beats] : []),
    content.body,
    ...content.facts.map((fact) => fact.text),
    ...content.clues,
    ...(scene ? scene.choices.flatMap((choice) => [choice.label, choice.noticed]) : []),
  ]
    .filter((part) => part.trim() !== "")
    .join("\n\n");
}
