import { join } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { openDatabase } from "../../src/core/storage/db";
import * as m from "../../src/shared/i18n/messages.generated";
import { cardBody } from "./frames";
import { seedGames } from "./gameProjects";
import { launchApp } from "./launch";
import { resizeWindow } from "./layout";
import { windowShot } from "./pictures";
import { promptInput } from "./prompt";
import { hold, holdButton } from "./safePress";
import { JUDGE_LINE, JUDGED_GAME } from "./scenarios/gameJudge";
import {
  gameRounds,
  ROUND_CHANGED,
  ROUND_CHECK_TITLE,
  ROUND_JOBS,
  ROUND_WORDS,
} from "./scenarios/gameRounds";
import { openSettingsPlace } from "./settingsPlaces";
import { cardReply, completionAction, shownCard, stageAtRest } from "./stack";
import { setThemeViaSettings } from "./theme";
import { pressKey } from "./windowKeys";

/**
 * How a round went (docs/game-path.md, "How a round went").
 *
 * - Promised result: ending a Build round shows what passed the first time,
 *   what the judge sent back, what a part cost and one thing to fix; Add the
 *   check starts a helper whose check goes into the game; Not now and
 *   Continue only close the card; Usage lists every round.
 * - Data: one disposable local game; the GM, the helpers and the judge are
 *   stand-ins, whose answers the ledger prices.
 * - Completion signal: the card, the commits on the game's main branch and the table in Usage.
 * - Platform prerequisites: none beyond the hermetic launcher.
 * - Shared resources: none; its own userData and HOME.
 */
const SHOTS = process.env.HEYGM_ROUNDS_SHOTS;
const LOOK = process.env.HEYGM_ROUNDS_LOOK === "light" ? "light" : "dark";
const picture = async (page: Page, name: string) => {
  if (!SHOTS) return;
  await page.waitForTimeout(900);
  await windowShot(page, join(SHOTS, `round-${name}-${LOOK}.png`));
};

test("each round ends with its numbers, and one thing to fix becomes a check", async () => {
  test.setTimeout(10 * 60_000);
  const { userDataDir, git, dirs } = seedGames({ lamp: JUDGED_GAME });
  // The stand-in models have no price, so the ledger prices each of their answers.
  const db = openDatabase(userDataDir);
  db.exec(
    "CREATE TRIGGER e2e_price AFTER INSERT ON usage_events BEGIN UPDATE usage_events SET cost = 0.3 WHERE id = NEW.id; END",
  );
  db.close();
  const launched = await launchApp({
    withMockProvider: true,
    scenarios: [gameRounds],
    userDataDir,
  });
  const inGame = (file: string) => git("-C", dirs.lamp, "show", `main:${file}`).toString();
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
      for (const id of ["idea", "prototype", "plan"] as const)
        await window.heygm.game.change("repo-lamp", { step: { id, to: "passed" } });
    });
    const [falls, wind, moon] = ROUND_JOBS;
    const studio = () => page.getByRole("button", { name: "Studio", exact: true }).click();
    const ask = async ({ marker, title }: (typeof ROUND_JOBS)[number]) => {
      const input = promptInput(page);
      await input.fill(marker);
      await input.press("Enter");
      await expect(shownCard(page, title)).toBeVisible({ timeout: 150_000 });
      await stageAtRest(page);
    };
    const add = async (title: string, file: string, text: string) => {
      await (await completionAction(page, title)).click();
      await expect.poll(() => tryRead(() => inGame(file)), { timeout: 60_000 }).toContain(text);
      await expect(shownCard(page, title)).toHaveCount(0, { timeout: 60_000 });
    };
    const roundCard = page.locator('[data-game-now="round-done"]');
    const number = (id: string) => roundCard.locator(`[data-round-number="${id}"]`);
    const endBuild = async () => {
      await page.locator("[data-open-game-path]").click();
      await page.locator('[data-game-step="build"]').click();
      await hold(holdButton(page, "skip-step"));
      await expect(roundCard).toBeVisible();
      // One yellow button on the page, and nothing under the card until it is answered.
      await expect(page.locator("[data-game-now]")).toHaveCount(1);
    };
    const nextRound = () =>
      page.evaluate(() => window.heygm.game.change("repo-lamp", { again: true }));

    // Round 1: the judge sent it back once.
    await ask(falls);
    await add(falls.title, "lamp.js", "fall = 2");
    await endBuild();
    await expect(roundCard).toContainText(m.gameRoundDone({ number: "1" }));
    await expect(number("first")).toContainText(m.uiTaskFactsPlanCount({ done: "0", total: "1" }));
    await expect(number("judge").locator("dd")).toHaveText("1");
    await expect(number("cost")).toContainText(m.gameRoundCost());
    const first = await number("cost").locator("dd").innerText();
    expect(first).toMatch(/^\$[1-9]/);
    await expect(roundCard.locator("[data-round-fix='judge']")).toContainText(JUDGE_LINE);
    await picture(page, "card");
    await page.locator('[data-game-round="add"]').click();
    await expect(roundCard).toHaveCount(0);
    await expect(page.locator('[data-game-now="people"]')).toBeVisible();
    await picture(page, "after");

    // The helper's check goes into the game like any other work.
    await studio();
    await expect(shownCard(page, ROUND_CHECK_TITLE)).toBeVisible({ timeout: 150_000 });
    await stageAtRest(page);
    await add(ROUND_CHECK_TITLE, ".heygm/game-map.json", "A fall is short");

    // Round 2: the person sent it back in their own words.
    await nextRound();
    await ask(wind);
    await cardReply(page).field.fill(ROUND_WORDS);
    await cardReply(page).send.click();
    await expect
      .poll(() => tryRead(() => git("-C", dirs.lamp, "log", "--all", "-p").toString()), {
        timeout: 150_000,
      })
      .toContain("wind = 2");
    await expect(shownCard(page, wind.title)).toBeVisible({ timeout: 150_000 });
    await expect(cardBody(page, wind.title).getByText(ROUND_CHANGED)).toBeVisible({
      timeout: 60_000,
    });
    await stageAtRest(page);
    await add(wind.title, "lamp.js", "wind = 2");
    await endBuild();
    await expect(number("judge").locator("dd")).toHaveText("0");
    await expect(number("cost")).toContainText(first);
    await expect(roundCard.locator("[data-round-fix='person']")).toContainText(ROUND_WORDS);
    await picture(page, "person");
    await pressKey(page.locator('[data-game-round="no"]'), "Enter");
    await expect(roundCard).toHaveCount(0);

    // Round 3: nothing came back, so there is nothing to add.
    await nextRound();
    await studio();
    await ask(moon);
    await add(moon.title, "lamp.js", "moon = 2");
    await endBuild();
    await expect(number("first")).toContainText(m.uiTaskFactsPlanCount({ done: "1", total: "1" }));
    await expect(page.locator('[data-game-round="add"]')).toHaveCount(0);
    await page.getByRole("button", { name: m.gameContinue(), exact: true }).click();
    await expect(roundCard).toHaveCount(0);

    await page.getByRole("button", { name: "Settings", exact: true }).click();
    await openSettingsPlace(page, "usage");
    await page.locator("[data-usage-all] > summary").click();
    const row = (at: number) => page.locator("[data-usage-rounds-of='repo-lamp'] tbody tr").nth(at);
    await expect(row(0)).toBeVisible();
    await expect(row(1).locator('[data-round-number="you"]')).toHaveText("1");
    await expect(row(2).locator('[data-round-number="judge"]')).toHaveText("1");
    await expect(row(2).locator('[data-round-number="cost"]')).toHaveText(first);
    await page.locator("[data-usage-rounds]").scrollIntoViewIfNeeded();
    await picture(page, "usage");
  } finally {
    await launched.close();
  }
});

/** A file the game does not have yet reads as nothing. */
function tryRead(read: () => string): string {
  try {
    return read();
  } catch {
    return "";
  }
}
