import { scriptLines, scriptText } from "./script";
import {
  STORY_PARTS,
  type StoryBook,
  type StoryChapter,
  type StoryContent,
  type StoryOutline,
  type StoryPage,
  type StoryPageKind,
  type StoryPartId,
  storyPageState,
} from "./types";

/**
 * The parts of a game's story and how they hold together (docs/story.md,
 * "Parts"): which ones a game has, the chapters from the beginning to the
 * end, who and where a page is about, and what of it is in the game.
 */

type Held = Pick<StoryBook, "pages" | "outline">;

/** The kinds of page each part holds; a scene is in a chapter or else a quest. */
export const PART_KINDS = {
  lore: ["lore"],
  items: ["item"],
  people: ["character", "group"],
  places: ["place"],
} as const satisfies Partial<Record<StoryPartId, readonly StoryPageKind[]>>;

/**
 * The parts a story shows: the ones picked, or, for a story from before there
 * were parts, the ones it already uses. Null while it has nothing and nobody
 * picked, which is when the screen asks.
 */
export function storyParts(book: Held): StoryPartId[] | null {
  const { parts, tools = [], chapters, main } = book.outline;
  if (parts) return STORY_PARTS.filter((part) => parts.includes(part));
  const inChapter = new Set(chapters.flatMap(({ scenes }) => scenes));
  const has = (test: (page: StoryPage) => boolean) => book.pages.some(test);
  const holds = (part: keyof typeof PART_KINDS) =>
    has(({ id, draft }) => id !== main && PART_KINDS[part].some((kind) => kind === draft.kind));
  const uses: Record<StoryPartId, boolean> = {
    chapters: chapters.length > 0 || tools.includes("scenes"),
    quests: has(({ id, draft }) => draft.kind === "scene" && !inChapter.has(id)),
    lore: holds("lore") || tools.includes("finds"),
    lines: has(({ draft }) => draft.lines.length > 0) || tools.includes("lines"),
    items: holds("items") || tools.includes("finds"),
    people: holds("people") || tools.includes("people"),
    places: holds("places"),
  };
  const used = STORY_PARTS.filter((part) => uses[part]);
  return used.length > 0 ? used : null;
}

/** One stop on the story line, from the beginning to the end. */
export type StoryStop = {
  /** Null for the end of a story that has none yet. */
  chapter: StoryChapter | null;
  at: "beginning" | "middle" | "end";
  /** Counted from 1; the end has none. */
  number: number | null;
  scenes: StoryPage[];
};

/** Every chapter in order with what happens in it, the end always last. */
export function storyLine(book: Held): StoryStop[] {
  const scenes = new Map(
    book.pages.filter(({ draft }) => draft.kind === "scene").map((page) => [page.id, page]),
  );
  const stop = (chapter: StoryChapter | null) => ({
    chapter,
    scenes: (chapter?.scenes ?? []).flatMap((id) => {
      const page = scenes.get(id);
      scenes.delete(id);
      return page ?? [];
    }),
  });
  const { chapters } = book.outline;
  const end = chapters.find((chapter) => chapter.end) ?? null;
  return [
    ...chapters
      .filter((chapter) => chapter !== end)
      .map((chapter, i) => ({
        ...stop(chapter),
        at: i === 0 ? ("beginning" as const) : ("middle" as const),
        number: i + 1,
      })),
    { ...stop(end), at: "end", number: null },
  ];
}

/** What happens outside the chapters: players meet it at any time. */
export function storyQuests(book: Held): StoryPage[] {
  const inChapter = new Set(book.outline.chapters.flatMap(({ scenes }) => scenes));
  return book.pages.filter(({ id, draft }) => draft.kind === "scene" && !inChapter.has(id));
}

/** What a scene leads to: the person's own words, or else the choices that lead on. */
export function leadsTo({ scene }: StoryContent): string {
  if (!scene) return "";
  if (scene.leadsTo.trim() !== "") return scene.leadsTo.trim();
  return scene.choices
    .filter(({ to, label }) => to !== "" && label.trim() !== "")
    .map(({ label }) => label.trim())
    .join(" / ");
}

/** How many stops hold together from the beginning: each has something and leads to the next. */
export function heldTogether(line: readonly StoryStop[]): number {
  let n = 0;
  for (const [i, { scenes }] of line.entries()) {
    const last = scenes.at(-1);
    if (!last) break;
    n = i + 1;
    if (i < line.length - 1 && leadsTo(last.draft) === "") break;
  }
  return n;
}

const PEOPLE: readonly StoryPageKind[] = PART_KINDS.people;

/** Who and where each page is about: its own connections, or else the names in its words. */
export function storyTies(
  book: Held,
  /** For each page, the pages that name it (`storyCards`). */
  names: ReadonlyMap<string, ReadonlySet<string>>,
): (page: StoryPage) => { who: StoryPage[]; where: StoryPage[] } {
  const held = new Map(book.pages.map((page) => [page.id, page]));
  const people = book.pages.filter(({ draft }) => PEOPLE.includes(draft.kind));
  const places = book.pages.filter(({ draft }) => draft.kind === "place");
  return (page) => {
    const linked = page.draft.links.flatMap(({ to }) => held.get(to) ?? []);
    const about = (of: StoryPage[]) => {
      const joined = linked.filter((other) => of.includes(other));
      return joined.length > 0
        ? joined
        : of.filter(({ id }) => id !== page.id && names.get(id)?.has(page.id));
    };
    return { who: about(people), where: about(places) };
  };
}

/** The draft with its connections to one kind of page replaced by these. */
export function tiedTo(
  draft: StoryContent,
  pages: readonly StoryPage[],
  kinds: readonly StoryPageKind[],
  ids: readonly string[],
): StoryContent {
  const kind = new Map(pages.map((page) => [page.id, page.draft.kind]));
  const ours = (id: string) => kinds.some((one) => one === kind.get(id));
  const kept = draft.links.filter(({ to }) => !ours(to) || ids.includes(to));
  const fresh = ids.filter((id) => !kept.some(({ to }) => to === id));
  return { ...draft, links: [...kept, ...fresh.map((to) => ({ to, label: "" }))] };
}

/** What players read on an item: the first thing to find on its page. */
export const itemWords = (draft: StoryContent): string => draft.clues[0]?.text ?? "";

export const withItemWords = (draft: StoryContent, text: string): StoryContent => ({
  ...draft,
  clues: draft.clues[0]
    ? [{ ...draft.clues[0], text }, ...draft.clues.slice(1)]
    : text.trim() === ""
      ? []
      : [{ text, tells: "", wrong: false }],
});

/**
 * What a page gives players to meet: a script, or else what happens, and the
 * words on an item. A line with a speaker and nothing said yet counts for nothing.
 */
export function wordsToMeet({ kind, body, scene, clues }: StoryContent): string {
  const said = (texts: readonly string[]) =>
    texts
      .map((text) => text.trim())
      .filter((text) => text !== "")
      .join("\n");
  if (kind === "item") return said(clues.map(({ text }) => text));
  if (!scene) return body.trim();
  const script = scriptLines(body, () => false).filter(
    (one) => one.text.trim() !== "" && !/^[^\s:][^:]*:$/.test(one.text.trim()),
  );
  return scriptText(script).trim() || said([scene.synopsis, ...scene.beats]);
}

export const hasWords = (draft: StoryContent): boolean => wordsToMeet(draft) !== "";

/** How far a piece of the story is on its way into the game. */
export type StoryStage = "idea" | "ready" | "asked" | "building" | "in";

/** Where a page stands, or one line of a person's. */
export function storyStage(
  book: Pick<StoryBook, "placed" | "asked">,
  page: StoryPage,
  line?: string,
): StoryStage {
  const placed = book.placed.filter(
    (one) => one.pageId === page.id && (line === undefined || one.lines.includes(line)),
  );
  const newest = Math.max(...placed.map(({ at }) => at));
  // A page asked for again waits for its newer words; a line only when it was approved by then.
  const asked = book.asked.some(
    ({ pageId, at }) =>
      pageId === page.id &&
      at > newest &&
      (line === undefined ||
        (at >= (page.approved?.at ?? Number.POSITIVE_INFINITY) &&
          page.approved?.content.lines.some(({ text }) => text === line))),
  );
  if (asked) return "asked";
  if (placed.some(({ landed }) => landed)) return "in";
  if (placed.length > 0) return "building";
  return (line === undefined ? hasWords(page.draft) : line.trim() !== "") ? "ready" : "idea";
}

/** The newest landed place of a page, where the game shows it. */
export const placedLast = (
  book: Pick<StoryBook, "placed">,
  pageId: string,
): StoryBook["placed"][number] | undefined =>
  book.placed
    .filter((one) => one.pageId === pageId && one.landed)
    .sort((a, b) => b.at - a.at)
    .at(0);

/** Whether the game still has older words than the page says now. */
export function storyMovedOn(book: Pick<StoryBook, "placed">, page: StoryPage): boolean {
  const last = placedLast(book, page.id);
  if (!last) return false;
  return storyPageState(page) !== "approved" || last.version < (page.approved?.version ?? 0);
}

/** The outline with a new chapter, the end kept last. */
export function withChapter(outline: StoryOutline, chapter: StoryChapter): StoryOutline {
  const end = outline.chapters.filter((held) => held.end);
  const rest = outline.chapters.filter((held) => !held.end);
  return { ...outline, chapters: [...rest, chapter, ...end] };
}

/** The outline with a scene moved to the end of one chapter, or out of every one. */
export function sceneIn(
  outline: StoryOutline,
  sceneId: string,
  chapterId: string | null,
): StoryOutline {
  const held = outline.chapters.find(({ scenes }) => scenes.includes(sceneId));
  if ((held?.id ?? null) === chapterId) return outline;
  return {
    ...outline,
    chapters: outline.chapters.map((chapter) => {
      const scenes = chapter.scenes.filter((id) => id !== sceneId);
      return { ...chapter, scenes: chapter.id === chapterId ? [...scenes, sceneId] : scenes };
    }),
  };
}
