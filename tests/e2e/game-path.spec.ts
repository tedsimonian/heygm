import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { type ElectronApplication, expect, type Locator, type Page, test } from "@playwright/test";
import { CLAUDE_MODELS } from "../../src/core/claude/claudeModels";
import { openDatabase } from "../../src/core/storage/db";
import { UsageStore } from "../../src/core/storage/usageStore";
import { seedTask } from "../../src/core/tasks/seedTask";
import { TaskService } from "../../src/core/tasks/taskService";
import { STORES } from "../../src/shared/game/answers";
import { PATH_STEPS, type PathChange } from "../../src/shared/game/path";
import { GUIDED_STORES, STORE_GUIDES } from "../../src/shared/game/storeGuides";
import { STORE_UPDATES } from "../../src/shared/game/storeUpdates";
import * as m from "../../src/shared/i18n/messages.generated";
import { SMALLEST_WINDOW } from "../../src/shared/smallestWindow";
import { brokenOn } from "./axe";
import { voiceSettled } from "./dictation";
import { cardBody } from "./frames";
import { launchApp } from "./launch";
import { resizeWindow } from "./layout";
import { PASTE_PICTURE_PNG_BASE64, pastePictures } from "./prompt";
import { FRESH, freshAsked, freshChoices, LATER } from "./scenarios/freshChoices";
import { gameName, MADE_NAME, nameAsked } from "./scenarios/gameName";
import {
  SMALL_CHANGE_CLOSING,
  SMALL_CHANGE_WORDS,
  smallChange,
  smallChangeTurns,
  TRICK_NOTE,
} from "./scenarios/smallChange";
import { provideSpeech, waitForSpeechCapture } from "./speech";
import { shownCard, stageAtRest } from "./stack";
import { pressKey, typeInto } from "./windowKeys";

/**
 * The path from an idea to a released game (docs/game-path.md): someone who
 * has never made a game starts from one box, plays what was built, walks all
 * eight steps with a second round, and finds everything again after a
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
const stepIs = (page: Page, step: string, state: string) =>
  expect(page.locator(`[data-game-step="${step}"]`)).toHaveAttribute("data-state", state);

/** The step's choice and its yellow button are in sight without a scroll, in the smallest window too. */
async function choiceInSight(app: ElectronApplication, page: Page): Promise<void> {
  const before = await resizeWindow(app, page, SMALLEST_WINDOW);
  const box = page.locator("[data-game-now]").first();
  // The press before this may have scrolled the page to reach its answer; the step opens at its top.
  await box.evaluate((step) => {
    for (let around = step.parentElement; around; around = around.parentElement)
      around.scrollTop = 0;
  });
  await expect(box.getByRole("heading").first()).toBeInViewport({ ratio: 1 });
  await expect(box.locator('[data-button="primary"]')).toBeInViewport({ ratio: 1 });
  await resizeWindow(app, page, before);
}

/** The start screen, from the button over the message box. */
async function openStart(page: Page): Promise<Locator> {
  await page.locator("[data-game-go-on]").getByRole("button", { name: m.gameStartOne() }).click();
  await expect(page.locator('[data-game-start-screen="home"]')).toBeVisible();
  return page.locator('[data-game-text="pitch"]');
}

/** A game whose idea is told, with nothing built, opened at its step. */
async function givenGame(page: Page, name: string, change: PathChange = {}): Promise<string> {
  const path = await page.evaluate(
    async ([name, change]) => {
      const { repo } = await window.heygm.repos.setup({
        kind: "init",
        name: name.toLowerCase().replace(/ /g, "-"),
      });
      await window.heygm.game.start(repo.id, { name, way: "idea" });
      await window.heygm.game.change(repo.id, { step: { id: "idea", to: "passed" }, ...change });
      return repo.path;
    },
    [name, change] as const,
  );
  await page.locator("[data-open-game-path]").click();
  return path;
}

/** Keeps what the app would open outside itself, so no browser starts. */
async function keepOpened(app: ElectronApplication): Promise<() => Promise<string[]>> {
  await app.evaluate(({ shell }) => {
    const at = globalThis as unknown as { opened: string[] };
    at.opened = [];
    shell.openExternal = async (url) => void at.opened.push(url);
  });
  return () => app.evaluate(() => (globalThis as unknown as { opened: string[] }).opened);
}

/** The names the person types over the first ones. */
const POST_OFFICE = "Moth Post Office";
const DEEP_BELL = "Bell of the Deep";
const WEAK_TABLET = "The tablet my brother has";
const PROMISE = "The moth is always kind.";
const MOTH_IDEA = "Moth Post. A moth carries letters, but every light pulls it off course.";

test("a first game goes from one box to a release, with a second round", async () => {
  test.setTimeout(180_000);
  const launched = await launchApp({ withMockProvider: true });
  let relaunched: Awaited<ReturnType<typeof launchApp>> | undefined;
  let closed = false;
  try {
    const { page, app } = launched;
    const opened = await keepOpened(app);
    const folder = join(launched.userDataDir, "fleet", "moth-post");
    const pages = (file: string) => readFileSync(join(folder, "game", file), "utf8");
    await test.step("press every way on the start screen, then start from an idea", async () => {
      const pitch = await openStart(page);
      await picture(page, "01-start");
      await page.locator('[data-game-way="idea"]').click();
      await expect(page.locator("[data-game-say]")).toHaveText(m.gameStartEmpty());
      await expect(pitch).toBeFocused();
      // Someone with no idea presses three times, and types nothing.
      await page.locator("[data-game-ideas]").click();
      await expect(page.locator("[data-game-idea]")).toHaveCount(3);
      await picture(page, "02-ideas");
      const first = await page.locator("[data-game-idea]").first().innerText();
      await page.locator("[data-game-ideas-more]").click();
      await expect(page.locator("[data-game-idea]").first()).not.toHaveText(first);
      await page.locator("[data-game-idea]").first().click();
      await expect(page.locator("[data-game-say]")).toHaveText(m.gameIdeaChange());
      await expect(pitch).not.toHaveValue("");
      await picture(page, "03-idea-in-the-box");
      await page.locator('[data-game-way="existing"]').click();
      await expect(page.locator("[data-game-pick-folder]")).toBeVisible();
      await page.keyboard.press("Escape");
      // Sending the words asks first: a message never starts a game by itself.
      await pitch.fill(MOTH_IDEA);
      await pitch.press("Enter");
      await expect(page.locator('[data-game-sure="yes"]')).toBeFocused();
      // The model gave no name, so the idea's own first words are the suggestion.
      await expect(page.locator('[data-game-text="name"]')).toHaveValue("Moth Post");
      await picture(page, "04-sure");
      await page.locator('[data-game-sure="yes"]').click();
      await expect(
        page.getByText(m.gameFirstVersionTask({ name: "Moth Post" })).first(),
      ).toBeVisible({ timeout: 30_000 });
      await picture(page, "05-first-room-started");
    });
    await test.step("see all eight steps, and why a later one waits", async () => {
      // The path shows the work at once, with no task in front of it.
      await at(page, "prototype");
      const steps = page.locator("[data-game-step]");
      expect(await steps.evaluateAll((all) => all.map((el) => el.dataset.gameStep))).toEqual([
        ...PATH_STEPS,
      ]);
      await stepIs(page, "idea", "passed");
      await stepIs(page, "prototype", "here");
      await expect(page.locator('[data-game-work="working"]')).toContainText(m.gameFirstWait());
      await expect(page.locator('[data-game-said="pitch"]')).toContainText(MOTH_IDEA);
      await picture(page, "06-prototype-working");
      await expect(page.locator("[data-game-which]")).toContainText("Moth Post");
      await expect(page.locator("[data-game-mine]")).toHaveCount(0);
      await page.locator("[data-game-name-change]").click();
      const box = page.locator('[data-game-text="name"]');
      await expect(box).toBeFocused();
      await expect(box).toHaveValue("Moth Post");
      await expect(page.locator("[data-game-name-change]")).toHaveCount(0);
      // Escape leaves the name as it was, and the Roadmap stays open.
      await box.fill("Not this");
      await box.press("Escape");
      await expect(page.locator("[data-game-name-change]")).toBeFocused();
      await expect(page.locator("[data-game-which] b")).toHaveText("Moth Post");
      await page.locator('[data-game-step="live"]').click();
      await expect(page.getByText(m.gameLiveWhy())).toBeVisible();
      await expect(page.locator('[data-game-stands="not-started"]')).toBeVisible();
      await page.locator('[data-game-step="prototype"]').click();
      // Nobody is asked whether it is fun before there is something to play.
      await expect(page.locator("[data-game-fun-go]")).toHaveCount(0);
      await expect(page.locator("[data-game-play]")).toHaveCount(0);
    });
    await test.step("play it, then say it is fun", async () => {
      // e2e-fixture: input -- the first room a helper built and the person accepted.
      writeFileSync(join(folder, "game", "index.html"), "<title>Moth Post</title>");
      await page.locator("[data-game-name-change]").click();
      await page.locator('[data-game-text="name"]').fill(POST_OFFICE);
      await picture(page, "06-rename");
      await page.locator("[data-game-rename]").click();
      await expect(page.locator("[data-game-which] b")).toHaveText(POST_OFFICE);
      // Its helper is still at work here, so what opens is the game as it was.
      await expect(page.locator('[data-game-row="play"]')).toContainText(m.gamePlayBefore());
      await page.locator("[data-game-play]").click();
      await expect.poll(opened).toEqual([pathToFileURL(join(folder, "game", "index.html")).href]);
      await expect(page.locator('[data-game-row="play"]')).toContainText(m.gamePlayedHere());
      await expect(page.locator("[data-game-fun-go]")).toBeDisabled();
      await picture(page, "07-was-it-fun");
      await choiceInSight(launched.app, page);
      await answer(page, "no").check();
      await expect(page.locator('[data-game-text="not-fun"]')).toBeVisible();
      await picture(page, "08-not-fun");
      await answer(page, "change").check();
      await expect(page.locator('[data-game-text="small-change"]')).toBeVisible();
      await picture(page, "09-almost");
      await answer(page, "yes").check();
      await page.locator("[data-game-fun-go]").click();
      await at(page, "plan");
      await stepIs(page, "prototype", "passed");
    });
    await test.step("plan, build a part, show it, and go round again", async () => {
      await picture(page, "10-plan");
      await choiceInSight(launched.app, page);
      await page.locator('[data-game-settle="gamePlan"]').click();
      await at(page, "build");
      await expect(page.locator('[data-game-round="1"]')).toBeVisible();
      await picture(page, "11-build");
      await page.locator("[data-game-played-elsewhere]").click();
      await expect(page.locator('[data-game-row="play"]')).toContainText(m.gamePlayedElsewhere());
      await picture(page, "12-build-played");
      await choiceInSight(launched.app, page);
      await page.locator('[data-game-settle="gamePart"]').click();
      await at(page, "demo");
      // The person's word is kept as their word, never as something the app saw.
      await stepIs(page, "build", "said");
      await expect(page.locator("[data-game-save-demo]")).toBeDisabled();
      await page.locator('[data-game-text="demo"]').fill("Two got stuck at the lamp.");
      await picture(page, "13-demo");
      await page.locator("[data-game-save-demo]").click();
      await expect(answer(page, "part")).toBeChecked();
      await picture(page, "14-after-a-demo");
      await choiceInSight(launched.app, page);
      await page.locator('[data-game-next-part="part"]').click();
      await at(page, "build");
      await expect(page.locator('[data-game-round="2"]')).toBeVisible();
      await expect(page.locator('[data-game-settle="gamePart"]')).toHaveCount(0);
      expect(pages("concept.md")).toContain("Two got stuck at the lamp.");
      await page.locator("[data-game-play]").click();
      await page.locator('[data-game-settle="gamePart"]').click();
      await stepIs(page, "build", "passed");
      await page.locator('[data-game-text="demo"]').fill("Everybody finished it.");
      await page.locator("[data-game-save-demo]").click();
      await answer(page, "whole").check();
      await page.locator('[data-game-next-part="whole"]').click();
    });
    await test.step("polish, release, and reach New Game+", async () => {
      await at(page, "polish");
      await page.getByRole("switch", { name: m.gameComfortCaptions() }).click();
      await expect(page.getByRole("switch", { name: m.gameComfortCaptions() })).toBeChecked();
      await page.locator("[data-own-describe]").click();
      await page.locator('[data-game-text="own"]').fill("A mode for one hand");
      await page.locator("[data-own-save]").click();
      await expect(page.locator("[data-own-save]")).toHaveCount(0);
      expect(pages("release.md")).toContain("text on screen");
      expect(pages("release.md")).toContain("in their words: A mode for one hand");
      await picture(page, "15-polish");
      await choiceInSight(launched.app, page);
      await page.locator("[data-game-play]").click();
      await page.locator('[data-game-settle="wholeGame"]').click();
      await at(page, "release");
      await choiceInSight(launched.app, page);
      await answer(page, "itch").click();
      await expect(answer(page, "itch")).toBeChecked();
      for (const words of [
        m.gameSafeCrash(),
        m.gameSafeFeedback(),
        m.gameSafeVersion(),
        m.gameSafeRights(),
      ]) {
        const one = page.getByRole("switch", { name: words });
        await one.click();
        await expect(one).toBeChecked();
      }
      await picture(page, "16-release");
      await page.locator('[data-game-settle="released"]').click();
      await at(page, "live");
      await stepIs(page, "live", "here");
      await expect(page.locator('[data-game-ask="listen"]')).toBeVisible();
      await picture(page, "17-new-game-plus");
      await choiceInSight(launched.app, page);
    });
    await test.step("the plan is in the game's own project and its history", async () => {
      expect(existsSync(folder)).toBe(true);
      expect(pages("concept.md")).toContain("every light pulls it off course");
      const git = (...args: string[]) =>
        execFileSync("git", ["-C", folder, ...args], { encoding: "utf8" }).trim();
      expect(git("status", "--porcelain")).toBe("");
      expect(git("ls-files")).toContain("game/journey.json");
    });
    await launched.close();
    closed = true;
    relaunched = await launchApp({ withMockProvider: true, userDataDir: launched.userDataDir });
    await test.step("a restart offers to go on with the game by its name", async () => {
      const again = relaunched?.page as Page;
      const row = again.locator("[data-game-go-on]");
      await expect(row.getByText("Moth Post Office", { exact: true })).toBeVisible();
      await expect(row.locator("[data-game-play]")).toBeVisible();
      await picture(again, "18-home-go-on");
      const resume = row.getByRole("button", { name: m.gameGoNext({ step: "New Game+" }) });
      // The pen beside the name takes nothing from what the button says.
      await expect(resume.locator("[title]")).toHaveCount(0);
      await resume.click();
      await expect(again.locator('[data-game-ask="listen"]')).toBeVisible();
      await again.keyboard.press("Escape");
      await expect(again.locator("[data-game-path]")).toBeHidden();
    });
  } finally {
    if (!closed) await launched.close();
    await relaunched?.close();
  }
});

test("a game that is out shows how an update reaches each of its stores, and the way back", async () => {
  const { app, page, close } = await launchApp({ withMockProvider: true });
  const opened = await keepOpened(app);
  try {
    await givenGame(page, "Moth Post", {
      step: { id: "release", to: "passed" },
      set: { stores: [] },
    });
    await at(page, "live");
    const part = page.locator("[data-game-updates]");
    await expect(part).toHaveCount(0);
    // Nobody picked a store yet: the person goes back to Release, picks them all and returns.
    await page.locator('[data-game-step="release"]').click();
    await page.locator("[data-game-open-step]").click();
    for (const store of STORES) {
      await answer(page, store).click();
      await expect(answer(page, store)).toBeChecked();
    }
    await page.locator('[data-game-step="live"]').click();
    await page.locator("[data-game-open-step]").click();
    await at(page, "live");
    await expect(part.locator("[data-game-update]")).toHaveCount(GUIDED_STORES.length);
    await expect(part.getByText(m.gameUpdateConsole())).toBeVisible();
    await choiceInSight(app, page);
    await part.scrollIntoViewIfNeeded();
    await picture(page, "36-updates-closed");
    for (const store of GUIDED_STORES) {
      const guide = page.locator(`[data-game-update="${store}"]`);
      await guide.locator("summary").click();
      const steps = STORE_UPDATES[store];
      const rows = guide.locator("[data-game-update-step]");
      await expect(rows).toHaveCount(steps.length);
      // Each step says what this store asks, and the way back speaks of the saves.
      for (const row of await rows.all())
        await expect(row.locator("small").first()).not.toBeEmpty();
      // Google Play leaves everybody on the version they have, so no older one opens newer saves.
      await expect(guide.getByText(m.gameUpdateBackSaves())).toHaveCount(
        store === "googlePlay" ? 0 : 1,
      );
      await guide.scrollIntoViewIfNeeded();
      await picture(page, `37-update-${store}`);
      const links = steps.flatMap((step) => step.page ?? []);
      const buttons = guide.locator("[data-game-store-page]");
      await expect(buttons).toHaveCount(links.length);
      const before = (await opened()).length;
      for (const button of await buttons.all()) await button.click();
      await expect.poll(async () => (await opened()).slice(before)).toEqual(links);
      await guide.locator("summary").click();
      await expect(guide.locator("ol")).toBeHidden();
    }
    // By keys alone, in the smallest window, in both themes.
    await resizeWindow(app, page, SMALLEST_WINDOW);
    const play = page.locator('[data-game-update="googlePlay"]');
    await pressKey(play.locator("summary"), "Enter");
    await expect(play.locator("ol")).toBeVisible();
    await pressKey(play.locator("[data-game-store-page]").last(), "Enter");
    await expect
      .poll(async () => (await opened()).at(-1))
      .toBe(STORE_UPDATES.googlePlay.at(-1)?.page);
    for (const theme of ["light", "dark"]) {
      await page.evaluate((theme) => {
        document.body.dataset.theme = theme;
        for (const one of document.getAnimations()) if (one instanceof CSSTransition) one.finish();
      }, theme);
      await play.scrollIntoViewIfNeeded();
      await picture(page, `38-update-small-${theme}`);
      expect(await brokenOn(page, `${theme} store updates`)).toEqual([]);
    }
  } finally {
    await close();
  }
});

test("each store has its own steps, and the ones that were done stay done", async () => {
  const { app, page, close } = await launchApp({ withMockProvider: true });
  const opened = await keepOpened(app);
  try {
    const folder = await givenGame(page, "Moth Post", {
      step: { id: "polish", to: "passed" },
      set: { stores: [] },
    });
    const release = () => readFileSync(join(folder, "game", "release.md"), "utf8");
    await at(page, "release");
    await expect(page.locator("[data-game-guides]")).toHaveCount(0);
    for (const store of STORES) {
      await answer(page, store).click();
      await expect(answer(page, store)).toBeChecked();
    }
    await picture(page, "30-guides-closed");
    await choiceInSight(app, page);
    // A console maker shows its steps only to people it has accepted.
    await expect(page.locator("[data-game-guide]")).toHaveCount(GUIDED_STORES.length);
    await expect(page.getByText(m.gameGuideConsole())).toBeVisible();
    for (const store of GUIDED_STORES) {
      const guide = page.locator(`[data-game-guide="${store}"]`);
      await guide.locator("summary").click();
      await expect(guide.locator("[data-game-store-step]")).toHaveCount(
        STORE_GUIDES[store].steps.length,
      );
      await guide.scrollIntoViewIfNeeded();
      await picture(page, `31-guide-${store}`);
      const { cut, steps } = STORE_GUIDES[store];
      const links = [cut, ...steps.map((step) => step.page)].filter((link) => link !== undefined);
      const buttons = guide.locator("[data-game-store-page]");
      await expect(buttons).toHaveCount(links.length);
      const before = (await opened()).length;
      for (const button of await buttons.all()) await button.click();
      await expect.poll(async () => (await opened()).slice(before)).toEqual(links);
      await guide.locator("summary").click();
      await expect(guide.locator("ol")).toBeHidden();
    }
    // By keys alone: open the store, tick a step, take the tick away, and tick it again.
    const steam = page.locator('[data-game-guide="steam"]');
    await pressKey(steam.locator("summary"), "Enter");
    const first = steam.getByRole("checkbox", { name: m.gameStoreStepAccount() });
    for (const on of [true, false, true]) {
      await pressKey(first, "Space");
      await expect(first).toBeChecked({ checked: on });
      await expect(first).toBeFocused();
      await expect(first).not.toHaveAttribute("aria-disabled");
    }
    await steam.getByRole("checkbox", { name: m.gameStoreStepUpload() }).click();
    await expect(steam.locator("summary")).toContainText(
      m.gameGuideDone({ done: "2", total: "10" }),
    );
    await picture(page, "32-guide-ticked");
    await expect.poll(release).toContain("Steam 2 of 10");
    // A store put aside and picked again keeps what was done there.
    await answer(page, "steam").click();
    await expect(steam).toHaveCount(0);
    await expect.poll(release).not.toContain("Steps the person did in each store");
    await answer(page, "steam").click();
    await expect(steam.locator("summary")).toContainText(
      m.gameGuideDone({ done: "2", total: "10" }),
    );
    await resizeWindow(app, page, SMALLEST_WINDOW);
    await steam.locator("summary").click();
    await steam.scrollIntoViewIfNeeded();
    await picture(page, "33-guide-small-window");
    for (const theme of ["light", "dark"]) {
      // Colors fade to the other theme, so the fades are ended before the page is read.
      await page.evaluate((theme) => {
        document.body.dataset.theme = theme;
        for (const one of document.getAnimations()) if (one instanceof CSSTransition) one.finish();
      }, theme);
      expect(await brokenOn(page, `${theme} store steps`)).toEqual([]);
    }
    // A new part is uploaded again; the account stays made.
    await page.locator('[data-game-settle="released"]').click();
    await page.locator('[data-game-next-part="part"]').click();
    await at(page, "build");
    await page.locator('[data-game-step="release"]').click();
    await page.locator("[data-game-open-step]").click();
    await expect(steam.locator("summary")).toContainText(
      m.gameGuideDone({ done: "1", total: "10" }),
    );
  } finally {
    await close();
  }
});

test("the extra questions are there for who wants them, and the first demo may end a game", async () => {
  const { app, page, close, mockProvider } = await launchApp({ withMockProvider: true });
  if (!mockProvider) throw new Error("the mock provider did not start");
  const asked = () => mockProvider.requestBodies().join("\n");
  try {
    const folder = await givenGame(page, "Moth Post", { set: { features: ["multiplayer"] } });
    const concept = () => readFileSync(join(folder, "game", "concept.md"), "utf8");
    expect(concept()).not.toContain("Weakest device");
    await page.locator('[data-game-step="idea"]').click();
    await test.step("each question without an answer stands there, and opens alone", async () => {
      await page.locator('[data-game-decide="feelings"]').click();
      await at(page, "idea/feelings");
      await answer(page, "silly").check();
      await goOn(page);
      await at(page, "idea");
      await expect(page.locator('[data-game-said="feelings"]')).toBeVisible();
      await expect(page.locator('[data-game-decide="feelings"]')).toHaveCount(0);
    });
    await page.locator("[data-game-more-questions]").click();
    const until = async (id: string) => {
      const here = page.locator(`[data-game-path$="/${id}"]`);
      while (!(await here.isVisible())) {
        const now = await page.locator("[data-game-path]").getAttribute("data-game-path");
        await page.locator("[data-game-skip]").click();
        await expect(page.locator("[data-game-path]")).not.toHaveAttribute(
          "data-game-path",
          now ?? "",
        );
      }
    };
    await until("promises");
    await page.locator('[data-game-text="promises"]').fill(PROMISE);
    await picture(page, "40-promises");
    await goOn(page);
    await until("weakest");
    await answer(page, "old").click();
    await picture(page, "41-weakest");
    await goOn(page);
    await at(page, "busiest");
    await answer(page, "hundreds").click();
    await picture(page, "42-busiest");
    await goOn(page);
    await expect(page.locator('[data-game-said="weakest"]')).toContainText(m.gameWeakestOld());
    await expect(page.locator('[data-game-said="busiest"]')).toContainText(m.gameBusiestHundreds());
    await expect(page.locator('[data-game-said="promises"]')).toContainText(PROMISE);
    expect(concept()).toContain(`**Must always stay true:** ${PROMISE}`);
    expect(concept()).toContain("**Weakest device it must run on:** an old computer or phone");
    expect(concept()).toContain("**Moving at once, at most:** hundreds");

    // Art the person has: the GM hears of the folder, and the game's files never do.
    await page.locator('[data-game-step="plan"]').click();
    await page.locator("[data-game-open-step]").click();
    await expect(page.locator("[data-game-connect]")).toBeVisible();
    await picture(page, "43-plan-together");
    await choiceInSight(app, page);
    await page.locator("[data-game-more-questions]").click();
    await until("artist");
    await answer(page, "have").click();
    // Looking costs a little and the art inside the game costs more, so the button's words say both.
    await expect(page.getByText(m.gameArtistHaveWhy())).toBeVisible();
    await picture(page, "44-own-art");
    const art = join(folder, "..", "my art");
    mkdirSync(art);
    // An empty folder says so and asks nothing.
    await app.evaluate(({ dialog }, path) => {
      dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [path] });
    }, art);
    await page.locator("[data-game-art-folder]").click();
    await expect(page.getByText(m.gameArtistHaveEmpty())).toBeVisible();
    const frog = await page.locator("[data-game-art-folder]").screenshot();
    writeFileSync(join(art, "green frog.png"), frog);
    writeFileSync(join(art, "croak.ogg"), "sound");
    await page.locator("[data-game-art-folder]").click();
    // The address stands on a line of its own, since a folder's name may hold spaces.
    await expect.poll(asked).toContain(JSON.stringify(`\n\n> ${art}\n\n`).slice(1, -1));
    // HeyGM read the folder: a helper once built a second game to show three pictures.
    expect(asked()).toContain(JSON.stringify("\n\n> croak.ogg\n> green frog.png\n\n").slice(1, -1));
    expect(asked()).toContain("Please answer from these, without a helper");
    expect(asked()).toContain(frog.toString("base64").slice(0, 400));
    expect(readdirSync(art)).toEqual(["croak.ogg", "green frog.png"]);
    await picture(page, "44-own-art-asked");
    expect(readFileSync(join(folder, "game", "journey.json"), "utf8")).toContain('"have"');
    expect(readFileSync(join(folder, "game", "journey.json"), "utf8")).not.toContain("my art");

    await page.locator("[data-open-game-path]").click();
    await page.locator('[data-game-step="demo"]').click();
    await page.locator("[data-game-open-step]").click();
    // A step that was started and left says so, and not "Open" twice.
    await page.locator('[data-game-step="plan"]').click();
    await expect(page.locator('[data-game-stands="active"]')).toHaveText(m.gameStateOpenWhy());
    await page.locator('[data-game-step="demo"]').click();
    await page.locator('[data-game-text="demo"]').fill("Two stopped after a minute.");
    await page.locator("[data-game-save-demo]").click();
    await answer(page, "rethink").check();
    await picture(page, "45-after-first-demo");
    await choiceInSight(app, page);
    await page.locator('[data-game-next-part="rethink"]').click();
    await expect
      .poll(asked)
      .toContain(
        JSON.stringify("not as a task for you: \n\n> Two stopped after a minute.\n\n").slice(1, -1),
      );
    await page.locator("[data-open-game-path]").click();
    // Asking ends nothing: the choice is still the person's.
    await at(page, "demo");
    await page.locator('[data-game-next-part="part"]').click();
    await at(page, "build");
    await page.locator("[data-game-played-elsewhere]").click();
    await page.locator('[data-game-settle="gamePart"]').click();
    await page.locator('[data-game-text="demo"]').fill("They loved it.");
    await page.locator("[data-game-save-demo]").click();
    await expect(answer(page, "part")).toBeVisible();
    await expect(answer(page, "rethink")).toHaveCount(0);
  } finally {
    await close();
  }
});

test("every question takes the person's own words, and new choices when none fits", async () => {
  test.setTimeout(170_000);
  const launched = await launchApp({ withMockProvider: true, scenarios: [freshChoices] });
  try {
    const { page } = launched;
    const folder = await givenGame(page, "Moth Post");
    const saved = () => JSON.parse(readFileSync(join(folder, "game", "journey.json"), "utf8"));
    const own = page.locator('[data-game-text="own"]');
    const say = async (words: string) => {
      if ((await own.count()) === 0) await page.locator("[data-own-describe]").click();
      await own.fill(words);
    };
    await page.locator('[data-game-step="idea"]').click();
    await page.locator("[data-game-more-questions]").click();
    await test.step("walk every question, some answered and some described", async () => {
      await at(page, "idea/levels");
      await page.locator("[data-game-all-new]").click();
      await picture(page, "20-levels");
      await goOn(page);
      await at(page, "idea/purpose");
      await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
      await answer(page, "fun").check();
      await say("A birthday present for my sister");
      // One question has one answer, so the words take the place of the pick, and a pick theirs.
      await expect(answer(page, "fun")).not.toBeChecked();
      await answer(page, "learn").check();
      await expect(own).toHaveCount(0);
      // What was typed is not lost by trying a pick.
      await page.locator("[data-own-describe]").click();
      await expect(own).toHaveValue("A birthday present for my sister");
      await expect(answer(page, "learn")).not.toBeChecked();
      await picture(page, "21-own-words");
      await goOn(page);
      await at(page, "idea/hours");
      expect(saved()).toMatchObject({
        own: { purpose: "A birthday present for my sister" },
        answers: { levels: { code: "never" } },
      });
      expect(saved().answers.purpose).toBeUndefined();
      await page
        .locator("[data-game-path]")
        .getByRole("button", { name: m.gameBack(), exact: true })
        .click();
      await expect(own).toHaveValue("A birthday present for my sister");
      await goOn(page);
      await page.locator("[data-game-skip]").click();
      await at(page, "idea/platforms");
      await answer(page, "web").check();
      // Beside a list of many, the words are one more answer.
      await say("The screen in our car");
      await expect(answer(page, "web")).toBeChecked();
      await goOn(page);
      await at(page, "idea/gameLanguages");
      for (const id of ["ja", "en"]) await answer(page, id).check();
      await page.locator("[data-game-more-languages]").selectOption("it");
      await expect(answer(page, "it")).toBeChecked();
      await picture(page, "22-languages");
      await goOn(page);
      await at(page, "idea/pitch");
      await page.locator('[data-game-text="pitch"]').fill("A moth carries letters.");
      await goOn(page);
      await at(page, "idea/genre");
      await answer(page, "action2d").check();
      await picture(page, "23-kind");
      await goOn(page);
      await at(page, "idea/feelings");
      await answer(page, "calm").check();
      await goOn(page);
      await at(page, "idea/features");
      await answer(page, "none").check();
      await goOn(page);
      await at(page, "idea/retry");
      await page.locator('[data-game-text="retry"]').fill("The letter blows away.\n# Try again");
      await picture(page, "24-retry");
      await goOn(page);
      await at(page, "idea/promises");
      await page.locator("[data-game-skip]").click();
      await at(page, "idea/size");
      await answer(page, "tiny").check();
      await goOn(page);
      await at(page, "idea/weakest");
      await say(WEAK_TABLET);
      await goOn(page);
      await at(page, "idea/busiest");
      await answer(page, "few").check();
      await goOn(page);
      await at(page, "idea");
      await expect(page.locator('[data-game-said="purpose"]')).toContainText("birthday present");
      await expect(page.locator('[data-game-said="platforms"]')).toContainText("our car");
      await expect(page.locator('[data-game-said="weakest"]')).toContainText(WEAK_TABLET);
      await expect(page.locator("[data-game-more-questions]")).toBeVisible();
      await picture(page, "25-what-you-told-me");
    });
    await test.step("change one answer, and come back to the page", async () => {
      await page.locator('[data-game-said="feelings"]').getByRole("button").click();
      await at(page, "idea/feelings");
      await answer(page, "silly").check();
      await goOn(page);
      await at(page, "idea");
    });
    await test.step("none of these: new choices come into the same question", async () => {
      await page.locator('[data-game-step="plan"]').click();
      await page.locator("[data-game-open-step]").click();
      await page.locator("[data-game-more-questions]").click();
      await at(page, "plan/style");
      await picture(page, "26-style");
      const more = page.locator("[data-own-new]");
      await say("dark, with one warm light");
      await more.click();
      const fresh = page.locator("[data-game-fresh]");
      await expect(fresh.getByRole("radio")).toHaveCount(2);
      // The model was told what was passed over, and what the person typed.
      expect(freshAsked[0]).toContain(m.gameStylePaper());
      expect(freshAsked[0]).toContain("one warm light");
      for (const one of await fresh.getByRole("img", { includeHidden: true }).all())
        expect(await one.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
      await picture(page, "27-new-choices");
      await more.click();
      await expect(page.locator("[data-game-missed]")).toHaveText(m.gameFreshFailed());
      // A miss takes nothing away.
      await expect(fresh.getByRole("radio")).toHaveCount(2);
      await fresh.getByRole("radio").first().check();
      await expect(own).toHaveValue(`${FRESH[0]?.title}: ${FRESH[0]?.about}`);
      await picture(page, "28-new-choice-picked");
      await more.click();
      await expect(fresh.getByRole("radio")).toHaveCount(1);
      await expect(fresh).toContainText(LATER.title);
      await goOn(page);
      await at(page, "plan/palette");
      await answer(page, "dusk").check();
      await goOn(page);
      await at(page, "plan/artist");
      await answer(page, "helpers").check();
      await goOn(page);
      await at(page, "plan");
    });
    await test.step("pick an engine, or one the app does not list", async () => {
      await page.locator('[data-game-step="prototype"]').click();
      await page.locator("[data-game-open-step]").click();
      await page.locator("[data-game-pick-engine]").click();
      await at(page, "prototype/engine");
      // A tiny flat game for the web needs none, and the app says so first.
      await expect(page.locator("[data-game-engine-way]").first()).toHaveAttribute(
        "data-game-engine-way",
        "none",
      );
      await expect(page.locator("[data-game-suggested]")).toHaveCount(2);
      await picture(page, "29-engine");
      await page.locator('[data-game-engine-way="list"]').click();
      await expect(page.locator("[data-game-engine]")).toHaveCount(16);
      // Nothing is looked for on the computer before the person says yes.
      await page.locator('[data-game-engine="godot"]').click();
      await at(page, "prototype/engineReady");
      await expect(page.locator('[data-game-engine-here="not-checked"]')).toBeVisible();
      await page.locator("[data-game-look]").click();
      await expect(page.locator("[data-game-engine-here]")).toHaveAttribute(
        "data-game-engine-here",
        /^(found|missing)$/,
      );
      await picture(page, "30-engine-looked-for");
      if ((await page.locator('[data-game-engine-here="missing"]').count()) > 0)
        await expect(page.locator('[data-engine-setup="godot"] li')).toHaveCount(3);
      await page
        .locator("[data-game-path]")
        .getByRole("button", { name: m.gameBack(), exact: true })
        .click();
      await page.locator('[data-game-engine-way="other"]').click();
      await page.locator('[data-game-text="engine"]').fill("School Engine");
      await page.keyboard.press("Enter");
      await at(page, "prototype/engineReady");
      await expect(page.locator('[data-game-engine-here="unknown"]')).toBeVisible();
      await goOn(page);
      await at(page, "prototype");
      await expect(page.locator('[data-game-row="engine"]')).toContainText("School Engine");
    });
    await test.step("the game's files hold every word", async () => {
      const read = (file: string) => readFileSync(join(folder, "game", file), "utf8");
      expect(read("engine.md")).toContain("School Engine");
      expect(read("concept.md")).toContain("The letter blows away. # Try again");
      expect(read("setup.md")).toContain("**Written in:** ja");
      expect(read("setup.md")).toContain("in their words: A birthday present for my sister");
      expect(read("look.md")).toContain("Ink and gold: Black ink lines");
    });
  } finally {
    await launched.close();
  }
});

/** What a person pasted here once, and lost the end of. */
const FERRY =
  "You steer a small ferry across a river at night. You pick up passengers, miss the rocks, and spend your coins on a better boat.";
const LONG = `${FERRY}\n\n${"The river gets faster, and the fog comes in. ".repeat(60)}`.trim();
const SPOKEN = "and a lighthouse keeper waves";

test("a long idea, spoken words and files all arrive whole", async () => {
  test.setTimeout(170_000);
  const launched = await launchApp({
    withMockProvider: true,
    voiceTranscript: SPOKEN,
    scenarios: [gameName],
  });
  try {
    const { page } = launched;
    await provideSpeech(page);
    await voiceSettled(page);
    const give = join(launched.userDataDir, "to-attach");
    mkdirSync(give);
    // e2e-fixture: input -- the files the person attaches to the idea.
    writeFileSync(join(give, "river.png"), Buffer.from(PASTE_PICTURE_PNG_BASE64, "base64"));
    // e2e-fixture: input -- the files the person attaches to the idea.
    writeFileSync(join(give, "My notes.txt"), "a page of notes");
    const boxOf = (box: Locator) => page.locator("[data-game-box]").filter({ has: box });
    const attach = async (box: Locator, ...files: string[]) =>
      boxOf(box)
        .locator("[data-game-files]")
        .setInputFiles(files.map((file) => join(give, file)));
    const talk = async (box: Locator) => {
      const before = (await box.inputValue()).trimEnd();
      await box.press("End");
      const row = boxOf(box);
      await row.locator("[data-game-speak]").click();
      await expect(row.locator("[data-dictation-mark]")).toHaveAttribute(
        "data-dictation-mark",
        "recording",
      );
      await waitForSpeechCapture(page);
      await picture(page, "40-talking");
      await row.getByRole("button", { name: m.uiVoiceAccept() }).click();
      await expect(box).toHaveValue(before ? `${before} ${SPOKEN} ` : `${SPOKEN} `);
    };
    const pitch = await openStart(page);
    const chips = page.locator("[data-game-file]");
    await test.step("paste the whole idea, talk, and add files", async () => {
      await expect(pitch).toBeFocused();
      await pitch.fill(LONG);
      await expect(pitch).toHaveValue(LONG);
      await talk(pitch);
      await attach(pitch, "river.png", "My notes.txt");
      await expect(chips).toHaveCount(2);
      await expect(chips.first().locator("img")).toBeVisible();
      await picture(page, "41-idea-with-files");
      await chips.nth(1).getByRole("button").click();
      await expect(chips).toHaveCount(1);
      await attach(pitch, "My notes.txt");
      await expect(chips).toHaveCount(2);
      // A pasted screenshot is in no folder.
      await pastePictures(pitch, [{ name: "shot.png" }]);
      await expect(chips).toHaveCount(3);
      await expect(chips.nth(2).locator("img")).toBeVisible();
      await expect(pitch).toHaveValue(`${LONG} ${SPOKEN} `);
      await picture(page, "41-pasted");
    });
    await test.step("leaving the screen keeps the idea and its files", async () => {
      // Escape first closes the hint of the button under the mouse.
      await page.mouse.move(5, 400);
      await expect(page.getByRole("tooltip")).toHaveCount(0);
      await page.keyboard.press("Escape");
      await expect(page.locator("[data-game-start-screen]")).toBeHidden();
      await openStart(page);
      await expect(pitch).toHaveValue(`${LONG} ${SPOKEN} `);
      await expect(chips).toHaveCount(3);
      // An idea picked now goes below the person's own words, and a second one takes its place.
      for (const n of [0, 1]) {
        await page.locator("[data-game-ideas]").click();
        const words = (await page.locator("[data-game-idea]").nth(n).innerText()).trim();
        await page.locator("[data-game-idea]").nth(n).click();
        await expect(pitch).toHaveValue(`${LONG} ${SPOKEN}\n${words}`);
      }
      await pitch.fill(`${LONG} ${SPOKEN}`);
    });
    const folder = join(launched.userDataDir, "fleet", "night-ferry");
    await test.step("start it, and find the files with the game", async () => {
      await page.locator('[data-game-way="idea"]').click();
      await page.locator('[data-game-sure="yes"]').click();
      await expect(page.getByText(m.gameFirstVersionTask({ name: MADE_NAME })).first()).toBeVisible(
        { timeout: 30_000 },
      );
      await expect(page.locator("[data-game-which] b")).toHaveText(MADE_NAME);
      expect(nameAsked).toHaveLength(1);
      await picture(page, "42-made-name");
      await page.locator('[data-game-step="idea"]').click();
      await expect(page.locator('[data-game-file="river.png"] img')).toBeVisible();
      await expect(page.locator('[data-game-file="My-notes.txt"]')).toBeVisible();
      await expect(page.locator('[data-game-file="shot.png"] img')).toBeVisible();
      await picture(page, "42-idea-page");
      await page.locator("[data-game-name-change]").click();
      const name = page.locator('[data-game-text="name"]');
      await name.fill(FERRY);
      await expect(name).toHaveValue(FERRY);
      await expect(boxOf(name).getByText(m.gameTooLong())).toBeVisible();
      await expect(page.locator("[data-game-rename]")).toBeDisabled();
      await picture(page, "43-name-too-long");
      await name.fill("");
      await talk(name);
      await name.fill("Little Ferry");
      await page.locator("[data-game-rename]").click();
    });
    await test.step("every box on the way takes a voice and a file", async () => {
      await page.locator('[data-game-step="prototype"]').click();
      await page.locator("[data-game-played-elsewhere]").click();
      await answer(page, "no").check();
      const bored = page.locator('[data-game-text="not-fun"]');
      await bored.fill(LONG);
      await talk(bored);
      await answer(page, "change").check();
      const change = page.locator('[data-game-text="small-change"]');
      await change.fill(FERRY);
      await talk(change);
      await attach(change, "river.png");
      await expect(change).toHaveValue(`${FERRY} ${SPOKEN} game/art/river-2.png`);
      await picture(page, "44-small-change");
      await page.locator("[data-game-pick-engine]").click();
      await page.locator('[data-game-engine-way="other"]').click();
      const engine = page.locator('[data-game-text="engine"]');
      await engine.fill(FERRY);
      await expect(boxOf(engine).getByText(m.gameTooLong())).toBeVisible();
      await engine.fill("");
      await talk(engine);
      await engine.press("Enter");
      await at(page, "prototype/engineReady");
    });
    await test.step("the game's files hold every word", async () => {
      const read = (file: string) => readFileSync(join(folder, "game", file), "utf8");
      const saved = JSON.parse(read("journey.json"));
      expect(saved.name).toBe("Little Ferry");
      expect(saved.answers.pitch).toBe(`${LONG} ${SPOKEN}`);
      expect(read("concept.md")).toContain("spend your coins on a better boat.");
      expect(read("concept.md")).toContain("My-notes.txt");
      expect(read("art/My-notes.txt")).toBe("a page of notes");
    });
  } finally {
    await launched.close();
  }
});

test("an existing game opens at the step it is in, with its engine known", async () => {
  test.setTimeout(120_000);
  const launched = await launchApp({ withMockProvider: true });
  try {
    const { page, app } = launched;
    const folder = join(launched.userDataDir, "old-ferry");
    mkdirSync(folder);
    // e2e-fixture: input -- a game the person made before they had HeyGM.
    writeFileSync(join(folder, "project.godot"), "config_version=5\n");
    execFileSync("git", ["init", "-q", folder]);
    await app.evaluate(({ dialog }, path) => {
      dialog.showOpenDialog = (async () => ({
        canceled: false,
        filePaths: [path],
      })) as unknown as typeof dialog.showOpenDialog;
    }, folder);
    await openStart(page);
    await page.locator('[data-game-way="existing"]').click();
    await picture(page, "50-where-is-it");
    await page.locator("[data-game-pick-folder]").click();
    await expect(page.locator("[data-game-found]")).toHaveAttribute("data-game-found", "godot");
    // Looking writes nothing.
    expect(existsSync(join(folder, "game"))).toBe(false);
    await picture(page, "51-found");
    await page.locator("[data-game-open-existing]").click();
    await at(page, "build");
    for (const step of ["idea", "prototype", "plan"]) await stepIs(page, step, "said");
    await picture(page, "52-existing-game");
    await page.locator('[data-game-step="prototype"]').click();
    await expect(page.getByText(m.gameSaidWhy())).toBeVisible();
    await page.locator("[data-game-open-step]").click();
    await expect(page.locator('[data-game-row="engine"]')).toContainText("Godot");
  } finally {
    await launched.close();
  }
});

test("the engine question warns before a pick, and never takes a choice away", async () => {
  test.setTimeout(120_000);
  const launched = await launchApp({ withMockProvider: true });
  try {
    const { page, app } = launched;
    const never = { design: "never", code: "never", art: "never", release: "never" } as const;
    await givenGame(page, "Moth Post", {
      set: { genre: "action3d", look: "realistic3d", platforms: ["windows"], levels: never },
    });
    await page.locator("[data-game-pick-engine]").click();
    await at(page, "prototype/engine");
    await expect(page.getByText(m.gameEngineStartSmall())).toBeVisible();
    // The advice takes no engine away: the two that suit the vision are still first.
    for (const id of ["unreal", "unity"])
      await expect(page.locator(`[data-game-suggested="${id}"]`)).toBeVisible();
    await picture(page, "60-start-small");
    const before = await resizeWindow(app, page, SMALLEST_WINDOW);
    await expect(page.getByText(m.gameEngineStartSmall())).toBeInViewport({ ratio: 1 });
    await picture(page, "61-start-small-smallest");
    await resizeWindow(app, page, before);
    await page
      .locator("[data-game-path]")
      .getByRole("button", { name: m.gameBack(), exact: true })
      .click();
    await at(page, "prototype");
    await page.keyboard.press("Escape");
    await givenGame(page, "Fog Bell", {
      set: { genre: "rpg2d", look: "2d", platforms: ["windows"], levels: never },
    });
    await page.locator("[data-game-mine]").click();
    await page.locator("[data-game-open]").filter({ hasText: "Fog Bell" }).click();
    await expect(page.locator("[data-game-which]")).toContainText("Fog Bell");
    await page.locator("[data-game-pick-engine]").click();
    await at(page, "prototype/engine");
    await expect(page.getByText(m.gameEngineStartSmall())).toHaveCount(0);
    const system = await page.evaluate(async () => (await window.heygm.playtest.get())?.system);
    await page.locator('[data-game-engine-way="list"]').click();
    const maker = page.locator('[data-game-engine="rpgmaker"]');
    // RPG Maker's editor has no Linux version.
    await expect(maker.getByText(m.gameNoteNoEditor())).toHaveCount(system === "linux" ? 1 : 0);
    await picture(page, "62-no-editor");
    await resizeWindow(app, page, SMALLEST_WINDOW);
    await maker.scrollIntoViewIfNeeded();
    await picture(page, "63-no-editor-smallest");
    await maker.click();
    await at(page, "prototype/engineReady");
    await expect(page.locator("[data-game-error]")).toHaveCount(0);
    await picture(page, "64-rpgmaker-picked");
  } finally {
    await launched.close();
  }
});

test("the first version starts from its button, with nothing to send", async () => {
  test.setTimeout(120_000);
  const launched = await launchApp({ withMockProvider: true });
  try {
    const { page } = launched;
    await givenGame(page, "Moth Post", { set: { engine: { kind: "none" } } });
    await at(page, "prototype");
    await picture(page, "20-first-version-button");
    await expect(page.locator('[data-game-cost="first"]')).toContainText(
      m.gameCostLimit({ limit: "$50" }),
    );
    await choiceInSight(launched.app, page);
    await page.locator('[data-game-ask="roughGame"]').click();
    await expect(
      page.getByText(m.gameFirstVersionTask({ name: "Moth Post" })).first(),
    ).toBeVisible();
    await at(page, "prototype");
    await expect(page.locator("[data-game-work]")).toHaveCount(1);
    await picture(page, "21-first-version-started");
    await test.step("the studio says that helpers build it, and leads there", async () => {
      await page.keyboard.press("Escape");
      const onward = page.locator("[data-game-onward]");
      await expect(onward).toHaveText(m.gameGoSee());
      // Yellow is for what needs the person, and this needs nobody.
      await expect(onward).toHaveAttribute("data-button", "secondary");
      await expect(page.locator("[data-game-step-badge]")).toHaveText(m.gameStepPrototype());
      await picture(page, "21-studio-builds");
      await pressKey(onward, "Enter");
      await at(page, "prototype");
      await expect(page.locator("[data-game-work]")).toHaveCount(1);
    });
    // With a second game, the path says which one is open and leads to the other.
    await page.keyboard.press("Escape");
    await givenGame(page, "Fog Bell");
    await at(page, "prototype");
    const which = page.locator("[data-game-which]");
    await expect(which).toContainText("Moth Post");
    await picture(page, "22-which-game");
    await page.locator("[data-game-mine]").click();
    await page.locator("[data-game-open]").filter({ hasText: "Fog Bell" }).click();
    await expect(which).toContainText("Fog Bell");
    await expect(page.locator("[data-game-work]")).toHaveCount(0);
  } finally {
    await launched.close();
  }
});

test("an approved plan is built one round at a time, each on the person's own yes", async () => {
  test.setTimeout(150_000);
  const launched = await launchApp({ withMockProvider: true });
  let relaunched: Awaited<ReturnType<typeof launchApp>> | undefined;
  let closed = false;
  try {
    await givenGame(launched.page, "Moth Post", { set: { engine: { kind: "none" } } });
    const repoId = await launched.page.evaluate(async () => {
      const [game] = await window.heygm.game.list();
      if (!game) throw new Error("no game");
      for (const id of ["prototype", "plan"] as const)
        await window.heygm.game.change(game.repoId, { step: { id, to: "passed" } });
      return game.repoId;
    });
    await launched.close();
    closed = true;
    const db = openDatabase(launched.userDataDir);
    const tasks = new TaskService({ db, strict: true });
    seedTask(tasks, { id: "plan", title: "Plan the whole game", status: "completed", repoId });
    tasks.close("plan", { status: "done", reason: "answered", actor: "host" });
    const part = { repoId, parentId: "plan" };
    seedTask(tasks, { ...part, id: "one", title: "The night street", status: "completed" });
    seedTask(tasks, { id: "look", title: "Review", status: "completed", repoId, parentId: "one" });
    tasks.close("look", { status: "done", reason: "answered", actor: "host" });
    tasks.delivery.recordChangeEvidence("one", { gameVersions: [{ head: "a", at: 1 }] });
    const usage = new UsageStore(db);
    for (const [taskId, cost] of [
      ["one", 2.5],
      ["look", 1.25],
    ] as const)
      usage.record({
        taskId,
        model: { provider: "anthropic", id: CLAUDE_MODELS[0]?.id ?? "" },
        usage: { input: 9_000, output: 300, cost },
        at: Date.now(),
      });
    tasks.close("one", { status: "done", reason: "merged", actor: "host" });
    const [lamp, storm] = ["The lamp shop", "The storm"];
    const later = { ...part, status: "queued", startPolicy: "on-request" } as const;
    // The page lists rounds by when they were filed, so each gets its own time.
    const filed = Date.now();
    seedTask(tasks, { ...later, id: "two", title: lamp, createdAt: filed });
    seedTask(tasks, {
      ...later,
      id: "three",
      title: storm,
      blockedBy: ["two"],
      createdAt: filed + 1,
    });
    db.close();
    relaunched = await launchApp({ withMockProvider: true, userDataDir: launched.userDataDir });
    const { page } = relaunched;
    await page.locator("[data-open-game-path]").click();
    await at(page, "build");
    // The round that is over does not hide the next one, and nothing started by itself.
    const next = page.locator('[data-game-work="next"]');
    await expect(next).toContainText([lamp, storm]);
    await expect(next.first()).toContainText(m.gameWorkNext());
    await picture(page, "24-next-round");
    await page.locator("[data-game-played-elsewhere]").click();
    await page.locator('[data-game-settle="gamePart"]').click();
    await at(page, "demo");
    await expect(next).toHaveCount(0);
    // The finished round's card stands alone until it is answered.
    await page.locator('[data-game-round="no"]').click();
    await page.evaluate((id) => window.heygm.game.change(id, { again: true }), repoId);
    await page
      .locator("[data-topbar-nav]")
      .getByRole("button", { name: m.shellNavStudio() })
      .click();
    await page.locator("[data-open-game-path]").click();
    await at(page, "build");
    await expect(page.locator('[data-game-cost="next"]')).toContainText(m.gameCostUses());
    // What the last part really cost, its review included.
    await expect(page.locator('[data-game-cost="next"]')).toContainText(
      m.gameCostParts({ count: 1, low: "$3.75", high: "$3.75" }),
    );
    await picture(page, "24b-next-round-cost");
    await choiceInSight(relaunched.app, page);
    await page.locator("[data-game-next-round]").click();
    await expect(next).toHaveText([/The storm/]);
    await expect(page.locator("[data-game-error]")).toHaveCount(0);
    await picture(page, "25-round-started");
  } finally {
    if (!closed) await launched.close();
    await relaunched?.close();
  }
});

/** A page a person can see, which HeyGM's own look at a game does not take for a blank one. */
const titlePage = (name: string) =>
  `<title>${name}</title><h1 style="font-size:120px">${name}</h1>`;

test("a small change goes to a plain model, and its card needs no GM turn", async () => {
  test.setTimeout(150_000);
  const launched = await launchApp({ withMockProvider: true, scenarios: [smallChange] });
  try {
    const { page, app } = launched;
    const opened = await keepOpened(app);
    const dir = await givenGame(page, "Moth Post", {
      set: { engine: { kind: "none" } },
      played: { step: "prototype", how: "elsewhere" },
    });
    mkdirSync(join(dir, "game"), { recursive: true });
    // HeyGM opens the game itself before the card, so the page shows something.
    writeFileSync(join(dir, "game", "index.html"), titlePage("Moth Post"));
    const git = (...args: string[]) => execFileSync("git", ["-C", dir, ...args]);
    git("add", "game/index.html");
    git("-c", "user.name=T", "-c", "user.email=t@example.com", "commit", "-qm", "The first room");
    await at(page, "prototype");
    await expect(page.locator('[data-game-text="small-change"]')).toHaveCount(0);
    await pressKey(answer(page, "change"), "Space");
    const words = page.locator('[data-game-text="small-change"]');
    await expect(words).toBeVisible();
    await picture(page, "22-small-change");
    await words.fill(SMALL_CHANGE_WORDS);
    await pressKey(words, "Enter");
    // Its row stands on the page at once, and says when it waits for the person.
    await expect(page.locator("[data-game-work]")).toHaveCount(1);
    await at(page, "prototype");
    await picture(page, "22-small-change-started");
    await page.locator('[data-game-work="you"] button').click({ timeout: 60_000 });
    const card = shownCard(page, SMALL_CHANGE_WORDS);
    await expect(card).toBeVisible();
    await expect(
      cardBody(page, SMALL_CHANGE_WORDS).getByText(SMALL_CHANGE_CLOSING).first(),
    ).toBeVisible();
    await stageAtRest(page);
    await picture(page, "23-small-change-card");
    expect(smallChangeTurns.gm).toBe(0);
    // Play beside the question opens the helper's own build, not the game as it was.
    await card.locator("[data-play-work]").click();
    await expect.poll(async () => (await opened()).length).toBe(1);
    const [build] = await opened();
    expect(build).toMatch(/\/game\/index\.html$/);
    expect(build).not.toBe(pathToFileURL(join(dir, "game", "index.html")).href);
    await card.getByRole("button", { name: "Add it to the game" }).click();
    await expect
      .poll(() => execFileSync("git", ["-C", dir, "ls-tree", "--name-only", "main"]).toString(), {
        timeout: 30_000,
      })
      .toContain("jump.txt");
  } finally {
    await launched.close();
  }
});

test("what players said becomes work, one press for each note", async () => {
  test.setTimeout(180_000);
  const launched = await launchApp({ withMockProvider: true, scenarios: [smallChange] });
  try {
    const { page, app } = launched;
    const dir = await givenGame(page, "Moth Post", {
      set: { engine: { kind: "none" } },
      step: { id: "demo", to: "active" },
    });
    await at(page, "demo");
    const notes = (is: string) => page.locator(`[data-game-note="${is}"]`);
    const press = (is: string, what: string) =>
      notes(is).first().locator(`[data-game-note-do="${what}"]`).click();
    await expect(page.locator("[data-game-notes]")).toHaveCount(0);
    const long = `The lamp room is far too dark ${"and I kept bumping into the walls ".repeat(8)}`;
    const box = page.locator('[data-game-text="demo"]');
    await box.fill(
      `- ${SMALL_CHANGE_WORDS}\n- Got lost after the pier\n\n- I loved the music\n- ${long}\n- Too few letters\n- The end came too soon\n- Wants a map`,
    );
    await picture(page, "30-demo-notes");
    await page.locator("[data-game-save-demo]").click();
    // Five stand in the open and the rest behind one press, with the next step still in sight.
    await expect(notes("open")).toHaveCount(7);
    await expect(notes("open").filter({ visible: true })).toHaveCount(5);
    await picture(page, "31-notes");
    await choiceInSight(app, page);
    const before = await resizeWindow(app, page, SMALLEST_WINDOW);
    await notes("open").nth(3).scrollIntoViewIfNeeded();
    // A long note never pushes its own buttons out of the window.
    await expect(notes("open").nth(3).locator('[data-game-note-do="left"]')).toBeInViewport({
      ratio: 1,
    });
    await picture(page, "31b-notes-small");
    await resizeWindow(app, page, before);
    await page.locator("[data-game-notes-rest] > summary").click();
    await expect(notes("open").filter({ visible: true })).toHaveCount(7);
    // The same words again are no second note.
    await page.locator("[data-game-notes-more] > summary").click();
    await page.locator('[data-game-text="players"]').fill("got lost after the pier\nToo loud");
    await page.locator("[data-game-notes-add]").click();
    await expect(notes("open")).toHaveCount(8);
    await expect(page.locator('[data-game-text="players"]')).toHaveValue("");

    await press("open", "fix");
    await expect(notes("work")).toHaveCount(1);
    await expect(notes("work")).toContainText(SMALL_CHANGE_WORDS);
    // Its note shows the work, so no second row does.
    await expect(page.locator("[data-game-work]")).toHaveCount(0);
    await press("open", "later");
    await expect(notes("later")).toHaveCount(1);
    await press("open", "left");
    await expect(notes("left")).toHaveCount(1);
    await page.locator("[data-game-notes-settled] > summary").click();
    await press("left", "open");
    await expect(notes("left")).toHaveCount(0);

    // Not said to be in the game before the person's yes put it there.
    await expect(notes("work")).toContainText(m.gameWorkYou(), { timeout: 60_000 });
    await expect(notes("fixed")).toHaveCount(0);
    await picture(page, "32-notes-at-work");
    await press("work", "work");
    const card = shownCard(page, m.gameNoteTask({ note: SMALL_CHANGE_WORDS }));
    await expect(card).toBeVisible();
    await stageAtRest(page);
    await picture(page, "33-note-card");
    expect(smallChangeTurns.gm).toBe(0);
    await card.getByRole("button", { name: "Add it to the game" }).click();
    await expect
      .poll(() => execFileSync("git", ["-C", dir, "ls-tree", "--name-only", "main"]).toString(), {
        timeout: 30_000,
      })
      .toContain("jump.txt");
    await page.locator("[data-open-game-path]").click();
    await expect(notes("fixed")).toHaveCount(1);
    await page.locator("[data-game-notes-settled] > summary").click();
    await expect(notes("fixed")).toContainText(m.gameNoteFixed());
    await picture(page, "34-note-in-the-game");

    // An order in a player's words is answered, and nothing says that it is in the game.
    await page.locator("[data-game-notes-more] > summary").click();
    await page.locator('[data-game-text="players"]').fill(TRICK_NOTE);
    await page.locator("[data-game-notes-add]").click();
    await page.locator("[data-game-notes-rest] > summary").click();
    const trick = page.locator("[data-game-note]").filter({ hasText: TRICK_NOTE });
    await trick.locator('[data-game-note-do="fix"]').click();
    await expect(trick).toHaveAttribute("data-game-note", "nothing", { timeout: 60_000 });
    await expect(trick).toContainText(m.gameNoteNothing());
    await expect(notes("fixed")).toHaveCount(1);
    await trick.scrollIntoViewIfNeeded();
    await picture(page, "34b-nothing-changed");
    await trick.locator('[data-game-note-do="left"]').click();
    await expect(trick).toHaveAttribute("data-game-note", "left");
    await expect(trick).toContainText(m.gameNoteLeft());

    // The next round asks again about what was put off, where the round is built.
    await page.locator('[data-game-next-part="part"]').click();
    await at(page, "build");
    await expect(notes("later")).toHaveCount(0);
    await expect(notes("open").filter({ hasText: "Got lost after the pier" })).toHaveCount(1);
    await picture(page, "34c-notes-in-round-2");
    await choiceInSight(app, page);
    await page.evaluate(async () => {
      const [game] = await window.heygm.game.list();
      if (game) await window.heygm.game.change(game.repoId, { step: { id: "live", to: "active" } });
    });
    await page.keyboard.press("Escape");
    await page.locator("[data-open-game-path]").click();
    await at(page, "live");
    await expect(notes("later")).toHaveCount(0);
    await expect(page.locator('[data-game-text="players"]')).toBeVisible();
    await expect(page.locator('[data-game-ask="listen"]')).toBeVisible();
    await picture(page, "35-new-game-plus");
    await choiceInSight(app, page);
  } finally {
    await launched.close();
  }
});

test("a small change is added to a game that came without a history", async () => {
  test.setTimeout(120_000);
  const launched = await launchApp({ withMockProvider: true, scenarios: [smallChange] });
  try {
    const { page } = launched;
    const folder = join(launched.userDataDir, "my old ball game");
    mkdirSync(folder);
    // e2e-fixture: input -- a one-page game the person made, in a folder no git knows.
    writeFileSync(join(folder, "index.html"), titlePage("Ball"));
    // e2e-fixture: input -- the secret beside it.
    writeFileSync(join(folder, ".env"), "KEY=mine");
    smallChangeTurns.file = "index.html";
    smallChangeTurns.content = titlePage("Red ball");
    await page.evaluate(async (path) => {
      const { repo } = await window.heygm.repos.setup({ kind: "adopt", path });
      await window.heygm.game.start(repo.id, { name: "Ball", way: "existing", at: "prototype" });
      await window.heygm.game.change(repo.id, {
        played: { step: "prototype", how: "elsewhere" },
      });
    }, folder);
    await page.locator("[data-open-game-path]").click();
    await at(page, "prototype");
    // e2e-fixture: input -- the person goes on by themselves before they ask.
    writeFileSync(join(folder, "notes.txt"), "the ball is red");
    await pressKey(answer(page, "change"), "Space");
    const words = page.locator('[data-game-text="small-change"]');
    await words.fill(SMALL_CHANGE_WORDS);
    await pressKey(words, "Enter");
    await page.locator('[data-game-work="you"] button').click({ timeout: 60_000 });
    const card = shownCard(page, SMALL_CHANGE_WORDS);
    await expect(card).toBeVisible();
    await card.getByRole("button", { name: "Add it to the game" }).click();
    await expect
      .poll(() => readFileSync(join(folder, "index.html"), "utf8"), { timeout: 30_000 })
      .toBe(titlePage("Red ball"));
    const git = (...args: string[]) =>
      execFileSync("git", ["-C", folder, ...args], { encoding: "utf8" }).trim();
    expect(git("status", "--porcelain")).toBe("");
    expect(git("ls-files").split("\n")).toContain("notes.txt");
    expect(git("ls-files")).not.toContain(".env");
    expect(readFileSync(join(folder, ".env"), "utf8")).toBe("KEY=mine");
    // A second change that is closed and not added never reads as done.
    smallChangeTurns.file = "extra.txt";
    await page.locator("[data-open-game-path]").click();
    await at(page, "prototype");
    await expect(page.locator('[data-game-work="finished"]')).toContainText(m.gameStateDone());
    // What changed is played again before the person says how it is.
    await page.locator("[data-game-played-elsewhere]").click();
    await pressKey(answer(page, "change"), "Space");
    await words.fill(SMALL_CHANGE_WORDS);
    await pressKey(words, "Enter");
    await expect(page.locator('[data-game-work="you"]')).toBeVisible({ timeout: 60_000 });
    await page.evaluate(async () => {
      const board = await window.heygm.tasks.board();
      const open = board.tasks.find(({ status }) => status === "active");
      if (!open) throw new Error("no open work");
      await window.heygm.task.closeDone(open.id);
    });
    await expect(page.locator("[data-game-apart]")).toContainText(m.shellWorkNotJoined());
    await expect(page.locator("[data-game-apart]")).not.toContainText(m.gameStateDone());
    await picture(page, "26-not-in-the-game");
    expect(existsSync(join(folder, "extra.txt"))).toBe(false);
  } finally {
    smallChangeTurns.file = "jump.txt";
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
      await page.locator("[data-game-open]").filter({ hasText: name }).click();
      await at(page, "plan");
    };
    const another = async () => {
      await page.keyboard.press("Escape");
      await page.locator("[data-game-go-on]").getByRole("button", { name: m.gameNew() }).click();
    };
    await page.locator("[data-open-game-path]").click();
    await at(page, "plan");
    await another();
    await picture(page, "60-your-games");
    await openPlan(/Signal Box/);
    await expect(page.locator("[data-game-story]")).toHaveCount(0);
    await another();
    await openPlan(/Lost Letters/);
    await picture(page, "61-story-first");
    await pressKey(page.locator("[data-game-story]"), "Enter");
    // Two projects have a story here, and this game's own is the one that opens.
    await expect(page.getByLabel(m.storyProject()).locator("option:checked")).toHaveText(
      "Lost Letters",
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
    await givenGame(page, "Moth Post");
    await at(page, "prototype");
    await page.locator('[data-game-step="idea"]').click();
    await at(page, "idea");
    await toggle.click();
    await at(page, "decisions");
    await expect(page.getByText(m.gameDecisionsEmpty())).toBeVisible();
    await picture(page, "40-decisions-empty");
    await toggle.click();
    await at(page, "idea");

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
    const say = (name: string) => page.locator("[data-game-go-on]").getByRole("button", { name });
    const questions = async () => {
      await page.locator('[data-game-step="idea"]').click();
      await page.locator("[data-game-more-questions]").click();
      await at(page, "idea/levels");
    };
    const newGame = async (name: string) => {
      if (!(await page.locator("[data-open-game-path]").isVisible()))
        await page.keyboard.press("Escape");
      await givenGame(page, name);
      await at(page, "prototype");
      // The path goes on with the game that was open, so the new one is picked from the list.
      await page.keyboard.press("Escape");
      await say(m.gameNew()).click();
      await page.locator("[data-game-open]").filter({ hasText: name }).click();
      await at(page, "prototype");
      await questions();
    };
    const openMemory = async () => {
      await page.keyboard.press("Escape");
      await say(m.gameNew()).click();
      await page.locator("[data-game-start-screen] summary").click();
    };
    await test.step("a first game says nothing about the past", async () => {
      await newGame("Moth Post");
      await expect(page.locator("[data-game-past]")).toHaveCount(0);
      await page.locator("[data-game-all-new]").click();
      await goOn(page);
      await at(page, "idea/purpose");
      await answer(page, "fun").check();
      await goOn(page);
      await at(page, "idea/hours");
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
    });
    await test.step("the third game opens with what is remembered, not saved yet", async () => {
      await openMemory();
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
    });
    await test.step("the person forgets one, and turns it all off", async () => {
      await openMemory();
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

test("the start says what it costs, and nothing runs before the yes", async () => {
  test.setTimeout(120_000);
  const launched = await launchApp({ withMockProvider: true, scenarios: [gameName] });
  try {
    const { app, page, mockProvider } = launched;
    if (!mockProvider) throw new Error("the mock provider did not start");
    const before = mockProvider.requests();
    const suggested = () => expect(page.locator('[data-game-text="name"]')).toHaveValue(MADE_NAME);
    const games = () => page.evaluate(async () => (await window.heygm.game.list()).length);
    const cost = page.locator('[data-game-cost="first"]');
    const yes = page.locator('[data-game-sure="yes"]');
    const start = page.locator('[data-game-way="idea"]');
    const pitch = await openStart(page);
    await pitch.fill(MOTH_IDEA);
    await start.click();
    await expect(yes).toBeFocused();
    await expect(cost).toContainText(m.gameCostUses());
    await expect(cost).toContainText(m.gameCostFirst({ low: "$3", high: "$6", deep: "$16" }));
    await expect(cost).toContainText(m.gameCostLimit({ limit: "$50" }));
    await picture(page, "61-cost");
    // The longest idea leaves the cost and the yes in sight in the smallest window.
    await page.keyboard.press("Escape");
    await expect(pitch).toBeFocused();
    await pitch.fill(`${MOTH_IDEA}\n`.repeat(40));
    const size = await resizeWindow(app, page, SMALLEST_WINDOW);
    await start.click();
    await expect(cost).toBeInViewport({ ratio: 1 });
    await expect(yes).toBeInViewport({ ratio: 1 });
    await picture(page, "62-cost-small-window");
    await resizeWindow(app, page, size);
    await page.keyboard.press("Escape");
    await pitch.fill(MOTH_IDEA);

    // The button leads to the amount, and the idea waits for the way back.
    await start.click();
    await pressKey(page.locator("[data-game-cost-change]"), "Enter");
    const amount = page.locator('[data-setting="cost-limit"] input[type="number"]');
    await expect(amount).toBeInViewport({ ratio: 1 });
    // The next row is in sight too, so this one does not stand at the window's edge.
    await expect(page.getByText(m.settingsInnerUsed(), { exact: true })).toBeInViewport({
      ratio: 1,
    });
    await amount.fill("12");
    await amount.press("Enter");
    await expect
      .poll(() => page.evaluate(async () => (await window.heygm.settings.getCostLimit()).limit))
      .toEqual({ usd: 12 });
    await picture(page, "63-cost-limit");
    await page
      .locator("[data-topbar-nav]")
      .getByRole("button", { name: m.shellNavStudio() })
      .click();
    await openStart(page);
    await expect(pitch).toHaveValue(MOTH_IDEA);
    await start.click();
    await expect(cost).toContainText(m.gameCostLimit({ limit: "$12" }));
    await page.keyboard.press("Escape");
    await page.evaluate(() => window.heygm.settings.setCostLimit({ none: true }));
    await start.click();
    await expect(cost).toContainText(m.gameCostNoLimit());
    await suggested();
    await picture(page, "64-cost-no-limit");

    // All of that made no game, and asked an AI for a name alone: once each time the idea changed.
    expect(await games()).toBe(0);
    expect(nameAsked).toHaveLength(3);
    expect(mockProvider.requests()).toBe(before + nameAsked.length);
    await yes.click();
    await at(page, "prototype");
    await expect
      .poll(() => mockProvider.requests(), { timeout: 30_000 })
      .toBeGreaterThan(before + 3);
    expect(await games()).toBe(1);
  } finally {
    await launched.close();
  }
});

test("one of our ideas brings its own name, and its first version shows on the path", async () => {
  const launched = await launchApp({ withMockProvider: true });
  try {
    const { page } = launched;
    const pitch = await openStart(page);
    await page.locator("[data-game-ideas]").click();
    await page.getByText(m.gameIdea1()).click();
    await expect(pitch).toHaveValue(m.gameIdea1());
    await page.locator('[data-game-way="idea"]').click();
    await page.locator('[data-game-sure="yes"]').click();
    await at(page, "prototype");
    await expect(
      page.getByText(m.gameFirstVersionTask({ name: m.gameIdeaName1() })).first(),
    ).toBeVisible({ timeout: 30_000 });
    await picture(page, "60-named-idea");
  } finally {
    await launched.close();
  }
});

test("nothing starts before the person accepts a name, and their own wins", async () => {
  const launched = await launchApp({ withMockProvider: true, scenarios: [gameName] });
  try {
    const { page } = launched;
    const projects = () => page.evaluate(async () => (await window.heygm.repos.list()).length);
    const before = await projects();
    const pitch = await openStart(page);
    await pitch.fill("I want a game where you steer a small ferry at night");
    await pitch.press("Enter");
    const yes = page.locator('[data-game-sure="yes"]');
    const name = page.locator('[data-game-text="name"]');
    await expect(yes).toBeFocused();
    await expect(name).toHaveValue(MADE_NAME);
    await expect(page.getByText(m.gameNameSuggested())).toBeVisible();
    await picture(page, "65-name-suggested");
    // With no name the yes asks for one and starts nothing.
    await name.fill("");
    await expect(page.getByText(m.gameNameSuggested())).toBeHidden();
    await yes.click();
    await expect(name).toBeFocused();
    await expect(page.getByText(m.gameNameNeeded())).toBeVisible();
    await picture(page, "66-name-needed");
    await name.fill("x".repeat(81));
    await expect(yes).toBeDisabled();
    await expect(page.getByText(m.gameTooLong())).toBeVisible();
    // Going back to change the idea keeps the name that was typed, and asks for no other.
    await name.fill("Last Ferry");
    await name.press("Escape");
    await expect(pitch).toBeFocused();
    await pitch.fill("I want a game where you steer a small ferry in a storm");
    await pitch.press("Enter");
    await expect(name).toHaveValue("Last Ferry");
    expect(await projects()).toBe(before);
    await name.press("Enter");
    await at(page, "prototype");
    await expect(
      page.getByText(m.gameFirstVersionTask({ name: "Last Ferry" })).first(),
    ).toBeVisible({ timeout: 30_000 });
    expect(nameAsked).toHaveLength(1);
    expect(await projects()).toBe(before + 1);
    await picture(page, "67-typed-name");
  } finally {
    await launched.close();
  }
});

test("a game's name changes on the studio page at any time, and its project follows", async () => {
  const launched = await launchApp({ withMockProvider: true });
  try {
    const { page } = launched;
    const named = () =>
      page.evaluate(async () => ({
        game: (await window.heygm.game.list())[0]?.name,
        project: (await window.heygm.repos.list()).find(({ kind }) => kind === "project")?.name,
      }));
    await givenGame(page, "Fog Bell");
    await page.keyboard.press("Escape");
    const row = page.locator("[data-game-go-on]");
    const pen = row.locator("[data-game-name-change]");
    const box = row.locator('[data-game-text="name"]');
    await expect(pen).toBeVisible();
    await picture(page, "68-studio-name");
    await pen.click();
    await expect(box).toBeFocused();
    await picture(page, "69-studio-rename");
    await box.fill("");
    await expect(row.locator("[data-game-rename]")).toBeDisabled();
    await box.fill("Wrong");
    await row.locator("[data-game-rename-back]").click();
    await expect(pen).toBeFocused();
    expect(await named()).toEqual({ game: "Fog Bell", project: "fog-bell" });
    await pressKey(pen, "Enter");
    await box.fill(DEEP_BELL);
    await box.press("Enter");
    await expect(row).toContainText(DEEP_BELL);
    await expect(pen).toBeFocused();
    await expect.poll(named).toEqual({ game: DEEP_BELL, project: "bell-of-the-deep" });
    await picture(page, "70-studio-renamed");
    // A project the person named themselves keeps that name.
    await page.evaluate(async () => {
      const repo = (await window.heygm.repos.list()).find(({ kind }) => kind === "project");
      if (repo) await window.heygm.repos.configure(repo.id, { name: "my-own" });
    });
    await pen.click();
    await box.fill("Deep Bell");
    await box.press("Enter");
    await expect(row).toContainText("Deep Bell");
    await expect.poll(named).toEqual({ game: "Deep Bell", project: "my-own" });
  } finally {
    await launched.close();
  }
});
