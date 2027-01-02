import { expect, test } from "@playwright/test";
import { openDatabase } from "../../src/core/storage/db";
import { StoryStore } from "../../src/core/story/storyStore";
import { seedTask } from "../../src/core/tasks/seedTask";
import { TaskService } from "../../src/core/tasks/taskService";
import { seedProject } from "../../src/core/workspace/seedProject";
import * as m from "../../src/shared/i18n/messages.generated";
import { scratchDir } from "../helpers/scratchDirs";
import { unevenCardRows } from "./cardRows";
import { bubbleWords, yourBubble } from "./lastTurn";
import { launchApp } from "./launch";
import { readSavedData } from "./savedData";
import { STORY, seedStory } from "./studioStory";
import { pressKey, runFromSearch, typeInto } from "./windowKeys";

const SAID = {
  who: "Mara",
  first: "Every lamp goes out",
  bridge: "Mara holds the last light",
  line: "Who put them out?",
};
const PLACE = "The end of the pier, level 1";

/**
 * A person starts a story with somebody they have in mind, ties it together
 * and puts it in the game, by keyboard (docs/story.md, "Starting" and "Plan").
 *
 * - Promised result: nothing forces a scene first; the line says what the
 *   beginning leads to; "Put it in my game" approves the scene with who it is
 *   about and asks the GM; a game can say that it needs no story.
 * - Data: one game with no story.
 * - Completion signal: the saved outline, versions and what was asked.
 * - Platform prerequisites: none beyond the hermetic launcher.
 * - Shared resources: none; its own userData and HOME.
 */
test("a story starts with a person, holds together and goes into the game", async () => {
  test.setTimeout(120_000);
  const userDataDir = scratchDir("heygm-story-page-");
  const project = "repo-lantern";
  const db = openDatabase(userDataDir);
  seedProject(db, { id: project, name: "Lantern Keeper", path: scratchDir("heygm-lantern-") });
  db.close();
  const { app, page, close } = await launchApp({ userDataDir, withMockProvider: true });
  const book = () => readSavedData(userDataDir, (held) => new StoryStore(held).book(project));
  const screen = page.locator("[data-story-screen]");
  const press = (name: string) =>
    pressKey(screen.getByRole("button", { name, exact: true }), "Enter");
  const asks = (question: string) => screen.getByLabel(question, { exact: true });
  const field = screen.locator("[data-story-answer-field]");
  const answer = async (question: string, words: string) => {
    await typeInto(asks(question).and(field), words);
    await page.keyboard.press("Enter");
  };
  try {
    await runFromSearch(app, page, "story.open");
    await test.step("a game may need no story, and can change its mind", async () => {
      await pressKey(screen.locator("[data-story-none]"), "Enter");
      await expect(screen.getByRole("heading", { name: m.storyNoneTitle() })).toBeVisible();
      await expect.poll(() => book().outline.parts).toEqual([]);
      await pressKey(screen.locator("[data-story-choose-parts]"), "Enter");
      await pressKey(screen.locator('[data-story-tells="chapters"]'), "Enter");
      await expect.poll(() => book().outline.parts).toEqual(["chapters", "people", "places"]);
    });
    await test.step("ideas dealt side by side keep their buttons on one line", async () => {
      await pressKey(screen.locator("[data-story-deal]"), "Enter");
      await expect(screen.locator("[data-story-idea]")).toHaveCount(3);
      expect(await unevenCardRows(page)).toEqual([]);
      // Each says what it is by its words and its own color.
      const kinds = screen.locator("[data-story-idea]");
      expect(await kinds.evaluateAll((all) => all.map((el) => el.dataset.storyKind))).toEqual([
        "people",
        "places",
        "happens",
      ]);
      await press(m.storyBackPlain());
    });
    await test.step("the story begins with a person", async () => {
      await pressKey(screen.locator('[data-story-begin="person"]'), "Enter");
      await answer(m.storyAskWho(), SAID.who);
      await typeInto(field, "She keeps the lamps of a drowned town.");
      await press(m.storyEnough());
      await expect(screen.locator('[data-story-shelf="people"]')).toContainText(SAID.who);
    });
    await test.step("the plan asks how it begins, and the line fills", async () => {
      const first = screen.locator('[data-story-stop="beginning"]');
      await expect(first).not.toHaveAttribute("data-held");
      await pressKey(screen.locator('[data-story-next="first"]'), "Enter");
      await typeInto(field, SAID.first);
      await page.keyboard.press("Enter");
      const mara = screen.locator("[data-story-choose]").getByRole("button", { name: SAID.who });
      await pressKey(mara, "Enter");
      await press(m.storyNext());
      await press(m.storySkip());
      await typeInto(asks(m.storyAskLeads()).and(field), SAID.bridge);
      await press(m.storyDone());
      await expect(first).toHaveAttribute("data-held");
      await expect(first).toContainText(SAID.first);
      await expect(first).toContainText(SAID.bridge);
      await expect(first).toContainText(SAID.who);
    });
    await test.step("put in the game, the scene and its person are approved", async () => {
      const scene = book().pages.find(({ draft }) => draft.kind === "scene");
      expect(scene?.draft.scene?.leadsTo).toBe(SAID.bridge);
      await pressKey(screen.locator(`[data-story-item="${scene?.id}"]`), "Enter");
      await press(m.storyWriteIt());
      await press(m.storySays({ name: SAID.who }));
      // Somebody who says nothing yet gives the game no words.
      await expect(screen.locator("[data-story-put]")).toHaveCount(0);
      await typeInto(asks(m.storyLineWords({ name: SAID.who.toUpperCase() })), SAID.line);
      const put = screen.locator("[data-story-put]");
      await expect(screen.getByText(m.storyPutAlso({ names: SAID.who }))).toBeVisible();
      await pressKey(put, "Enter");
      await expect
        .poll(() => book().pages.map(({ approved }) => approved?.version))
        .toEqual([1, 1]);
      await expect(bubbleWords(yourBubble(page))).toContainText(SAID.first);
      await expect(bubbleWords(yourBubble(page))).toContainText(SAID.line);
      await runFromSearch(app, page, "story.open");
      await pressKey(screen.getByRole("radio", { name: m.storyPlan(), exact: true }), "ArrowLeft");
      await expect(screen.locator('[data-story-met="asked"]')).toContainText(SAID.first);
    });
    await test.step("the GM can be asked again while it has the scene", async () => {
      await pressKey(screen.locator('[data-story-met="asked"]'), "Enter");
      await expect(screen.getByText(m.storyAskedGm())).toBeVisible();
      await expect(screen.locator("[data-story-again]")).toBeVisible();
      await expect(screen.locator("[data-story-put]")).toHaveCount(0);
    });
  } finally {
    await close();
  }
});

/**
 * The story shows where players meet it (docs/story.md, "In your game").
 *
 * - Promised result: a scene whose task landed says where it is, one whose
 *   task still works is being built, one whose task was thrown away can go in
 *   again, and newer words say the game is behind;
 *   Read shows the whole story in order.
 * - Data: `seedStory`, with one finished task and one at work that each put a
 *   scene into the game, and one thrown away.
 * - Completion signal: the words beside each scene.
 * - Platform prerequisites: none beyond the hermetic launcher.
 * - Shared resources: none; its own userData and HOME.
 */
test("the story says where the game uses it, and reads from beginning to end", async () => {
  test.setTimeout(120_000);
  const userDataDir = scratchDir("heygm-story-page-");
  const ids = seedStory(userDataDir);
  const db = openDatabase(userDataDir);
  const tasks = new TaskService({ db, strict: true });
  const store = new StoryStore(db);
  store.approve(ids.second, 1, Date.now());
  const putBy = (id: string, pageId: string) => {
    seedTask(tasks, { id, title: "Build the pier", repoId: ids.project, status: "idle" });
    store.notePlaced(ids.project, {
      pageId,
      taskId: id,
      place: PLACE,
      lines: [],
      version: 1,
      at: Date.now(),
    });
  };
  putBy("landed", ids.first);
  tasks.close("landed", { status: "done", reason: "merged", actor: "person" });
  putBy("working", ids.second);
  // Asked for, and then its work was thrown away.
  store.noteAsked(ids.project, ids.third, Date.now());
  seedTask(tasks, { id: "thrown", title: "The bell", repoId: ids.project, status: "idle" });
  tasks.close("thrown", { status: "dropped", reason: "discarded", actor: "person" });
  db.close();
  const { app, page, close } = await launchApp({ userDataDir, withMockProvider: true });
  const screen = page.locator("[data-story-screen]");
  const view = async (name: string, key: string) => {
    await pressKey(screen.getByRole("radio", { checked: true }), key);
    await expect(screen.getByRole("radio", { name, exact: true })).toBeChecked();
  };
  try {
    await runFromSearch(app, page, "story.open");
    await test.step("each scene says how far it is into the game", async () => {
      await view(m.storyInGame(), "ArrowLeft");
      const pier = screen.getByRole("region", { name: "The pier", exact: true });
      await expect(pier.locator('[data-story-met="in"]')).toContainText(PLACE);
      await expect(pier.locator('[data-story-met="building"]')).toContainText(STORY.second);
    });
    await test.step("newer words say that the game still has the older ones", async () => {
      await pressKey(screen.locator('[data-story-met="in"]'), "Enter");
      await expect(screen.getByText(m.storyMeetsAt({ place: PLACE }))).toBeVisible();
      await expect(screen.getByText(m.storyOlderWords())).toHaveCount(0);
      await pressKey(screen.locator("[data-story-see]"), "Enter");
      await typeInto(screen.getByLabel(m.storyPlayersSee(), { exact: true }), "The bell rings.");
      await expect(screen.getByText(m.storyOlderWords())).toBeVisible();
    });
    await test.step("Read holds the story in its order", async () => {
      await view(m.storyRead(), "ArrowRight");
      const book = screen.locator("[data-story-book]");
      await expect(book).toContainText(
        new RegExp(`${STORY.first}.*${STORY.second}.*${STORY.third}`, "s"),
      );
    });
    await test.step("a scene whose work was thrown away can go in the game again", async () => {
      await view(m.storyInGame(), "ArrowRight");
      await expect(screen.locator('[data-story-met="asked"]')).toHaveCount(0);
      await pressKey(screen.locator('[data-story-met="ready"]', { hasText: STORY.third }), "Enter");
      await expect(screen.locator("[data-story-put]")).toBeVisible();
      await expect(screen.getByText(m.storyAskedGm())).toHaveCount(0);
    });
  } finally {
    await close();
  }
});
