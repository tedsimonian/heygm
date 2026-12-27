import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { PATH_STEPS } from "../../src/shared/game/path";
import * as m from "../../src/shared/i18n/messages.generated";
import { cardBody } from "./frames";
import { launchApp } from "./launch";
import {
  SMALL_CHANGE_CLOSING,
  SMALL_CHANGE_WORDS,
  smallChange,
  smallChangeTurns,
} from "./scenarios/smallChange";
import { shownCard, stageAtRest } from "./stack";
import { focusOn, pressKey, typeInto } from "./windowKeys";

/**
 * The path from an idea to a released game (docs/game-path.md): someone who
 * has never made a game answers the first five steps by mouse and keyboard,
 * types an engine the app does not list, and finds everything again after a
 * restart, in files inside the game's own project.
 */
const shots = process.env.HEYGM_GAME_PATH_SHOTS;
const picture = async (page: Page, name: string) => {
  if (shots) await page.screenshot({ path: join(shots, `${name}.png`) });
};

const answer = (page: Page, id: string) => page.locator(`[data-game-answer="${id}"]`);
const goOn = (page: Page) => page.locator("[data-game-continue]").click();
const at = (page: Page, place: string) =>
  expect(page.locator(`[data-game-path$="/${place}"]`)).toBeVisible();

test("a first game goes from nothing to a saved plan, and any engine is welcome", async () => {
  test.setTimeout(180_000);
  const launched = await launchApp({ withMockProvider: true });
  let relaunched: Awaited<ReturnType<typeof launchApp>> | undefined;
  let closed = false;
  try {
    const { page } = launched;
    await test.step("start a game from a small idea", async () => {
      await page.locator("[data-open-game-path]").click();
      await picture(page, "1-new-game");
      await page.locator('[data-game-way="help"]').click();
      await page.getByLabel(m.gameNameLabel()).fill("Moth Post");
      await page.keyboard.press("Enter");
      await at(page, "idea/levels");
      await picture(page, "2-levels");
      await page.locator("[data-game-all-new]").click();
      await goOn(page);
    });
    await test.step("see the whole way on the map, and go on from there", async () => {
      await at(page, "idea/purpose");
      await pressKey(page.locator("[data-game-map]"), "Enter");
      await at(page, "map");
      const tiles = page.locator("[data-step-tile]");
      expect(await tiles.evaluateAll((all) => all.map((el) => el.dataset.stepTile))).toEqual([
        ...PATH_STEPS,
      ]);
      await expect(page.locator('[data-step-loop="1"] [data-step-tile]')).toHaveCount(2);
      const live = page.locator('[data-step-tile="live"]');
      await focusOn(live);
      await expect(page.getByText(m.gameLiveWhy())).toBeVisible();
      // A step that comes later says so and does not open.
      await pressKey(live, "Enter");
      await at(page, "map");
      await pressKey(page.locator('[data-step-tile="idea"]'), "Enter");
      await at(page, "idea/purpose");
    });
    await test.step("answer by keyboard, and skip a question", async () => {
      await at(page, "idea/purpose");
      await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
      await page.keyboard.press("Tab");
      await page.keyboard.press("Space");
      await expect(answer(page, "fun")).toBeChecked();
      await page.keyboard.press("Enter");
      await at(page, "idea/hours");
      await page.locator("[data-game-skip]").click();
      await at(page, "idea/platforms");
      for (const id of ["web", "windows", "linux"]) await answer(page, id).check();
      await answer(page, "console").check();
      await expect(page.getByText(m.gameConsoleNote())).toBeVisible();
      await picture(page, "2c-platforms");
      await answer(page, "console").uncheck();
      await goOn(page);
      await at(page, "idea/gameLanguages");
      for (const id of ["ja", "en"]) await answer(page, id).check();
      await page.locator("[data-game-more-languages]").selectOption("it");
      await expect(answer(page, "it")).toBeChecked();
      await picture(page, "2b-languages");
      await goOn(page);
    });
    await test.step("pick an idea and shape it", async () => {
      await at(page, "idea/pitch");
      await picture(page, "4-idea");
      await page.locator('[data-game-idea="action2d"]').click();
      await expect(page.getByRole("textbox")).toHaveValue(m.gameIdea1());
      await goOn(page);
      // The idea already says what kind of game it is.
      await at(page, "idea/genre");
      await expect(answer(page, "action2d")).toBeChecked();
      await picture(page, "5-kind");
      await goOn(page);
      await answer(page, "calm").check();
      await goOn(page);
      await answer(page, "physics").check();
      await goOn(page);
      await page.getByRole("textbox").fill("The letter blows away.\n# Try again");
      await goOn(page);
      await at(page, "idea/pictures");
      await picture(page, "5b-mood");
      await page.locator("[data-game-skip]").click();
      await answer(page, "small").check();
      await goOn(page);
      await expect(page.locator('[data-check="platforms"]')).toHaveAttribute(
        "data-result",
        "passed",
      );
      await picture(page, "3-step-end");
      await expect(page.locator('[data-check="explained"]')).toHaveAttribute(
        "data-result",
        "untested",
      );
      await page.locator("[data-game-go-on]").click();
    });
    const folder = join(launched.userDataDir, "fleet", "moth-post");
    await test.step("see two suggestions, then use another engine", async () => {
      await answer(page, "agent").check();
      await goOn(page);
      await answer(page, "none").check();
      await goOn(page);
      await at(page, "prototype/engine");
      await expect(page.locator("[data-game-suggested]")).toHaveCount(2);
      await picture(page, "8-engine");
      await page.locator('[data-game-engine-way="list"]').click();
      await expect(page.locator("[data-game-engine]")).toHaveCount(16);
      await picture(page, "9-engine-list");
      // Nothing is looked for on the computer before the person says yes.
      await page.locator('[data-game-engine="godot"]').click();
      await at(page, "prototype/engineReady");
      await expect(page.locator('[data-game-engine-here="not-checked"]')).toBeVisible();
      await picture(page, "9b-may-i-look");
      await page.locator("[data-game-look]").click();
      await expect(page.locator("[data-game-engine-here]")).toHaveAttribute(
        "data-game-engine-here",
        /^(found|missing)$/,
      );
      await picture(page, "9c-looked");
      // What the app cannot find it says how to install, on this very screen.
      if ((await page.locator('[data-game-engine-here="missing"]').count()) > 0)
        await expect(page.locator('[data-engine-setup="godot"] li')).toHaveCount(3);
      await page.getByText(m.gameBack(), { exact: true }).click();
      await page.locator('[data-game-engine-way="other"]').click();
      await page.getByLabel(m.gameEngineOtherLabel()).fill("School Engine");
      await page.keyboard.press("Enter");
      await at(page, "prototype/engineReady");
      await expect(page.locator('[data-game-engine-here="unknown"]')).toBeVisible();
      await picture(page, "10-other-engine");
      await goOn(page);
      await at(page, "prototype/roughGame");
      await expect(page.locator('[data-game-ask="roughGame"]')).toBeVisible();
      await picture(page, "11-core");
      expect(readFileSync(join(folder, "game", "engine.md"), "utf8")).toContain("School Engine");
      await answer(page, "yes").check();
      await goOn(page);
      await expect(page.locator('[data-check="roughGame"]')).toHaveAttribute(
        "data-result",
        "passed",
      );
      await page.locator("[data-game-go-on]").click();
    });
    await test.step("choose the look by eye", async () => {
      // The size from the idea is shown again, now that the core is built.
      await at(page, "plan/size");
      await expect(answer(page, "small")).toBeChecked();
      await goOn(page);
      await at(page, "plan/style");
      await picture(page, "6-style");
      await answer(page, "paper").check();
      await goOn(page);
      await picture(page, "7-colors");
      await answer(page, "dusk").check();
      await goOn(page);
      await answer(page, "helpers").check();
      await goOn(page);
      await at(page, "plan/gamePlan");
      await expect(page.locator('[data-game-ask="gamePlan"]')).toBeVisible();
      await picture(page, "12-plan");
      await answer(page, "yes").check();
      await goOn(page);
      await page.locator("[data-game-go-on]").click();
    });
    await test.step("build a part, show it, and go round again", async () => {
      await at(page, "build/gamePart");
      await expect(page.locator('[data-game-round="1"]')).toBeVisible();
      await picture(page, "13-build");
      await answer(page, "yes").check();
      await goOn(page);
      await page.locator("[data-game-go-on]").click();
      await at(page, "demo/demoGame");
      await picture(page, "14-demo");
      await answer(page, "yes").check();
      await goOn(page);
      await picture(page, "15-loop");
      await page.locator("[data-game-next-part]").click();
      await at(page, "build/gamePart");
      await expect(page.locator('[data-game-round="2"]')).toBeVisible();
      await expect(answer(page, "yes")).not.toBeChecked();
      await picture(page, "16-round-2");
      // Going back to Build is one round more, and the way walked stays lit.
      await page.locator("[data-game-map]").click();
      await expect(page.locator('[data-step-loop="2"]')).toBeVisible();
      await expect(page.locator('[data-lit] > [data-step-tile="demo"]')).toBeVisible();
      await expect(page.locator('[data-step-tile="build"]')).toHaveAttribute(
        "aria-current",
        "step",
      );
      await picture(page, "17-map");
      await page.locator("[data-game-map]").click();
      await answer(page, "yes").check();
      await goOn(page);
      await page.locator("[data-game-go-on]").click();
      await page.locator("[data-game-skip]").click();
      await page.locator("[data-game-go-on]").click();
    });
    await test.step("polish the whole game, release it, and reach New Game+", async () => {
      await at(page, "polish/comfort");
      await answer(page, "captions").check();
      await answer(page, "buttons").check();
      await picture(page, "17-comfort");
      await goOn(page);
      await at(page, "polish/wholeGame");
      await expect(page.locator('[data-game-ask="wholeGame"]')).toBeVisible();
      // What to build in is on a page before the GM is asked to polish.
      expect(readFileSync(join(folder, "game", "release.md"), "utf8")).toContain("text on screen");
      await picture(page, "18-whole-game");
      await answer(page, "yes").check();
      await goOn(page);
      await page.locator("[data-game-go-on]").click();
      await at(page, "release/stores");
      await answer(page, "itch").check();
      await picture(page, "19-stores");
      await goOn(page);
      await at(page, "release/safe");
      await answer(page, "crash").check();
      await picture(page, "20-safe");
      await goOn(page);
      await at(page, "release/released");
      await picture(page, "21-released");
      await answer(page, "yes").check();
      await goOn(page);
      await expect(page.locator('[data-check="crash"]')).toHaveAttribute("data-result", "passed");
      await expect(page.locator('[data-check="version"]')).toHaveAttribute(
        "data-result",
        "missing",
      );
      await picture(page, "22-release-end");
      await page.locator("[data-game-go-on]").click();
      await expect(page.getByText(m.gameLiveWhy())).toBeVisible();
      await picture(page, "23-new-game-plus");
      // The map shows the whole way walked, and New Game+ as where the person is, never as done.
      await page.locator("[data-game-map]").click();
      await expect(page.locator("[data-lit] > [data-step-tile]")).toHaveCount(PATH_STEPS.length);
      await expect(page.locator('[data-step-tile="live"]')).toHaveAttribute("aria-current", "step");
      await picture(page, "24-map-new-game-plus");
      await page.locator('[data-step-tile="live"]').click();
      await expect(page.locator('[data-game-ask="listen"]')).toBeVisible();
    });
    await test.step("the plan is in the game's own project and its history", async () => {
      expect(existsSync(folder)).toBe(true);
      const concept = readFileSync(join(folder, "game", "concept.md"), "utf8");
      expect(concept).toContain(m.gameIdea1());
      expect(concept).toContain("The letter blows away. # Try again");
      expect(readFileSync(join(folder, "game", "setup.md"), "utf8")).toContain(
        "**Written in:** ja",
      );
      expect(readFileSync(join(folder, "game", "look.md"), "utf8")).toContain("paper cut-outs");
      const git = (...args: string[]) =>
        execFileSync("git", ["-C", folder, ...args], { encoding: "utf8" }).trim();
      expect(git("status", "--porcelain")).toBe("");
      expect(git("ls-files")).toContain("game/journey.json");
    });
    await test.step("the GM is asked in the message box, and nothing is sent", async () => {
      await page.locator('[data-game-ask="listen"]').click();
      await expect(page.getByRole("textbox").first()).toHaveValue(/Moth Post/);
    });
    await launched.close();
    closed = true;
    relaunched = await launchApp({ withMockProvider: true, userDataDir: launched.userDataDir });
    await test.step("a restart finds the game where it was left", async () => {
      const again = relaunched?.page as Page;
      await again.locator("[data-open-game-path]").click();
      await again.getByRole("button", { name: /Moth Post/ }).click();
      await expect(again.locator('[data-game-ask="listen"]')).toBeVisible();
      await again.keyboard.press("Escape");
      await expect(again.locator("[data-game-path]")).toBeHidden();
    });
  } finally {
    if (!closed) await launched.close();
    await relaunched?.close();
  }
});

test("the first version starts from its button, with nothing to send", async () => {
  test.setTimeout(120_000);
  const launched = await launchApp({ withMockProvider: true });
  try {
    const { page } = launched;
    await page.evaluate(async () => {
      const { repo } = await window.heygm.repos.setup({ kind: "init", name: "moth-post" });
      await window.heygm.game.start(repo.id, { name: "Moth Post", way: "idea" });
      await window.heygm.game.change(repo.id, { step: { id: "idea", to: "skipped" } });
      await window.heygm.game.change(repo.id, {
        set: { work: "agent", language: "none", engine: { kind: "none" } },
      });
    });
    await page.locator("[data-open-game-path]").click();
    await page.getByRole("button", { name: /Moth Post/ }).click();
    await at(page, "prototype/roughGame");
    await picture(page, "20-first-version-button");
    await page.locator('[data-game-ask="roughGame"]').click();
    await expect(
      page.getByText(m.gameFirstVersionTask({ name: "Moth Post" })).first(),
    ).toBeVisible();
    await picture(page, "21-first-version-started");
  } finally {
    await launched.close();
  }
});

test("a small change goes to a plain model, and its card needs no GM turn", async () => {
  test.setTimeout(150_000);
  const launched = await launchApp({ withMockProvider: true, scenarios: [smallChange] });
  try {
    const { page } = launched;
    const dir = await page.evaluate(async () => {
      const { repo } = await window.heygm.repos.setup({ kind: "init", name: "moth-post" });
      await window.heygm.game.start(repo.id, { name: "Moth Post", way: "idea" });
      await window.heygm.game.change(repo.id, { step: { id: "idea", to: "skipped" } });
      await window.heygm.game.change(repo.id, {
        set: { work: "agent", language: "none", engine: { kind: "none" } },
      });
      return repo.path;
    });
    await page.locator("[data-open-game-path]").click();
    await page.getByRole("button", { name: /Moth Post/ }).click();
    await at(page, "prototype/roughGame");
    await expect(page.locator("[data-game-small-change]")).toHaveCount(0);
    await pressKey(answer(page, "change"), "Space");
    const words = page.locator("[data-game-small-change]");
    await expect(words).toBeVisible();
    await picture(page, "22-small-change");
    await words.fill(SMALL_CHANGE_WORDS);
    await pressKey(words, "Enter");
    // Its task opened at once, and its card comes behind it.
    await page.getByRole("button", { name: m.recordShowCard() }).click({ timeout: 60_000 });
    const card = shownCard(page, SMALL_CHANGE_WORDS);
    await expect(card).toBeVisible();
    await expect(
      cardBody(page, SMALL_CHANGE_WORDS).getByText(SMALL_CHANGE_CLOSING).first(),
    ).toBeVisible();
    await stageAtRest(page);
    await picture(page, "23-small-change-card");
    expect(smallChangeTurns.gm).toBe(0);
    await card.getByRole("button", { name: "Merge the branch" }).click();
    await expect
      .poll(() => execFileSync("git", ["-C", dir, "ls-tree", "--name-only", "main"]).toString(), {
        timeout: 30_000,
      })
      .toContain("jump.txt");
  } finally {
    await launched.close();
  }
});

test("a story game opens its own story before the work, and a puzzle is not asked", async () => {
  test.setTimeout(120_000);
  const launched = await launchApp({ withMockProvider: true });
  try {
    const { page } = launched;
    await page.evaluate(async () => {
      for (const [folder, name, genre] of [
        ["signal-box", "Signal Box", "puzzle_strategy2d"],
        ["lost-letters", "Lost Letters", "story"],
      ] as const) {
        const { repo } = await window.heygm.repos.setup({ kind: "init", name: folder });
        await window.heygm.game.start(repo.id, { name, way: "idea" });
        await window.heygm.game.change(repo.id, { set: { genre } });
        for (const id of ["idea", "prototype"] as const)
          await window.heygm.game.change(repo.id, { step: { id, to: "skipped" } });
        await window.heygm.game.change(repo.id, { set: { style: "shapes", size: "tiny" } });
      }
    });
    const openPlan = async (name: RegExp) => {
      await page.getByRole("button", { name }).click();
      for (let n = 0; n < 6; n++) {
        if (await page.locator('[data-game-path$="/plan/gamePlan"]').isVisible()) return;
        const goOnButton = page.locator("[data-game-continue]:enabled");
        if (await goOnButton.count()) await goOnButton.click();
        else await page.locator("[data-game-skip]").click();
      }
      await at(page, "plan/gamePlan");
    };
    await page.locator("[data-open-game-path]").click();
    await openPlan(/Signal Box/);
    await expect(page.locator("[data-game-story]")).toHaveCount(0);
    // The game's name in the step bar goes back to the list of games.
    await page.getByRole("button", { name: "Signal Box", exact: true }).click();
    await openPlan(/Lost Letters/);
    await picture(page, "22-story-first");
    await pressKey(page.locator("[data-game-story]"), "Enter");
    // Two projects have a story here, and this game's own is the one that opens.
    await expect(page.getByLabel(m.storyProject()).locator("option:checked")).toHaveText(
      "lost-letters",
    );
    await picture(page, "23-its-story");
  } finally {
    await launched.close();
  }
});

test("the person sees what was decided about their game, and changes it", async () => {
  test.setTimeout(120_000);
  const launched = await launchApp({ withMockProvider: true });
  try {
    const { page } = launched;
    const toggle = page.locator("[data-game-decisions]");
    await page.locator("[data-open-game-path]").click();
    await page.locator('[data-game-way="idea"]').click();
    await page.getByLabel(m.gameNameLabel()).fill("Moth Post");
    await page.keyboard.press("Enter");
    await at(page, "idea/levels");
    await toggle.click();
    await at(page, "decisions");
    await expect(page.getByText(m.gameDecisionsEmpty())).toBeVisible();
    await picture(page, "40-decisions-empty");
    await toggle.click();
    await at(page, "idea/levels");

    // What helpers wrote while they built.
    const folder = join(launched.userDataDir, "fleet", "moth-post");
    const file = join(folder, ".heygm/notebook/boss-fights.json");
    const fact = (id: string, says: string, from: string, why?: string) => ({
      id,
      says,
      ...(why ? { why } : {}),
      from,
      task: "MOTH-1",
      at: "2026-12-27T08:00:00.000Z",
    });
    const write = (revision: number, ...facts: object[]) => {
      mkdirSync(join(folder, ".heygm/notebook"), { recursive: true });
      // e2e-fixture: mutation -- a helper writes a newer page while the person has the old one open.
      writeFileSync(file, JSON.stringify({ version: 1, revision, files: [], facts }));
    };
    const mine = "The boss has 60 health.";
    const lamp = fact("lamp", "The boss fears the lamp.", "person", "Light is the hero's friend.");
    write(1, lamp, fact("health", "The boss has 100 health.", "helper", "Four hits felt right."));
    await toggle.click();
    const health = page.locator('[data-game-decision="health"]');
    await expect(health).toContainText(m.gameDecisionHelpers());
    await expect(page.locator('[data-game-decision="lamp"]')).toContainText(m.gameDecisionYours());
    await picture(page, "41-decisions");

    await test.step("a helper's newer version is shown before the person's own is kept", async () => {
      await pressKey(health.getByRole("button"), "Enter");
      await expect(page.getByLabel(m.gameDecisionSays())).toBeFocused();
      await page.keyboard.press("ControlOrMeta+A");
      await typeInto(page.getByLabel(m.gameDecisionSays()), mine);
      await picture(page, "42-change-a-decision");
      write(2, lamp, fact("health", "The boss has 80 health.", "helper"));
      await pressKey(page.getByRole("button", { name: m.gameDecisionSave() }), "Enter");
      await expect(page.locator("[data-game-error]")).toHaveText(m.gameDecisionMoved());
      await expect(
        page.getByText(m.gameDecisionNow({ words: "The boss has 80 health." })),
      ).toBeVisible();
      await expect(page.getByLabel(m.gameDecisionSays())).toHaveValue(mine);
      await picture(page, "43-changed-meanwhile");
      await pressKey(page.getByRole("button", { name: m.gameDecisionSave() }), "Enter");
      await expect(health).toContainText(m.gameDecisionYours());
      await expect(health).toContainText(mine);
      await expect(health.getByRole("button")).toBeFocused();
      expect(JSON.parse(readFileSync(file, "utf8")).revision).toBe(3);
    });
    await test.step("Escape leaves a decision as it was, and Remove takes it away", async () => {
      await pressKey(health.getByRole("button"), "Enter");
      await typeInto(page.getByLabel(m.gameDecisionSays()), "Never mind. ");
      await page.keyboard.press("Escape");
      await expect(health).toContainText(mine);
      await pressKey(health.getByRole("button"), "Enter");
      await page.locator("[data-game-decision-remove]").click();
      await expect(health).toHaveCount(0);
      await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
      expect(readFileSync(file, "utf8")).not.toContain(mine);
    });
  } finally {
    await launched.close();
  }
});

test("the next game knows what the person picked before, and asks before it remembers", async () => {
  test.setTimeout(120_000);
  const launched = await launchApp({ withMockProvider: true });
  try {
    const { page } = launched;
    const past = (state: string) => page.locator(`[data-game-past="${state}"]`);
    const newGame = async (name: string) => {
      await page.locator('[data-game-way="idea"]').click();
      await page.getByLabel(m.gameNameLabel()).fill(name);
      await page.keyboard.press("Enter");
      await at(page, "idea/levels");
    };
    const toGames = (name: string) => page.getByRole("button", { name, exact: true }).click();
    await test.step("a first game says nothing about the past", async () => {
      await page.locator("[data-open-game-path]").click();
      await expect(page.locator("[data-game-memory]")).toHaveCount(0);
      await newGame("Moth Post");
      await expect(page.locator("[data-game-past]")).toHaveCount(0);
      await page.locator("[data-game-all-new]").click();
      await goOn(page);
      await at(page, "idea/purpose");
      await answer(page, "fun").check();
      await goOn(page);
      await at(page, "idea/hours");
      await toGames("Moth Post");
    });
    await test.step("the second game offers the same answer, then to remember it", async () => {
      await newGame("Frog Road");
      await picture(page, "30-past-levels");
      await expect(page.locator("[data-game-continue]")).toBeDisabled();
      await pressKey(past("offer").getByRole("button"), "Enter");
      await expect(page.locator('[data-game-level="art:never"]')).toBeChecked();
      await picture(page, "31-past-twice");
      await past("twice").getByRole("button").click();
      await expect(past("remembered")).toBeVisible();
      await goOn(page);
      await at(page, "idea/purpose");
      await expect(answer(page, "fun")).not.toBeChecked();
      // Another answer is as welcome, and nothing is asked about it.
      await answer(page, "sell").check();
      await expect(past("offer")).toBeVisible();
      await goOn(page);
      await at(page, "idea/hours");
      await toGames("Frog Road");
    });
    await test.step("the third game opens with what is remembered, not saved yet", async () => {
      await expect(page.locator('[data-game-remembered="levels"]')).toBeVisible();
      await picture(page, "32-memory");
      await newGame("Owl Bakery");
      await expect(page.locator('[data-game-level="code:never"]')).toBeChecked();
      await picture(page, "33-past-remembered");
      const folder = join(launched.userDataDir, "fleet", "owl-bakery");
      const saved = () => readFileSync(join(folder, "game", "journey.json"), "utf8");
      expect(JSON.parse(saved()).answers.levels).toBeUndefined();
      await goOn(page);
      await at(page, "idea/purpose");
      expect(JSON.parse(saved()).answers.levels.code).toBe("never");
      // The newest game's answer is the one offered.
      await expect(past("offer")).toContainText("Frog Road");
      await toGames("Owl Bakery");
    });
    await test.step("the person forgets one, and turns it all off", async () => {
      await page.locator('[data-game-remembered="levels"]').getByRole("button").click();
      await expect(page.locator("[data-game-remembered]")).toHaveCount(0);
      await pressKey(page.getByRole("switch", { name: m.gameMemorySuggest() }), "Space");
      await expect(page.getByRole("switch", { name: m.gameMemorySuggest() })).not.toBeChecked();
      await newGame("Crab Bank");
      await expect(page.locator("[data-game-past]")).toHaveCount(0);
      await expect(page.locator('[data-game-level="code:never"]')).not.toBeChecked();
    });
  } finally {
    await launched.close();
  }
});
