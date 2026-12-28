import type { StoryBook } from "@shared/story/types";
import type { TaskView } from "@shared/tasks";
import { useEffect, useState } from "react";
import { jobPlaceName } from "../character/cartridge/paint";
import { jobPlaceOf } from "../character/cartridge/places";
import { kindWord } from "../story/storyWords";
import { closestFirst, commandMatches } from "./commandRows";
import { sinceOf } from "./work/studioCount";

/** A page of a game's story in Find: a person, a place, a scene. */
export type StorySearchRow = {
  storyPage: { projectId: string; pageId: string };
  label: string;
  context: string;
  refusal: null;
};
/** One piece of work in Find. */
export type WorkSearchRow = { taskId: string; label: string; context: string; refusal: null };

/** How many rows a group shows before any words, and once there are some. */
const AT_REST = 3;
export const TYPED = 6;

const some = (query: string) => (query.trim() === "" ? AT_REST : TYPED);

export function storySearchRows(books: readonly StoryBook[], query: string): StorySearchRow[] {
  const found = books
    .flatMap((book) =>
      book.pages.map(({ id, draft }): StorySearchRow => {
        const kind = kindWord(draft.kind);
        return {
          storyPage: { projectId: book.projectId, pageId: id },
          label: draft.title,
          context: kind,
          refusal: null,
        };
      }),
    )
    .filter(({ label, context }) => commandMatches(label, query, [context]));
  return closestFirst(found, query).slice(0, some(query));
}

/** The newest work first; before any words, only what is still open. */
export function workSearchRows(tasks: readonly TaskView[], query: string): WorkSearchRow[] {
  const atRest = query.trim() === "";
  const found = tasks
    .filter((task) => task.status !== "dropped" && !(atRest && task.status === "done"))
    .sort((a, b) => sinceOf(b) - sinceOf(a))
    .map(
      (task): WorkSearchRow => ({
        taskId: task.id,
        label: task.title,
        context: jobPlaceName(jobPlaceOf(task)),
        refusal: null,
      }),
    )
    .filter(({ label, context }) => commandMatches(label, query, [context]));
  return closestFirst(found, query).slice(0, some(query));
}

/** Every story the window can read, while Find is open. A home without stories has none. */
export function useStoryBooks(open: boolean): readonly StoryBook[] {
  const [books, setBooks] = useState<readonly StoryBook[]>([]);
  useEffect(() => {
    if (!open) return;
    let here = true;
    const read = async () => {
      const shelf = await window.heygm.story.shelf();
      const written = shelf.books.filter(({ pages }) => pages > 0);
      const read = await Promise.all(
        written.map(({ projectId }) => window.heygm.story.book(projectId)),
      );
      if (here) setBooks(read);
    };
    void read().catch(() => {});
    return () => {
      here = false;
    };
  }, [open]);
  return books;
}
