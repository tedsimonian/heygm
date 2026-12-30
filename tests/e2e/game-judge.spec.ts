import { join } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import * as m from "../../src/shared/i18n/messages.generated";
import { cardBody } from "./frames";
import { seedGames } from "./gameProjects";
import { launchApp } from "./launch";
import { resizeWindow } from "./layout";
import { promptInput } from "./prompt";
import { openAdvancedTab } from "./rails";
import {
  gameJudge,
  JUDGE_LINE,
  JUDGE_MARKER,
  JUDGE_SHOWS,
  JUDGE_TITLE,
  JUDGED_GAME,
  judged,
  UNJUDGED_MARKER,
  UNJUDGED_TITLE,
} from "./scenarios/gameJudge";
import { settingRow } from "./settings";
import { openSettingsPlace } from "./settingsPlaces";
import { factsStrip, shownCard, stageAtRest } from "./stack";
import { pressKey } from "./windowKeys";

/**
 * The judge on a game with a vision page (docs/game-judge.md).
 *
 * - Promised result: a second AI's break goes back to the helper once, the
 *   version that still has it reaches the person with that line in the open,
 *   nothing stops their yes, and one switch turns the judge off.
 * - Data: one disposable local game; the helper and the judge are stand-ins.
 * - Completion signal: the merge card, and the commit on the game's main branch.
 * - Platform prerequisites: none beyond the hermetic launcher.
 * - Shared resources: none; its own userData and HOME.
 */
test("the judge sends a broken line back once, then the person decides", async () => {
  test.setTimeout(6 * 60_000);
  const { userDataDir, git, dirs } = seedGames({ lamp: JUDGED_GAME });
  const launched = await launchApp({ withMockProvider: true, scenarios: [gameJudge], userDataDir });
  const inGame = () => git("-C", dirs.lamp, "show", "main:lamp.js").toString();
  try {
    const { app, page } = launched;
    await resizeWindow(app, page, { width: 1280, height: 900 });
    const ask = async (marker: string, title: string) => {
      const input = promptInput(page);
      await input.fill(marker);
      await input.press("Enter");
      const card = shownCard(page, title);
      await expect(card).toBeVisible({ timeout: 150_000 });
      return card;
    };

    const card = await ask(JUDGE_MARKER, JUDGE_TITLE);
    // Told of the map, then of the broken line, and on the second version nothing holds the card.
    expect(judged.answers[1]).toContain("game-map skill");
    expect(judged.answers[2]).toContain(`Breaks: "${JUDGE_LINE}" (${JUDGE_SHOWS})`);
    expect(judged.answers[4]).toContain("Showed the merge card");
    expect(judged.asked).toBe(2);
    // The warning stands on the card's front, with the person's own line, before any button.
    const front = factsStrip(cardBody(page, JUDGE_TITLE));
    await expect(front.judge).toHaveText(m.settleJudgeBreaks({ count: 1 }));
    await expect(front.why("judge")).toContainText(JUDGE_LINE.slice(0, -1));
    await expect(front.why("judge")).toContainText(JUDGE_SHOWS);
    await stageAtRest(page);
    const evidence = process.env.HEYGM_TASK_EVIDENCE_DIR;
    if (evidence) await page.screenshot({ path: join(evidence, "game-judge-card.png") });
    await card.getByRole("button", { name: "Add it to the game" }).click();
    await expect.poll(inGame, { timeout: 30_000 }).toContain("fall = 2");

    const row = await judgeRow(page);
    await expect(row).toBeChecked();
    if (evidence) await page.screenshot({ path: join(evidence, "game-judge-setting.png") });
    await pressKey(row, "Space");
    await expect(row).not.toBeChecked();
    await page.keyboard.press("Escape");
    const quiet = await ask(UNJUDGED_MARKER, UNJUDGED_TITLE);
    await openAdvancedTab(page, "ai");
    const facts = factsStrip(cardBody(page, UNJUDGED_TITLE));
    await expect(facts["game-check"]).toHaveText(m.settleGameCheckRuns());
    await expect(facts.judge).toHaveCount(0);
    expect(judged.asked).toBe(2);
    await quiet.getByRole("button", { name: "Add it to the game" }).click();
    await expect.poll(inGame, { timeout: 30_000 }).toContain("wind = 2");
  } finally {
    await launched.close();
  }
});

async function judgeRow(page: Page) {
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await openSettingsPlace(page, "general", { item: "game-judge" });
  return settingRow(page, "game-judge").getByRole("switch");
}
