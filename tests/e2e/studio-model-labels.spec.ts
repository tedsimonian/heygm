import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { modelDisplayName } from "../../src/shared/modelDisplayName";
import { shortTaskTitle } from "../../src/shared/taskTitle";
import { type LaunchedApp, launchApp } from "./launch";
import { CANCEL_PROMPT_MARKER, SPAWN_PROMPT_MARKER } from "./mockProvider";
import { promptInput } from "./prompt";
import { expandDock, expectRecordBody, hideRecord, pressRow, recordCard, taskFact } from "./rails";
import { openSettingsPlace } from "./settingsPlaces";
import {
  studioModelName,
  studioModelNameLayout,
  studioModelNames,
  studioOnTable,
  studioSummary,
} from "./studio";
import { studioRoster } from "./studioRoster";
import { setThemeViaSettings } from "./theme";
import { focusOn } from "./windowKeys";

const roster = (count: number) => studioRoster(count);

/** Each choice's pill in Settings → Appearance → Studio labels. */
async function chooseLabels(page: Page, label: "Model" | "Task key" | "Short title" | "Off") {
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await openSettingsPlace(page, "appearance", { item: "studio-labels" });
  await page.locator('[data-setting="studio-labels"]').getByText(label, { exact: true }).click();
}

// The labels' choice (a plan, the person's words: "a choice between
// a few options: model name, task key, or a short max-3-word desc of the task").
const LONG_TITLE = "Plan helper labels: model, task key or short description";
// LONG_TITLE's first three words, cut where a task has no short title of its own.
const LONG_TITLE_CUT = "Plan helper labels…";
const SHORT_TITLE = "Studio label choice";
const SHORT_TITLE_BUILDER_TITLE = "Let a person choose what the helpers label show";

// Short title is the default (the person's words: "let's make the "short
// title" the default studio label in the animation area").
test("studio labels default to short titles, change at once and survive restart independently of window storage", async () => {
  const fixture = await studioRoster(6, {
    title: (index) => (index === 1 ? LONG_TITLE : `Label example ${index + 1}`),
    shortTitle: (index) => (index === 0 ? SHORT_TITLE : undefined),
  });
  let app: LaunchedApp = await launchApp({ ...fixture, withMockProvider: true });
  const expected: [string, string] = [
    modelDisplayName(fixture.models[0]),
    modelDisplayName(fixture.models[1]),
  ];
  try {
    const { page } = app;
    await expect(studioModelNames(page)).toHaveCount(6);
    await expect(studioModelName(page, "label-studio-0")).toHaveText(SHORT_TITLE);
    await expect(studioModelName(page, "label-studio-1")).toHaveText(LONG_TITLE_CUT);
    const view = await page.evaluate(() => window.heygm.models.slots());
    const rows = [...view.models, ...view.byName];
    for (const model of fixture.models)
      expect(
        rows.find((row) => row.provider === model.provider && row.id === model.id)?.label,
      ).toBe(model.label);
    const board = await page.evaluate(() => window.heygm.tasks.board());
    expect(board.tasks.find((task) => task.id === "label-studio-0")?.model).toBe(
      `${fixture.models[0].provider}/${fixture.models[0].id}`,
    );
    const evidence = {
      catalog: fixture.models.map((model) =>
        rows.find((row) => row.provider === model.provider && row.id === model.id),
      ),
      assignments: board.tasks.map(({ id, model }) => ({ id, model })),
      visible: await studioModelNames(page).allTextContents(),
      hiddenAfterRestart: false,
      shownAgain: false,
      hiddenBehindRecordAndRestored: false,
    };
    await page.emulateMedia({ reducedMotion: "reduce" });
    mkdirSync(test.info().outputPath("studio-model-labels"), { recursive: true });
    await page.screenshot({
      animations: "disabled",
      path: test.info().outputPath("studio-model-labels/default-dark.png"),
    });
    // Pointing at a name is pointing at its helper: its summary carries
    // the complete model name, and leaving it or Esc closes it.
    await studioModelName(page, "label-studio-1").hover();
    await expect(studioSummary(page)).toHaveAttribute("data-studio-summary", "label-studio-1");
    await expect(taskFact(studioSummary(page), "model")).toHaveText(expected[1]);
    await page.mouse.move(12, 12);
    await expect(studioSummary(page)).toHaveCount(0);
    await studioModelName(page, "label-studio-1").hover();
    await expect(studioSummary(page)).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(studioSummary(page)).toHaveCount(0);
    // Current main uses records in the card stack: their hidden/inert frame
    // must also hide names and inspection, then restore them.
    const task = board.tasks.find((task) => task.id === "label-studio-0");
    if (!task) throw new Error("The seeded task record is missing");
    await focusOn(studioModelName(page, "label-studio-1"));
    await expect(studioSummary(page)).toBeVisible();
    await expandDock(page, "now");
    await pressRow(page, task.key);
    await expect(recordCard(page)).toHaveAttribute("data-task-record", task.id);
    await expectRecordBody(page);
    await expect(studioModelNames(page)).toHaveCount(0);
    await expect(studioSummary(page)).toHaveCount(0);
    await hideRecord(page).click();
    await expect(studioModelNames(page)).toHaveCount(6);
    evidence.hiddenBehindRecordAndRestored = true;
    await page.getByRole("button", { name: "Settings", exact: true }).click();
    await openSettingsPlace(page, "appearance", { item: "studio-labels" });
    const choice = (on: Page, label: string) =>
      on.locator('[data-setting="studio-labels"]').getByRole("radio", { name: label, exact: true });
    await expect(choice(page, "Short title")).toBeChecked();
    await page.keyboard.press("Escape");
    await chooseLabels(page, "Model");
    await page.keyboard.press("Escape");
    await expect(studioModelName(page, "label-studio-0")).toHaveText(expected[0]);
    await expect(studioModelName(page, "label-studio-1")).toHaveText(expected[1]);
    // A task key shows in the code font, as keys do everywhere.
    await chooseLabels(page, "Task key");
    await expect
      .poll(
        async () =>
          (await page.evaluate(() => window.heygm.settings.getPreferences())).appearance
            .studioLabels,
      )
      .toBe("key");
    await page.keyboard.press("Escape");
    const keyOf = (id: string) => board.tasks.find((row) => row.id === id)?.key ?? "";
    await expect(studioModelName(page, "label-studio-0")).toHaveText(keyOf("label-studio-0"));
    await expect(studioModelName(page, "label-studio-1")).toHaveText(keyOf("label-studio-1"));
    await focusOn(studioModelName(page, "label-studio-0"));
    const shown = page.locator("[data-studio-job]");
    await expect(shown).toHaveText(keyOf("label-studio-0"));
    const fonts = await shown.evaluate((element) => {
      const mono = document.createElement("span");
      mono.style.fontFamily = "var(--font-mono)";
      document.body.append(mono);
      const read = {
        label: getComputedStyle(element).fontFamily,
        mono: getComputedStyle(mono).fontFamily,
      };
      mono.remove();
      return read;
    });
    expect(fonts.label).toBe(fonts.mono);
    await page.screenshot({
      animations: "disabled",
      path: test.info().outputPath("studio-model-labels/task-keys.png"),
    });
    // A short title as written, else the title's first three words.
    await chooseLabels(page, "Short title");
    await page.keyboard.press("Escape");
    await expect(studioModelName(page, "label-studio-0")).toHaveText(SHORT_TITLE);
    await expect(studioModelName(page, "label-studio-1")).toHaveText(LONG_TITLE_CUT);
    await expect(studioModelName(page, "label-studio-2")).toHaveText("Label example 3");
    await page.screenshot({
      animations: "disabled",
      path: test.info().outputPath("studio-model-labels/short-titles.png"),
    });
    await chooseLabels(page, "Off");
    await expect
      .poll(
        async () =>
          (await page.evaluate(() => window.heygm.settings.getPreferences())).appearance
            .showStudioModelNames,
      )
      .toBe(false);
    await page.screenshot({
      animations: "disabled",
      path: test.info().outputPath("studio-model-labels/setting-off.png"),
    });
    await page.keyboard.press("Escape");
    await expect(studioModelNames(page)).toHaveCount(0);
    await page.screenshot({
      animations: "disabled",
      path: test.info().outputPath("studio-model-labels/hidden.png"),
    });
    await setThemeViaSettings(page, "light");
    expect(
      (await page.evaluate(() => window.heygm.settings.getPreferences())).appearance
        .showStudioModelNames,
    ).toBe(false);
    await app.close();
    for (const name of [
      "Local Storage",
      "Session Storage",
      "IndexedDB",
      "databases",
      "WebStorage",
    ]) {
      // e2e-fixture: mutation -- Prove saved studio labels survive loss of window caches or the account catalog.
      rmSync(join(fixture.userDataDir, name), { recursive: true, force: true });
    }
    app = await launchApp({ ...fixture, withMockProvider: true });
    // Hidden names must not remove the seeded studio. The table's own tests hold where they
    // stand, not this restart/persistence journey.
    await expect.poll(() => studioOnTable(app.page)).toBe(6);
    await expect(studioModelNames(app.page)).toHaveCount(0);
    expect(
      (await app.page.evaluate(() => window.heygm.settings.getPreferences())).appearance
        .showStudioModelNames,
    ).toBe(false);
    evidence.hiddenAfterRestart =
      (await app.page.evaluate(() => window.heygm.settings.getPreferences())).appearance
        .showStudioModelNames === false;
    await app.page.getByRole("button", { name: "Settings", exact: true }).click();
    await openSettingsPlace(app.page, "appearance", { item: "studio-labels" });
    await expect(choice(app.page, "Off")).toBeChecked();
    await app.page
      .locator('[data-setting="studio-labels"]')
      .getByText("Model", { exact: true })
      .click();
    await expect
      .poll(
        async () =>
          (await app.page.evaluate(() => window.heygm.settings.getPreferences())).appearance
            .showStudioModelNames,
      )
      .toBe(true);
    await app.page.keyboard.press("Escape");
    await expect(studioModelNames(app.page)).toHaveCount(6);
    evidence.shownAgain =
      (await app.page.evaluate(() => window.heygm.settings.getPreferences())).appearance
        .showStudioModelNames === true;
    writeFileSync(
      test.info().outputPath("studio-model-labels/behavior.json"),
      `${JSON.stringify(evidence, null, 2)}\n`,
    );
    await app.page.emulateMedia({ reducedMotion: "reduce" });
    await studioModelNameLayout(app.page);
    await app.page.screenshot({
      animations: "disabled",
      path: test.info().outputPath("studio-model-labels/restored-light.png"),
    });
  } finally {
    await app.close();
  }
});

// A review's title is the host's own, "Review: " before its builder's title cut
// to fit, so its short title read the same three words cut. The
// person chose a label saying it is a review and naming the builder's short
// title: "Review: Draft PR send".
test("a reviewer's short-title label names the builder it reviews by that builder's short title", async () => {
  const builders = [SHORT_TITLE_BUILDER_TITLE, LONG_TITLE];
  const fixture = await studioRoster(4, {
    title: (index) => builders[index] ?? shortTaskTitle(`Review: ${builders[index - 2]}`),
    shortTitle: (index) => (index === 0 ? SHORT_TITLE : undefined),
    reviewOf: (index) => (index >= 2 ? index - 2 : undefined),
  });
  const app = await launchApp({ ...fixture, withMockProvider: true });
  try {
    const { page } = app;
    const board = await page.evaluate(() => window.heygm.tasks.board());
    const reviewOf = (id: string) => board.tasks.find((task) => task.id === id)?.reviewOf;
    expect(reviewOf("label-studio-2")).toBe("label-studio-0");
    expect(reviewOf("label-studio-3")).toBe("label-studio-1");
    await chooseLabels(page, "Short title");
    await page.keyboard.press("Escape");
    await expect(studioModelName(page, "label-studio-2")).toHaveText(`Review: ${SHORT_TITLE}`);
    await expect(studioModelName(page, "label-studio-3")).toHaveText(`Review: ${LONG_TITLE_CUT}`);
    await page.screenshot({
      animations: "disabled",
      path: test.info().outputPath("studio-model-labels/reviewer-short-title.png"),
    });
  } finally {
    await app.close();
  }
});

// The case has room for the names of six resting studio (src/renderer/src/character/cartridge/table.ts).
test("labels switched off stay off while the studio outgrows the case's names and comes back", async () => {
  const count = 6;
  const fixture = await roster(count);
  // Only the local mock may serve new turns. The existing isolated idle tasks
  // keep their assigned identities even when their catalog is unavailable.
  // e2e-fixture: mutation -- Prove saved studio labels survive loss of window caches or the account catalog.
  rmSync(join(fixture.userDataDir, "accounts"), { recursive: true, force: true });
  const app = await launchApp({ ...fixture, withMockProvider: true });
  const title = "Second place example";
  const send = async (text: string) => {
    const input = promptInput(app.page);
    await input.fill(text);
    await input.press("Enter");
  };
  const onStage = () => studioOnTable(app.page);
  const switchNames = async (label: "Model" | "Off") => {
    await chooseLabels(app.page, label);
    await app.page.keyboard.press("Escape");
  };
  const showNames = async () =>
    (await app.page.evaluate(() => window.heygm.settings.getPreferences())).appearance
      .showStudioModelNames;
  try {
    const { page } = app;
    await expect(studioModelNames(page)).toHaveCount(count);
    await switchNames("Off");
    await expect.poll(showNames).toBe(false);
    await expect(studioModelNames(page)).toHaveCount(0);
    // One more helper than names show for, then back.
    await send(`${SPAWN_PROMPT_MARKER} ${title}`);
    await expect.poll(onStage, { timeout: 30_000 }).toBe(count + 1);
    await send(`${CANCEL_PROMPT_MARKER}${title}`);
    // The closing note hides the stage, so its painted studio
    // count may still be one more. Dismiss the note before reading the stage.
    const notes = () => app.page.evaluate(() => window.heygm.cards.list());
    await expect.poll(async () => (await notes()).map((card) => card.author)).toEqual(["gm"]);
    const [note] = await notes();
    await app.page.evaluate((id) => window.heygm.cards.noteDone(id), note?.id ?? "");
    await expect.poll(notes).toEqual([]);
    await expect.poll(onStage, { timeout: 30_000 }).toBe(count);
    // The person's off survived both changes.
    await expect(studioModelNames(page)).toHaveCount(0);
    expect(await showNames()).toBe(false);
    await switchNames("Model");
    await expect(studioModelNames(page)).toHaveCount(count);
  } finally {
    await app.close();
  }
});
