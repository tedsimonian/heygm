import { execFileSync } from "node:child_process";
import { existsSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { openDatabase } from "../../src/core/storage/db";
import * as m from "../../src/shared/i18n/messages.generated";
import { scratchDir } from "../helpers/scratchDirs";
import { baseEnv } from "../helpers/standInGh";
import { launchApp } from "./launch";
import { resizeWindow } from "./layout";
import { seedProject } from "./projectSeed";
import { promptInput } from "./prompt";
import {
  GAME_NOTEBOOK_MARKER,
  GAME_NOTEBOOK_PROJECT,
  GAME_NOTEBOOK_TITLE,
  GAME_NOTEBOOK_WORDS,
  gameNotebook,
  gameNotebookAnswers,
} from "./scenarios/gameNotebook";
import { expectNoCard, shownCard } from "./stack";

/**
 * A helper settles something about a game and writes it in the game's
 * notebook. The person's page shows it only once the work is in the game: a
 * job the person discards leaves nothing behind (docs/game-notebook.md,
 * "Until the work is in the game"). The model is scripted; the tool, the
 * notebook, the card's press and Git are real.
 */
async function jobWithItsCard(page: Page, dir: string) {
  await page.evaluate(
    (id) => window.heygm.game.start(id, { name: "Moth", way: "idea" }),
    GAME_NOTEBOOK_PROJECT,
  );
  const input = promptInput(page);
  await input.fill(GAME_NOTEBOOK_MARKER);
  await input.press("Enter");
  const card = shownCard(page, GAME_NOTEBOOK_TITLE);
  await expect(card).toBeVisible({ timeout: 90_000 });
  // The helper wrote its line, and the game's own folder holds nothing of it yet.
  expect(gameNotebookAnswers[1]).toContain("Kept with your work");
  expect(existsSync(join(dir, ".heygm", "notebook", "combat.json"))).toBe(false);
  const git = (...args: string[]) =>
    execFileSync("git", ["-C", dir, ...args], { stdio: "pipe" }).toString();
  return {
    card,
    commits: () => git("log", "--format=%s", "main"),
    setAside: () => git("for-each-ref", "refs/heygm/kept/"),
    saved: () => existsSync(join(dir, ".heygm", "notebook", "combat.json")),
  };
}

/** Everything decided about the game, as the person opens it. */
async function decisions(page: Page) {
  await page.locator("[data-open-game-path]").click();
  await page.getByRole("button", { name: m.gameDecisionsShow() }).click();
  await expect(page.getByRole("heading", { name: m.gameDecisionsTitle() })).toBeVisible();
  const shots = process.env.HEYGM_TASK_EVIDENCE_DIR;
  if (shots) await page.screenshot({ path: join(shots, `${test.info().title.slice(0, 20)}.png`) });
}

/** The window over one game kept only on this computer, as HeyGM makes one. */
async function launchGame() {
  const userDataDir = scratchDir("heygm-game-notebook-");
  const dir = join(userDataDir, "moth");
  const git = (...args: string[]) =>
    execFileSync("git", args, { env: baseEnv(userDataDir), stdio: "pipe" });
  git("init", "--initial-branch=main", dir);
  git("-C", dir, "config", "user.name", "Test");
  git("-C", dir, "config", "user.email", "test@localhost");
  // e2e-fixture: input -- The game file the crewmate changes.
  writeFileSync(join(dir, "sword.txt"), "10\n");
  git("-C", dir, "add", "-A");
  git("-C", dir, "commit", "-m", "chore: seed the moth game");
  const db = openDatabase(userDataDir);
  seedProject(db, {
    id: GAME_NOTEBOOK_PROJECT,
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
  const launched = await launchApp({
    withMockProvider: true,
    scenarios: [gameNotebook],
    userDataDir,
  });
  return { launched, dir };
}

test("a discarded job leaves nothing in the game's notebook", async () => {
  test.setTimeout(3 * 60_000);
  const { launched, dir } = await launchGame();
  try {
    const { app, page } = launched;
    await resizeWindow(app, page, { width: 1280, height: 900 });
    const job = await jobWithItsCard(page, dir);
    await job.card.getByRole("button", { name: "Discard", exact: true }).click();
    // The card says the task ends without its work, and asks once more.
    await job.card.getByRole("button", { name: "Discard", exact: true }).click();
    await expectNoCard(page, GAME_NOTEBOOK_TITLE);
    // The job is closed once its work is set aside, outside the game.
    await expect.poll(job.setAside, { timeout: 30_000 }).toContain("refs/heygm/kept/");
    await decisions(page);
    await expect(page.getByText(m.gameDecisionsEmpty())).toBeVisible();
    expect(job.saved()).toBe(false);
    expect(job.commits()).not.toContain("notebook");
  } finally {
    await launched.close();
  }
});

test("a job added to the game brings its line into the notebook", async () => {
  test.setTimeout(3 * 60_000);
  const { launched, dir } = await launchGame();
  try {
    const { app, page } = launched;
    await resizeWindow(app, page, { width: 1280, height: 900 });
    const job = await jobWithItsCard(page, dir);
    await job.card.getByRole("button", { name: "Add it to the game" }).click();
    await expect.poll(job.saved, { timeout: 30_000 }).toBe(true);
    expect(job.commits()).toContain(GAME_NOTEBOOK_TITLE);
    await decisions(page);
    await expect(page.locator('[data-game-area="combat"]')).toContainText(GAME_NOTEBOOK_WORDS);
  } finally {
    await launched.close();
  }
});
