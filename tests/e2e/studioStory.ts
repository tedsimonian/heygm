import { openDatabase } from "../../src/core/storage/db";
import { StoryStore } from "../../src/core/story/storyStore";
import { seedProject } from "../../src/core/workspace/seedProject";
import { emptyContent, type StoryContent } from "../../src/shared/story/types";
import { scratchDir } from "../helpers/scratchDirs";

/** The words the seeded story is checked by. */
export const STORY = {
  game: "Moth Post",
  hero: "Mirra",
  first: "The wet letter",
  second: "The last ferry",
  third: "Mirra waits",
  choice: "Ask the ferry to stay",
} as const;

/**
 * A story in two chapters: one approved scene, two that wait, a hero, a place and a rule.
 * @journey-area src/renderer/src/story/
 */
export function seedStory(userDataDir: string) {
  const db = openDatabase(userDataDir);
  try {
    const project = "repo-moth-post";
    seedProject(db, { id: project, name: STORY.game, path: scratchDir("heygm-moth-post-") });
    const store = new StoryStore(db);
    const now = Date.now();
    const add = (draft: StoryContent) => store.addPage(project, draft, now);
    const scene = (title: string, synopsis: string, body: string): StoryContent => {
      const empty = emptyContent("scene", title);
      return { ...empty, body, scene: { ...empty.scene, synopsis } as StoryContent["scene"] };
    };
    const hero = add({
      ...emptyContent("character", STORY.hero),
      body: "A young moth who carries letters at night. Rain scares Mirra, but she hides it.",
      facts: [{ text: "Mirra has one torn wing.", truth: "true" }],
    });
    const place = add({
      ...emptyContent("place", "The pier"),
      body: "Old wood, one lamp, and the ferry bell.",
    });
    const rule = add({ ...emptyContent("rules", "Light"), body: "Lamps burn on moon dust only." });
    const second = add(
      scene(
        STORY.second,
        "The ferry is about to leave The pier. Mirra still holds the letter.",
        "FERRYMAN: Last call.\nMIRRA: Wait!",
      ),
    );
    const third = add(scene(STORY.third, "The bell rings twice. Nobody comes.", ""));
    const opening = scene(
      STORY.first,
      "Rain falls on The pier. Mirra finds a letter that is almost washed away.",
      "MIRRA: Who sends a letter in the rain?",
    );
    if (opening.scene)
      opening.scene.choices = [
        { label: STORY.choice, to: second, condition: "", effects: [], noticed: "" },
        { label: "Hide the letter", to: third, condition: "", effects: [], noticed: "" },
      ];
    const first = add(opening);
    for (const id of [hero, place, first]) store.approve(id, 1, now);
    store.saveOutline(
      project,
      {
        title: "",
        chapters: [
          { id: "one", title: "Rain", scenes: [first, second] },
          { id: "two", title: "Morning", scenes: [third] },
        ],
        variables: [],
      },
      0,
      now,
    );
    return { project, hero, place, rule, first, second, third };
  } finally {
    db.close();
  }
}
