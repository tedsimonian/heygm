import { join } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { BUILD_PACES } from "../../src/shared/game/keepBuilding";
import * as m from "../../src/shared/i18n/messages.generated";
import { cardBody } from "./frames";
import { seedGames } from "./gameProjects";
import { launchApp } from "./launch";
import { resizeWindow } from "./layout";
import { windowShot } from "./pictures";
import { promptInput } from "./prompt";
import { feedLine } from "./rails";
import { JUDGED_GAME } from "./scenarios/gameJudge";
import {
  KEEP_MARKER,
  KEEP_PARTS,
  KEEP_PLAN,
  keepBuilding,
  START_BUILDING,
} from "./scenarios/keepBuilding";
import { settingRow } from "./settings";
import { openSettingsPlace } from "./settingsPlaces";
import { clickInBody, shownCard, stageAtRest } from "./stack";
import { setThemeViaSettings } from "./theme";
import { pressKey } from "./windowKeys";

/**
 * Keep building (docs/game-path.md, "Keep building").
 *
 * - Promised result: the person picks Keep building on the plan's card and
 *   presses Start building once; the first part goes into the game and the
 *   second starts, both with no press; the judge's broken line stops it, and
 *   the Build page and the GM's chat say why; the switch there turns it off,
 *   and Settings holds the choice for new games, off until the person's press.
 * - Data: one disposable local game; the GM, the helpers and the judge are stand-ins.
 * - Completion signal: the commits on the game's main branch and the Build page.
 * - Platform prerequisites: none beyond the hermetic launcher.
 * - Shared resources: none; its own userData and HOME.
 */
const SHOTS = process.env.HEYGM_KEEP_SHOTS;
const LOOK = process.env.HEYGM_KEEP_LOOK === "light" ? "light" : "dark";
const picture = async (page: Page, name: string) => {
  if (!SHOTS) return;
  await page.waitForTimeout(900);
  await windowShot(page, join(SHOTS, `keep-building-${name}-${LOOK}.png`));
};

test("an approved plan builds on by itself until the judge finds a broken line", async () => {
  test.setTimeout(8 * 60_000);
  const { userDataDir, git, dirs } = seedGames({ lamp: JUDGED_GAME });
  const launched = await launchApp({
    withMockProvider: true,
    scenarios: [keepBuilding],
    userDataDir,
  });
  const inGame = () => git("-C", dirs.lamp, "ls-tree", "--name-only", "main").toString();
  const [jump, river, home] = KEEP_PARTS;
  try {
    const { app, page } = launched;
    if (SHOTS) {
      await setThemeViaSettings(page, LOOK);
      await page.addStyleTag({ content: "[data-update-chip]{display:none!important}" });
      await app.evaluate(({ BrowserWindow }) => {
        BrowserWindow.getAllWindows()[0]?.webContents.setZoomFactor(1.75);
      });
      await resizeWindow(app, page, { width: 2240, height: 1400 });
    } else await resizeWindow(app, page, { width: 1280, height: 900 });
    await page.evaluate(async () => {
      await window.heygm.game.start("repo-lamp", { name: "Moth Lamp", way: "idea" });
      for (const id of ["idea", "prototype"] as const)
        await window.heygm.game.change("repo-lamp", { step: { id, to: "passed" } });
    });
    const input = promptInput(page);
    await input.fill(KEEP_MARKER);
    await input.press("Enter");
    await expect(shownCard(page, KEEP_PLAN)).toBeVisible({ timeout: 60_000 });
    const pace = (value: string) => cardBody(page, KEEP_PLAN).locator(`input[value="${value}"]`);
    await expect(pace(BUILD_PACES.withMe)).toBeChecked();
    await clickInBody(pace(BUILD_PACES.keepBuilding));
    await expect(pace(BUILD_PACES.keepBuilding)).toBeChecked();
    await stageAtRest(page);
    await picture(page, "choice");
    await shownCard(page, KEEP_PLAN).getByRole("button", { name: START_BUILDING }).click();

    // The first part is in the game, and the next one starts, with no press.
    await page.locator("[data-open-game-path]").click();
    await page.locator('[data-game-step="build"]').click();
    const row = page.locator('[data-game-row="keep-building"]');
    await expect(row.getByRole("switch")).toBeChecked({ timeout: 60_000 });
    await expect.poll(inGame, { timeout: 150_000 }).toContain(`${jump.id}.js`);
    const work = (state: string, title: string) =>
      page.locator(`[data-game-work="${state}"]`, { hasText: title });
    await expect(work("working", river.title)).toBeVisible({ timeout: 60_000 });
    await expect(work("next", home.title)).toContainText(m.gameKeepNext());
    await expect(page.locator("[data-game-keep-stop]")).toBeVisible();
    await picture(page, "on");

    // The judge's broken line stops it: the version waits for the person, and nothing else starts.
    const why = m.gameKeepStopJudge({ part: river.title });
    await expect(row).toContainText(why, { timeout: 150_000 });
    await expect(work("next", home.title)).toContainText(m.gameWorkNext());
    expect(inGame()).not.toContain(`${river.id}.js`);
    // The box on top opens the version that waits, in place of the button that plays the game.
    await expect(page.locator('[data-game-now="waiting"]')).toContainText(river.title, {
      timeout: 90_000,
    });
    await picture(page, "stopped");
    await page.getByRole("button", { name: "Studio", exact: true }).click();
    await expect(feedLine(page, why)).toHaveCount(1);
    await page.locator("[data-open-game-path]").click();
    await page.locator('[data-game-step="build"]').click();
    await pressKey(row.getByRole("switch"), "Space");
    await expect(row.getByRole("switch")).not.toBeChecked();
    await expect(row).toContainText(m.gameKeepNote());

    await page.getByRole("button", { name: "Settings", exact: true }).click();
    await openSettingsPlace(page, "general", { item: "keep-building" });
    if (SHOTS)
      await app.evaluate(({ BrowserWindow }) => {
        BrowserWindow.getAllWindows()[0]?.webContents.setZoomFactor(1.75);
      });
    const setting = settingRow(page, "keep-building").getByRole("switch");
    await expect(setting).not.toBeChecked();
    await picture(page, "setting");
    await pressKey(setting, "Space");
    await expect(setting).toBeChecked();
    await expect
      .poll(() => page.evaluate(async () => (await window.heygm.game.memory()).keepBuilding))
      .toBe(true);
  } finally {
    await launched.close();
  }
});
