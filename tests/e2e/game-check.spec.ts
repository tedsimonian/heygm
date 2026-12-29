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
import {
  ENGINE_GAME,
  ENGINE_GAME_MARKER,
  ENGINE_GAME_TITLE,
  GAME_OPENS_MARKER,
  GAME_OPENS_TITLE,
  gameOpens,
  gameOpensAnswers,
  WEB_GAME,
} from "./scenarios/gameOpens";
import { factsStrip, shownCard, stageAtRest } from "./stack";

/** Local projects with these files committed, each known to the app under its folder's name. */
function seedGames<Name extends string>(games: Record<Name, Readonly<Record<string, string>>>) {
  const userDataDir = scratchDir("heygm-game-check-");
  const git = (...args: string[]) =>
    execFileSync("git", args, { env: baseEnv(userDataDir), stdio: "pipe" });
  const dirs = {} as Record<Name, string>;
  const db = openDatabase(userDataDir);
  for (const name of Object.keys(games) as Name[]) {
    const dir = join(userDataDir, name);
    dirs[name] = dir;
    git("init", "--initial-branch=main", dir);
    git("-C", dir, "config", "user.name", "Test");
    git("-C", dir, "config", "user.email", "test@localhost");
    for (const [file, text] of Object.entries(games[name])) {
      // e2e-fixture: input -- Author the real game files these journeys check and merge.
      mkdirSync(dirname(join(dir, file)), { recursive: true });
      // e2e-fixture: input -- The same game files, written into their folders.
      writeFileSync(join(dir, file), text);
    }
    git("-C", dir, "add", "-A");
    git("-C", dir, "commit", "-m", "chore: seed the game");
    seedProject(db, {
      id: `repo-${name}`,
      path: dir,
      name,
      setupKind: "init",
      origin: null,
      runsOn: null,
      delivery: "local-only",
      autonomy: false,
      rigor: "quick",
      addedAt: 1,
    });
  }
  db.close();
  return { userDataDir, git, dirs };
}

/** A project is a game once its path is there (docs/game-map.md, "A game with no map"). */
const PATH = { "game/vision.md": "The lamp is the only light.\n" };

/**
 * A person asks for one small change to a game with a map. HeyGM plays the
 * version itself, sends a failed one back to the crewmate and shows the card
 * only for the version that passed (docs/game-map.md). Its data is a
 * disposable local project; it shares no sign-in or folder with another journey.
 */
test("a game's merge card waits for HeyGM's own check to pass", async () => {
  test.setTimeout(3 * 60_000);
  const { userDataDir, git, dirs } = seedGames({ moth: MOTH_GAME });
  const dir = dirs.moth;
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

/**
 * Two games with no map (docs/game-map.md, "A game with no map"). HeyGM opens
 * the web game itself, asks nobody, sends the version that logs an error back
 * and says on the card what it saw; it says of the engine's game that it was
 * not checked. The data is disposable and shared with no other journey.
 */
test("a game with no map is opened by HeyGM itself before its card", async () => {
  test.setTimeout(5 * 60_000);
  const { userDataDir, git, dirs } = seedGames({
    lamp: { ...WEB_GAME, ...PATH },
    engine: { ...ENGINE_GAME, ...PATH },
  });
  const launched = await launchApp({ withMockProvider: true, scenarios: [gameOpens], userDataDir });
  try {
    const { app, page } = launched;
    await resizeWindow(app, page, { width: 1280, height: 900 });
    const evidence = process.env.HEYGM_TASK_EVIDENCE_DIR;
    const ask = async (project: string, marker: string, title: string) => {
      const input = promptInput(page);
      await input.fill(marker);
      await input.press("Enter");
      const card = shownCard(page, title);
      await expect(card).toBeVisible({ timeout: 120_000 });
      await expect(
        page.getByRole("dialog", { name: m.playtestAskTitle({ game: project }) }),
      ).toHaveCount(0);
      await openAdvancedTab(page, "ai");
      const facts = factsStrip(cardBody(page, title));
      await facts.cell("game-check").hover();
      return { card, facts };
    };

    const web = await ask("lamp", GAME_OPENS_MARKER, GAME_OPENS_TITLE);
    await expect(web.facts["game-check"]).toHaveText(m.settleGameCheckRuns());
    await expect(web.facts.rest("game-check")).toContainText(m.settleGameCheckBasic());
    // The broken version went back with the error, and with the one word about a map.
    expect(gameOpensAnswers.web[1]).toContain("lampPost is not defined");
    expect(gameOpensAnswers.web[1]).toContain("game-map skill");
    expect(gameOpensAnswers.web[3]).toContain("Showed the merge card");
    if (evidence) {
      await stageAtRest(page);
      await page.screenshot({ path: join(evidence, "game-opens-card.png") });
    }
    await web.card.getByRole("button", { name: "Add it to the game" }).click();
    await expect
      .poll(() => git("-C", dirs.lamp, "show", "main:lamp.js").toString(), { timeout: 30_000 })
      .toContain("lamp = true");

    const engine = await ask("engine", ENGINE_GAME_MARKER, ENGINE_GAME_TITLE);
    await expect(engine.facts["game-check"]).toHaveText(m.settleGameCheckNotChecked());
    await expect(engine.facts.rest("game-check")).toContainText(m.settleGameCheckNoPage());
    expect(gameOpensAnswers.engine[1]).toContain("game-map skill");
    expect(gameOpensAnswers.engine[2]).toContain("Showed the merge card");
    // A game HeyGM could not open holds nothing.
    await engine.card.getByRole("button", { name: "Add it to the game" }).click();
    await expect
      .poll(() => git("-C", dirs.engine, "show", "main:lamp.gd").toString(), { timeout: 30_000 })
      .toContain("true");
  } finally {
    await launched.close();
  }
});
