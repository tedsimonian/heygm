import * as m from "@shared/i18n/messages.generated";
import { emptyContent, type StoryBook, type StoryPageKind } from "@shared/story/types";

/**
 * A first outline to fill in: the world's rules, a hero, a place and three
 * chapters with a scene each. Every page is a draft in the window's
 * language; the answer is the first one, the rules.
 */
export async function startStory(projectId: string, book: StoryBook): Promise<string | null> {
  const { story } = window.heygm;
  const make = async (kind: StoryPageKind, title: string): Promise<string | null> => {
    const answer = await story.savePage({ projectId, draft: emptyContent(kind, title) });
    return answer.saved ? answer.id : null;
  };
  const first = await make("rules", m.storyStartRules());
  await make("character", m.storyStartHero());
  await make("place", m.storyStartPlace());
  const chapters: StoryBook["outline"]["chapters"] = [];
  for (const [title, scene] of [
    [m.storyStartChapterBegin(), m.storyStartSceneBegin()],
    [m.storyStartChapterMiddle(), m.storyStartSceneMiddle()],
    [m.storyStartChapterEnd(), m.storyStartSceneEnd()],
  ] as const) {
    const id = await make("scene", scene);
    chapters.push({ id: `chapter-${crypto.randomUUID()}`, title, scenes: id ? [id] : [] });
  }
  await story.saveOutline({
    projectId,
    outline: { ...book.outline, chapters: [...book.outline.chapters, ...chapters] },
    revision: book.revision,
  });
  return first;
}
