import * as m from "@shared/i18n/messages.generated";
import type { StoryCards } from "@shared/story/card";
import { type StoryStop, type storyTies, withChapter, wordsToMeet } from "@shared/story/parts";
import {
  pageText,
  type StoryBook,
  type StoryOutline,
  type StoryPage,
  type StoryPartId,
  storyPageState,
} from "@shared/story/types";
import { createContext, useContext } from "react";
import { askGm, ownLines } from "../game/gamePathStore";
import type { AskStart } from "./Ask";
import { changeOutline, type Saves, saveAll } from "./saves";

/** The story's tools that are no part of their own: each opens over the page it was asked from. */
export type StoryToolId = "finds" | "lines" | "people" | "main" | "pages" | "outline";
export type StoryView = "plan" | "write" | "read" | "game";

/** What every view of the story reads and can do (docs/story.md, "The screen"). */
export type Desk = {
  book: StoryBook;
  /** The game by its own title, with its project's name beside it where that is another one. */
  game: string;
  cards: StoryCards;
  parts: readonly StoryPartId[];
  /** From the beginning to the end, and the quests beside it. */
  line: readonly StoryStop[];
  quests: readonly StoryPage[];
  ties: ReturnType<typeof storyTies>;
  /** The page made last, whose card lands where it belongs. */
  fresh: string | null;
  show: (view: StoryView) => void;
  /** Opens a card's short form. */
  card: (pageId: string) => void;
  /** Opens everything a page holds. */
  page: (pageId: string) => void;
  write: (sceneId: string) => void;
  ask: (start: AskStart) => void;
  tool: (tool: StoryToolId) => void;
  changeBook: (next: (outline: StoryOutline) => StoryOutline) => Promise<void>;
};

const DeskContext = createContext<Desk | null>(null);
export const DeskProvider = DeskContext.Provider;

export function useDesk(): Desk {
  const desk = useContext(DeskContext);
  if (!desk) throw new Error("A story view is drawn inside StoryScreen.");
  return desk;
}

export const newChapter = (end = false): StoryOutline["chapters"][number] => ({
  id: `chapter-${crypto.randomUUID()}`,
  title: "",
  scenes: [],
  ...(end ? { end } : {}),
});

/** The three chapters a story starts with, when it has none. */
export const withFirstChapters = (outline: StoryOutline): StoryOutline =>
  outline.chapters.length > 0
    ? outline
    : { ...outline, chapters: [newChapter(), newChapter(), newChapter(true)] };

/** The chapter of a stop, made first where the story has no end yet. */
export async function chapterOf(projectId: string, { chapter }: StoryStop): Promise<string> {
  if (chapter) return chapter.id;
  const end = newChapter(true);
  let id = end.id;
  await changeOutline(projectId, (outline) => {
    const held = outline.chapters.find((one) => one.end);
    if (!held) return withChapter(outline, end);
    id = held.id;
    return outline;
  });
  return id;
}

/** Who and where a page is about that helpers cannot read yet: they are approved with it. */
export const alsoApproved = (desk: Pick<Desk, "ties">, page: StoryPage): StoryPage[] => {
  const { who, where } = desk.ties(page);
  return [...who, ...where].filter(
    (other) => storyPageState(other) !== "approved" && pageText(other.draft) !== "",
  );
};

/** How much of a page goes into the message itself; the rest stays on the page, which the helper reads. */
const WORDS_SENT = 1_500;

/** Approves a page with who and where it is about, and asks the GM to put its words in the game. */
export async function putInGame(
  { book, game, ties }: Pick<Desk, "book" | "game" | "ties">,
  saves: Saves,
  page: StoryPage,
  /** One line of a person's, in place of their page. */
  line?: string,
): Promise<boolean> {
  if (!(await saveAll(saves))) return false;
  const { story } = window.heygm;
  // What was typed a moment ago is saved now, so its newest revision is the one the person sees.
  const now = new Map((await story.book(book.projectId)).pages.map((held) => [held.id, held]));
  const pages = [page, ...alsoApproved({ ties }, page)].flatMap(({ id }) => now.get(id) ?? []);
  const { saved } = await story.build({
    projectId: book.projectId,
    pages: pages.map(({ id, revision }) => ({ id, revision })),
    ask: [page.id],
  });
  if (saved) {
    const { draft } = now.get(page.id) ?? page;
    const words = line ?? wordsToMeet(draft);
    askGm(
      m.storyDraftPut({
        title: draft.title,
        game,
        words: ownLines(words.length > WORDS_SENT ? `${words.slice(0, WORDS_SENT)}…` : words),
      }),
    );
  }
  return saved;
}
