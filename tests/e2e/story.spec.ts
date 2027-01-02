import { expect, test } from "@playwright/test";
import { openDatabase } from "../../src/core/storage/db";
import { StoryStore } from "../../src/core/story/storyStore";
import { seedProject } from "../../src/core/workspace/seedProject";
import * as m from "../../src/shared/i18n/messages.generated";
import { emptyContent, type StoryContent } from "../../src/shared/story/types";
import { scratchDir } from "../helpers/scratchDirs";
import { launchApp } from "./launch";
import { settled } from "./layout";
import { readSavedData } from "./savedData";
import { CLASH, storyWriting, WRITTEN_BODY, WRITTEN_NOTE } from "./scenarios/storyWriting";
import { STORY, seedStory } from "./studioStory";
import { commandSearch, focusOn, pressKey, runFromSearch, typeInto } from "./windowKeys";

const LAST_SCENE = "The lamp goes out";

/**
 * A person writes their game's story and approves it, by keyboard
 * (docs/story.md).
 *
 * - Promised result: what the writing model writes waits as a suggestion, and
 *   only Approve changes the version helpers read; a clash shows both
 *   passages, and one said to be on purpose stays away.
 * - Data: one project with an approved character and an unapproved scene.
 * - Completion signal: the page's saved approved version.
 * - Platform prerequisites: none beyond the hermetic launcher.
 * - Shared resources: none; its own userData and HOME.
 */
test("a person has a page written, uses it, approves it and settles a clash by keyboard", async () => {
  const userDataDir = scratchDir("heygm-story-");
  const db = openDatabase(userDataDir);
  const project = "repo-lantern";
  seedProject(db, { id: project, name: "Lantern Keeper", path: scratchDir("heygm-lantern-") });
  const store = new StoryStore(db);
  const add = (draft: StoryContent) => store.addPage(project, draft, Date.now());
  const mara = add({
    ...emptyContent("character", "Mara Vell"),
    aliases: ["Mara"],
    facts: [{ text: "Mara lost her left hand.", truth: "true" }],
  });
  store.approve(mara, 1, Date.now());
  const duel = add({ ...emptyContent("scene", "The duel"), body: "Mara raised both hands." });
  db.close();
  const saved = (id: string) =>
    readSavedData(userDataDir, (held) => new StoryStore(held).page(id)?.approved);

  const { app, page, close } = await launchApp({
    userDataDir,
    withMockProvider: true,
    scenarios: [storyWriting(() => mara)],
  });
  try {
    await runFromSearch(app, page, "story.open");
    const screen = page.locator("[data-story-screen]");
    const row = (id: string) => screen.locator(`[data-story-item="${id}"]`);
    const press = async (name: string) => {
      const button = screen.getByRole("button", { name, exact: true });
      await focusOn(button);
      await pressKey(button, "Enter");
    };
    // A card opens its short form, which has the way to the whole page.
    await pressKey(row(mara), "Enter");
    await pressKey(screen.locator("[data-story-open-page]"), "Enter");
    await expect(screen.locator("[data-story-name-shown]")).toHaveText("Mara Vell");

    await press(m.storyWriteHelp());
    const ask = screen.locator("[data-story-ask]");
    await expect(ask).toBeFocused();
    await expect(ask).toBeInViewport({ ratio: 1 });
    await typeInto(ask, "Say who she is.");
    await press(m.storyWrite());
    await expect(screen.getByText(WRITTEN_NOTE)).toBeVisible();
    const read = screen.locator("[data-story-read]");
    await expect(read).not.toContainText(WRITTEN_BODY);
    await press(m.storySuggestionUse());
    await expect(read).toContainText(WRITTEN_BODY);
    expect(saved(mara)).toMatchObject({ version: 1, content: { body: "" } });
    await press(m.storyApprovePage());
    await expect
      .poll(() => saved(mara))
      .toMatchObject({ version: 2, content: { body: WRITTEN_BODY } });

    await press(m.storyBackPlain());
    await expect(row(mara)).toBeFocused();
    await pressKey(row(duel), "Enter");
    await pressKey(screen.locator("[data-story-open-page]"), "Enter");
    await press(m.storyMore());
    await press(m.storyCheck());
    const clash = screen.locator("[data-story-clash]");
    await expect(clash).toContainText(CLASH.message);
    await expect(clash).toContainText(CLASH.there);
    await press(m.storyClashPurpose());
    await expect(clash).toHaveCount(0);
    await press(m.storyCheck());
    await expect(screen.getByText(m.storyCheckClean({ count: 1 }))).toBeVisible();
    expect(saved(duel)).toBeUndefined();
  } finally {
    await close();
  }
});

/**
 * A story word tells what it is, by pointer and by keyboard (docs/story.md,
 * "Story words").
 *
 * - Promised result: the card says what the page is, what it is connected to
 *   and the first scene, in chapter order, that names it; a misspelled name is
 *   put right from its card.
 * - Data: a character connected to a place, and two scenes listed in the other
 *   order than their chapter gives.
 * - Completion signal: the card on the screen, and the saved draft.
 * - Platform prerequisites: none beyond the hermetic launcher.
 * - Shared resources: none; its own userData and HOME.
 */
/** Words the second journey puts in the story itself, and what its card must show of them. */
const DALIA_BODY = "The last lantern keeper.";
const CONNECTED = "lives in · Saltmere";
const FIRST_SCENE = "The dark coast · The storm";
const DUEL_MENDED = "Dalia raised both hands. Dalia’s lamp went out.";

test("a story word shows what it is connected to and where it first appears", async () => {
  const userDataDir = scratchDir("heygm-story-");
  const db = openDatabase(userDataDir);
  const project = "repo-lantern";
  seedProject(db, { id: project, name: "Lantern Keeper", path: scratchDir("heygm-lantern-") });
  const store = new StoryStore(db);
  const add = (draft: StoryContent) => store.addPage(project, draft, Date.now());
  const harbor = add({ ...emptyContent("place", "Saltmere"), body: "A town in the fog." });
  const dalia = add({
    ...emptyContent("character", "Dalia"),
    body: DALIA_BODY,
    links: [{ to: harbor, label: "lives in" }],
  });
  const duel = add({
    ...emptyContent("scene", "The duel"),
    body: "Dalia raised both hands. Daila’s lamp went out.",
  });
  const storm = add({ ...emptyContent("scene", "The storm"), body: "Dalia lights the lamp." });
  store.saveOutline(
    project,
    {
      title: "",
      chapters: [{ id: "one", title: "The dark coast", scenes: [storm, duel] }],
      variables: [],
    },
    0,
    Date.now(),
  );
  db.close();

  const { app, page, close } = await launchApp({ userDataDir, withMockProvider: true });
  try {
    await runFromSearch(app, page, "story.open");
    const screen = page.locator("[data-story-screen]");
    const row = screen.locator(`[data-story-item="${duel}"]`);
    await focusOn(row);
    await pressKey(row, "Enter");
    await pressKey(screen.locator("[data-story-open-page]"), "Enter");
    const card = page.locator("[data-story-card]");

    const name = screen.locator(`[data-story-name="${dalia}"]`).first();
    await focusOn(name);
    await pressKey(name, "Enter");
    await expect(card).toContainText(DALIA_BODY);
    await expect(card.locator('[data-story-card-part="connected"]')).toContainText(CONNECTED);
    await expect(card.locator('[data-story-card-part="first"]')).toContainText(FIRST_SCENE);
    await expect(card.getByRole("button", { name: "Dalia", exact: true })).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(card).toHaveCount(0);
    await expect(name).toBeFocused();

    // The fields underline the same words, a name spelled wrong among them.
    await pressKey(screen.locator("[data-story-edit]"), "Enter");
    // A frame after the fields are drawn, the one written in takes the cursor
    // and scrolls to the middle, which moves its words from where they stood.
    await expect(screen.locator("[data-story-body]")).toBeFocused();
    const point = async (word: string) => {
      const mark = screen.locator("mark", { hasText: word });
      const box = await settled(page, () => mark.boundingBox());
      if (!box) throw new Error(`${word} is not underlined`);
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    };
    await point("Dalia");
    await expect(card).toContainText(DALIA_BODY);
    await page.mouse.move(2, 2);
    await expect(card).toHaveCount(0);

    await point("Daila");
    await card.getByRole("button", { name: m.storyCardFix() }).click();
    await expect(screen.locator("[data-story-body]")).toHaveValue(DUEL_MENDED);
    await expect
      .poll(() => readSavedData(userDataDir, (held) => new StoryStore(held).page(duel)?.draft.body))
      .toBe(DUEL_MENDED);

    await point("Dalia’s");
    await card.getByRole("button", { name: "Saltmere", exact: true }).click();
    await expect(screen.locator("[data-story-name-shown]")).toHaveText("Saltmere");
  } finally {
    await close();
  }
});

/**
 * Someone with no game yet, then with an empty story (docs/story.md).
 *
 * - Promised result: the empty screen leads to making a game; looking through
 *   the page kinds with the arrows makes no page; a page with only a name
 *   cannot be approved, and one with words can; Open Settings lands on the
 *   writing model.
 * - Data: none, then one project with no pages.
 * - Completion signal: the pages listed, and the saved approved version.
 * - Platform prerequisites: none beyond the hermetic launcher.
 * - Shared resources: none; its own userData and HOME.
 */
test("an empty story leads somewhere, and only a page with words can be approved", async () => {
  const userDataDir = scratchDir("heygm-story-");
  const { app, page, close } = await launchApp({ userDataDir, withMockProvider: true });
  try {
    const screen = page.locator("[data-story-screen]");
    await test.step("with no game, one press leads to making one", async () => {
      await runFromSearch(app, page, "story.open");
      await pressKey(screen.locator("[data-story-make-game]"), "Enter");
      await expect(page.locator('[data-game-start-screen="home"]')).toBeVisible();
    });
    await page.evaluate(() => window.heygm.repos.setup({ kind: "init", name: "moth-post" }));
    await runFromSearch(app, page, "story.open");
    const pages = screen.locator('[data-story-item]:not([data-story-item="outline"])');
    await pressKey(screen.locator('[data-story-tells="chapters"]'), "Enter");
    await pressKey(screen.locator("[data-story-more-tools] summary"), "Enter");
    await pressKey(screen.locator('[data-story-tool="pages"]'), "Enter");
    await test.step("the arrows look through the page kinds and make nothing", async () => {
      const add = screen.getByLabel(m.storyAddPage());
      await focusOn(add);
      await page.keyboard.press("ArrowDown");
      await page.keyboard.press("ArrowDown");
      await expect(pages).toHaveCount(0);
      await page.keyboard.press("Enter");
      await expect(screen.locator("[data-story-title]")).toBeVisible();
    });
    await test.step("only a page with words can be approved", async () => {
      const approve = screen.locator("[data-story-approve]");
      await expect(screen.locator("[data-story-title]")).toBeFocused();
      await expect(approve).toBeDisabled();
      await expect(screen.locator("[data-story-state-line]")).toContainText(m.storyCardEmpty());
      const body = screen.locator("[data-story-body]");
      await focusOn(body);
      await typeInto(body, "Moths carry the letters.");
      await pressKey(approve, "Enter");
      await expect(screen.locator("[data-story-state-line]")).toHaveText(m.storyApproved());
      await expect(approve).toHaveCount(0);
    });
    await test.step("Open Settings lands on the writing model", async () => {
      await pressKey(screen.getByRole("button", { name: m.storyWriteHelp() }), "Enter");
      await pressKey(screen.locator("[data-story-settings]"), "Enter");
      await expect(page.getByLabel(m.storyWriterTitle())).toBeInViewport();
    });
  } finally {
    await close();
  }
});

/**
 * The story line and Find (docs/story.md, "The screen").
 *
 * - Promised result: Find opens a scene by its name; a choice leads to the
 *   scene it names, which can be approved; Earlier moves a scene, over a
 *   chapter's edge too, and keeps the keyboard's place; a new scene lands in
 *   the chapter it was added to; taking a page out can be undone.
 * - Data: `seedStory`, two chapters with three scenes.
 * - Completion signal: the plan, and the saved outline and versions.
 * - Platform prerequisites: none beyond the hermetic launcher.
 * - Shared resources: none; its own userData and HOME.
 */
test("the story line opens, orders, approves and adds scenes", async () => {
  test.setTimeout(120_000);
  const userDataDir = scratchDir("heygm-story-");
  const ids = seedStory(userDataDir);
  const { page, close } = await launchApp({ userDataDir, withMockProvider: true });
  const saved = <T>(read: (store: StoryStore) => T) =>
    readSavedData(userDataDir, (held) => read(new StoryStore(held)));
  const order = () =>
    saved((store) => store.book(ids.project).outline.chapters.map(({ scenes }) => scenes));
  try {
    const screen = page.locator("[data-story-screen]");
    const shown = screen.locator("[data-story-name-shown]");
    const card = (id: string) => screen.locator(`[data-story-item="${id}"]`);
    const press = (name: string) =>
      pressKey(screen.getByRole("button", { name, exact: true }), "Enter");

    await test.step("Find opens a scene by a word of its name", async () => {
      await pressKey(page.getByRole("button", { name: "Find", exact: true }), "Enter");
      await typeInto(commandSearch(page).field, "wet letter");
      await expect(page.locator("[data-find-story]")).toContainText(STORY.first);
      await page.keyboard.press("Enter");
      await expect(shown).toHaveText(STORY.first);
    });
    await test.step("a choice leads to its scene, which can be approved", async () => {
      await press(STORY.choice);
      await expect(shown).toHaveText(STORY.second);
      expect(saved((store) => store.page(ids.second)?.approved)).toBeUndefined();
      await press(m.storyApproveScene());
      await expect(screen.locator("[data-story-state-line]")).toHaveText(m.storyApproved());
      expect(saved((store) => store.page(ids.second)?.approved?.version)).toBe(1);
      await press(m.storyBackPlain());
      await expect(shown).toHaveText(STORY.first);
      await press(m.storyBackPlain());
      await expect(card(ids.second)).toContainText(m.storyStageReady());
    });
    await test.step("Earlier crosses into the chapter before and keeps the keyboard", async () => {
      await pressKey(card(ids.third), "Enter");
      await press(m.storyWriteIt());
      await expect(screen.locator(`[data-story-writing="${ids.third}"]`)).toBeVisible();
      const earlier = screen.getByRole("button", { name: m.storyEarlier(), exact: true });
      await pressKey(earlier, "Enter");
      await expect.poll(order).toEqual([[ids.first, ids.second, ids.third], []]);
      await expect(earlier).toBeFocused();
      await pressKey(earlier, "Enter");
      await expect.poll(order).toEqual([[ids.first, ids.third, ids.second], []]);
    });
    await test.step("a new scene lands in the chapter it was added to", async () => {
      const plan = screen.getByRole("radio", { name: m.storyPlan(), exact: true });
      await focusOn(screen.getByRole("radio", { name: m.storyToolWrite(), exact: true }));
      await page.keyboard.press("ArrowLeft");
      await expect(plan).toBeChecked();
      const chapter = screen.locator('[data-story-chapter="two"]');
      await pressKey(chapter.locator("[data-story-plus]"), "Enter");
      await typeInto(screen.locator("[data-story-answer-field]"), LAST_SCENE);
      await page.keyboard.press("Enter");
      await press(m.storyEnough());
      const made = chapter.locator("[data-story-piece-card]");
      await expect(made).toHaveCount(1);
      await expect(made).toContainText(LAST_SCENE);
      await expect(made).toBeFocused();
    });
    await test.step("a page taken out comes back with Undo", async () => {
      await pressKey(card(ids.first), "Enter");
      await pressKey(screen.locator("[data-story-open-page]"), "Enter");
      await press(m.storyMore());
      await pressKey(screen.locator("[data-story-remove]"), "Enter");
      await expect(card(ids.second)).toBeVisible();
      await expect(card(ids.first)).toHaveCount(0);
      await press(m.storyUndo());
      await expect(shown).toHaveText(STORY.first);
    });
  } finally {
    await close();
  }
});
