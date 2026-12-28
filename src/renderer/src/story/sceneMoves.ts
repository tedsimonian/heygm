import { formatNumber } from "@shared/i18n/format";
import * as m from "@shared/i18n/messages.generated";
import type { StoryBook, StoryPage } from "@shared/story/types";

export type SceneStrip = {
  /** The chapter, or null for the scenes in none. */
  id: string | null;
  title: string;
  scenes: StoryPage[];
};

/** Every chapter with its scenes in order, then the scenes in no chapter. */
export function chapterStrips(book: Pick<StoryBook, "pages" | "outline">): SceneStrip[] {
  const loose = new Map(
    book.pages.filter(({ draft }) => draft.kind === "scene").map((page) => [page.id, page]),
  );
  const strips: SceneStrip[] = book.outline.chapters.map(({ id, title, scenes }, at) => ({
    id,
    title: title || m.storyChapterNumber({ number: formatNumber(at + 1) }),
    scenes: scenes.flatMap((scene) => {
      const page = loose.get(scene);
      loose.delete(scene);
      return page ?? [];
    }),
  }));
  if (loose.size)
    strips.push({ id: null, title: m.storyScenesLoose(), scenes: [...loose.values()] });
  return strips;
}

/**
 * The outline with a scene one place earlier or later. At a chapter's edge
 * the scene crosses into the next one over. Null where there is no way on:
 * the scenes in no chapter have no order of their own, so they only go
 * earlier, into the last chapter.
 */
export function movedScene(
  book: Pick<StoryBook, "pages" | "outline">,
  id: string,
  by: 1 | -1,
): StoryBook["outline"] | null {
  const strips = chapterStrips(book).filter((strip) => strip.id !== null);
  const lists = strips.map(({ scenes }) => scenes.map((page) => page.id));
  const from = lists.findIndex((scenes) => scenes.includes(id));
  if (from === -1) {
    const last = lists.at(-1);
    if (by === 1 || !last) return null;
    last.push(id);
  } else {
    const here = lists[from] ?? [];
    const at = here.indexOf(id);
    here.splice(at, 1);
    if (at + by >= 0 && at + by <= here.length) here.splice(at + by, 0, id);
    else {
      const next = lists[from + by];
      if (!next) return null;
      if (by === 1) next.unshift(id);
      else next.push(id);
    }
  }
  return {
    ...book.outline,
    chapters: book.outline.chapters.map((chapter, i) => ({
      ...chapter,
      scenes: lists[i] ?? chapter.scenes,
    })),
  };
}
