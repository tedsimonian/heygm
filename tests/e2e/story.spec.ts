import { expect, test } from "@playwright/test";
import { openDatabase } from "../../src/core/storage/db";
import { StoryStore } from "../../src/core/story/storyStore";
import { seedProject } from "../../src/core/workspace/seedProject";
import * as m from "../../src/shared/i18n/messages.generated";
import { emptyContent, type StoryContent } from "../../src/shared/story/types";
import { scratchDir } from "../helpers/scratchDirs";
import { launchApp } from "./launch";
import { readSavedData } from "./savedData";
import { CLASH, storyWriting, WRITTEN_BODY, WRITTEN_NOTE } from "./scenarios/storyWriting";
import { focusOn, pressKey, runFromSearch, typeInto } from "./windowKeys";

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
    await focusOn(row(mara));
    await pressKey(row(mara), "Enter");
    await expect(screen.locator("[data-story-title]")).toHaveValue("Mara Vell");

    const ask = screen.locator("[data-story-ask]");
    await focusOn(ask);
    await typeInto(ask, "Say who she is.");
    await press(m.storyWrite());
    await expect(screen.getByText(WRITTEN_NOTE)).toBeVisible();
    await expect(screen.locator("[data-story-body]")).toHaveValue("");
    await press(m.storySuggestionUse());
    await expect(screen.locator("[data-story-body]")).toHaveValue(WRITTEN_BODY);
    expect(saved(mara)).toMatchObject({ version: 1, content: { body: "" } });
    await press(m.storyApprove());
    await expect
      .poll(() => saved(mara))
      .toMatchObject({ version: 2, content: { body: WRITTEN_BODY } });

    await focusOn(row(duel));
    await pressKey(row(duel), "Enter");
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
