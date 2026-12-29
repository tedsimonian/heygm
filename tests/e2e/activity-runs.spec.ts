import { expect, type Page, test } from "@playwright/test";
import { ACTIONS } from "../../src/shared/actions";
import { feedLineFrom } from "../../src/shared/feed";
import { DEFAULT_APPEARANCE, type UiSize } from "../../src/shared/preferences";
import { waitForFirstmateIdle } from "./crew";
import { type LaunchedApp, launchApp } from "./launch";
import { APP_CATALOG_PROMPT_MARKER } from "./mockProvider";
import { promptInput } from "./prompt";
import { dockTitle, feedLine } from "./rails";
import { settingRow } from "./settings";
import { openSettingsPlace } from "./settingsPlaces";

/**
 * A run of the captain's own steps on one setting settles where it is
 * written (docs/orchestrator-contract.md, "Settled runs"): one run of
 * window sizes is one Activity line naming where it started and where it
 * settled, and one change on the record, also after a restart. Anything
 * else in Activity - Firstmate's change among them - ends the run, and a
 * panel folded and opened again leaves nothing.
 */

const size = ACTIONS["window-size"];
/** A fresh install's size, where the first run starts. */
const START = DEFAULT_APPEARANCE.size as UiSize;

/** The captain's line for a run from one size to another. */
function captainSize(from: UiSize, to: UiSize): string {
  const text = size.settled?.({ size: from }, { size: to }) ?? "";
  return feedLineFrom({ type: "personalized", actor: "captain", text })?.text ?? text;
}

/** Activity's lines as the core keeps them, oldest first. */
async function activityLines(page: Page): Promise<string[]> {
  return (await page.evaluate(() => window.heygm.feed.recent())).map((line) => line.text);
}

async function operations(page: Page): Promise<string[]> {
  const board = await page.evaluate(() => window.heygm.tasks.board());
  return board.tasks
    .filter((task) => task.kind === "operation")
    .sort((a, b) => a.createdAt - b.createdAt)
    .map((task) => task.title);
}

/** The sizes in `sizes` picked one after another, each saved on its own. */
async function pickSizes(page: Page, sizes: UiSize[]): Promise<void> {
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await openSettingsPlace(page, "appearance", { item: "size" });
  for (const one of sizes) {
    await settingRow(page, "size")
      .getByRole("radio", { name: `${one}%`, exact: true })
      .check();
    await expect
      .poll(async () => (await page.evaluate(() => window.heygm.settings.getAppearance())).size)
      .toBe(one);
  }
  await page.keyboard.press("Escape");
}

test("a run of window sizes is one Activity line and one change, also after a restart", async () => {
  let launched: LaunchedApp = await launchApp({ withMockProvider: true });
  const { userDataDir, homeDir } = launched;
  try {
    const { page } = launched;
    const before = await operations(page);
    await pickSizes(page, [90, 110, 125]);
    await expect(feedLine(page, captainSize(START, 125))).toBeVisible();
    const lines = await activityLines(page);
    expect(lines.filter((line) => line === captainSize(START, 125))).toHaveLength(1);
    expect(lines).not.toContain(captainSize(START, 90));
    expect(lines).not.toContain(captainSize(START, 110));
    expect(await operations(page)).toEqual([
      ...before,
      size.settled?.({ size: START }, { size: 125 }),
    ]);
  } finally {
    await launched.close();
  }

  launched = await launchApp({ withMockProvider: true, userDataDir, homeDir });
  try {
    const { page } = launched;
    await expect(feedLine(page, captainSize(START, 125))).toBeVisible();
    expect(
      (await activityLines(page)).filter((line) => line === captainSize(START, 125)),
    ).toHaveLength(1);
    const kept = await operations(page);
    expect(
      kept.filter((title) => title === size.settled?.({ size: START }, { size: 125 })),
    ).toHaveLength(1);

    // Firstmate's change in the middle ends the captain's run: the next step starts another.
    await pickSizes(page, [110]);
    await expect(feedLine(page, captainSize(125, 110))).toBeVisible();
    const input = promptInput(page);
    await input.fill(
      `${APP_CATALOG_PROMPT_MARKER}${JSON.stringify({ action: "window-size", value: { size: 90 } })}`,
    );
    await input.press("Enter");
    const firstmate = feedLineFrom({
      type: "personalized",
      actor: "firstmate",
      text: size.done({ size: 90 }),
    })?.text;
    if (!firstmate) throw new Error("GM's change writes no line");
    await expect(feedLine(page, firstmate)).toBeVisible({ timeout: 30_000 });
    await waitForFirstmateIdle(page);
    await pickSizes(page, [100]);
    await expect(feedLine(page, captainSize(90, 100))).toBeVisible();
    const after = await activityLines(page);
    const order = [captainSize(125, 110), firstmate, captainSize(90, 100)].map((line) =>
      after.indexOf(line),
    );
    expect(order.every((index) => index >= 0)).toBe(true);
    expect(order).toEqual([...order].sort((a, b) => a - b));
    expect(await operations(page)).toEqual([
      ...kept,
      size.settled?.({ size: 125 }, { size: 110 }),
      size.done({ size: 90 }),
      size.settled?.({ size: 90 }, { size: 100 }),
    ]);

    // A panel folded and opened again comes back where it started: no line, no change.
    const activity = page.locator('[data-side-panel="activity"]');
    const collapse = ACTIONS["panel-collapse"];
    const foldLines = [true, false].map(
      (collapsed) =>
        feedLineFrom({
          type: "personalized",
          actor: "captain",
          text: collapse.done({ surface: "activity", collapsed }),
        })?.text,
    );
    const linesBefore = await activityLines(page);
    const operationsBefore = await operations(page);
    await activity.getByRole("button", { name: `Collapse ${dockTitle("activity")}` }).click();
    await expect(activity).toHaveAttribute("data-side-panel-collapsed", "");
    await activity.getByRole("button", { name: `Expand ${dockTitle("activity")}` }).click();
    await expect(activity).not.toHaveAttribute("data-side-panel-collapsed", "");
    await expect
      .poll(
        async () =>
          (await page.evaluate(() => window.heygm.settings.getLayout())).collapsedPanels.activity,
      )
      .toBeFalsy();
    await expect.poll(() => activityLines(page)).toEqual(linesBefore);
    for (const line of foldLines) expect(await activityLines(page)).not.toContain(line);
    expect(await operations(page)).toEqual(operationsBefore);
  } finally {
    await launched.close();
  }
});
