import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { expect, test } from "@playwright/test";
import { openDatabase } from "../../src/core/storage/db";
import * as m from "../../src/shared/i18n/messages.generated";
import { scratchDir } from "../helpers/scratchDirs";
import { baseEnv } from "../helpers/standInGh";
import { cardBody } from "./frames";
import { launchApp } from "./launch";
import { resizeWindow } from "./layout";
import { SPAWN_PROMPT_MARKER } from "./mockProvider";
import { seedProject } from "./projectSeed";
import { promptInput } from "./prompt";
import { openAdvancedTab } from "./rails";
import {
  GAME_CHECK_MARKER,
  GAME_CHECK_TITLE,
  gameCheck,
  gameCheckAnswers,
  MOTH_GAME,
  MOTH_LAMP_CHECK,
  MOTH_SCREEN_CHECK,
} from "./scenarios/gameCheck";
import { factsStrip, shownCard, stageAtRest } from "./stack";

/**
 * A person asks for one small change to a game with a map. HeyGM plays the
 * version itself, sends a failed one back to the crewmate and shows the card
 * only for the version that passed (docs/game-map.md). Its data is a
 * disposable local project; it shares no sign-in or folder with another journey.
 */
test("a game's merge card waits for HeyGM's own check to pass", async () => {
  test.setTimeout(3 * 60_000);
  const userDataDir = scratchDir("heygm-game-check-");
  const dir = join(userDataDir, "moth");
  const git = (...args: string[]) =>
    execFileSync("git", args, { env: baseEnv(userDataDir), stdio: "pipe" });
  git("init", "--initial-branch=main", dir);
  git("-C", dir, "config", "user.name", "Test");
  git("-C", dir, "config", "user.email", "test@localhost");
  for (const [name, text] of Object.entries(MOTH_GAME)) {
    // e2e-fixture: input -- Author the real game files this journey checks and merges.
    mkdirSync(dirname(join(dir, name)), { recursive: true });
    // e2e-fixture: input -- The same game files, written into their folders.
    writeFileSync(join(dir, name), text);
  }
  git("-C", dir, "add", "-A");
  git("-C", dir, "commit", "-m", "chore: seed the moth game");
  const db = openDatabase(userDataDir);
  seedProject(db, {
    id: "repo-moth",
    path: dir,
    name: "moth",
    setupKind: "init",
    origin: null,
    runsOn: null,
    delivery: "local-only",
    autonomy: false,
    rigor: "quick",
    addedAt: 1,
  });
  db.close();
  const launched = await launchApp({ withMockProvider: true, scenarios: [gameCheck], userDataDir });
  try {
    const { app, page } = launched;
    await resizeWindow(app, page, { width: 1280, height: 900 });
    const input = promptInput(page);
    await input.fill(`${SPAWN_PROMPT_MARKER} moth ${GAME_CHECK_MARKER}`);
    await input.press("Enter");
    // The good version is also played on screen, once the person said yes.
    const question = page.getByRole("dialog", { name: m.playtestAskTitle({ game: "moth" }) });
    await expect(question).toBeVisible({ timeout: 90_000 });
    await question.getByRole("button", { name: m.playtestAskAct() }).click();
    // That one yes covers the second play too, the one with no keys pressed.
    const card = shownCard(page, GAME_CHECK_TITLE);
    await expect(card).toBeVisible({ timeout: 90_000 });
    await openAdvancedTab(page, "ai");
    const facts = factsStrip(cardBody(page, GAME_CHECK_TITLE));
    await expect(facts["game-check"]).toHaveText("passed");
    await facts.cell("game-check").hover();
    await expect(facts.rest("game-check")).toContainText(MOTH_LAMP_CHECK);
    await expect(facts.rest("game-check")).toContainText(MOTH_SCREEN_CHECK);
    // The first version went back with what the game printed; only the second made the card.
    expect(gameCheckAnswers[1]).toContain("it failed");
    expect(gameCheckAnswers[1]).toContain("fell at 5");
    expect(gameCheckAnswers[3]).toContain("Showed the merge card");
    const evidence = process.env.HEYGM_TASK_EVIDENCE_DIR;
    if (evidence) {
      await stageAtRest(page);
      await page.screenshot({ path: join(evidence, "game-check-card.png") });
    }
    await card.getByRole("button", { name: "Add it to the game" }).click();
    await expect
      .poll(() => git("-C", dir, "show", "main:lift.txt").toString().trim(), { timeout: 30_000 })
      .toBe("2");
  } finally {
    await launched.close();
  }
});
