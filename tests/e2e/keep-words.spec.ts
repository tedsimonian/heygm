import type { ElectronApplication, Locator, Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import { CardStore } from "../../src/core/storage/cardStore";
import { openDatabase } from "../../src/core/storage/db";
import { seedTask } from "../../src/core/tasks/seedTask";
import { TaskService } from "../../src/core/tasks/taskService";
import type { PathChange } from "../../src/shared/game/path";
import * as m from "../../src/shared/i18n/messages.generated";
import { scratchDir } from "../helpers/scratchDirs";
import { crewComposer, crewmateView } from "./crewmateTab";
import { type LaunchedApp, launchApp } from "./launch";
import { type MockProviderServer, startMockProvider } from "./mockProvider";
import { pastePictures, promptInput } from "./prompt";
import { expandDock, pressRow } from "./rails";
import { openSettingsPlace } from "./settingsPlaces";
import { cardReply, showCard } from "./stack";
import { showTabByKeys } from "./taskBrowser";
import { pressWindowKey } from "./windowKeys";

/**
 * Closing HeyGM never loses what a person typed (docs/composer.md, "Kept
 * across a close"). Each box is written in, the app closes, and a new window
 * on the same data folder shows the same words where they were typed. What
 * was sent never comes back.
 */

/** Each way a person closes the app here. A quit is also what the Mac's menu and the icon's menu do. */
const WAYS = {
  "Ctrl+W": (app: ElectronApplication) => pressWindowKey(app, "w", ["control"]),
  "Ctrl+Q": (app: ElectronApplication) => pressWindowKey(app, "q", ["control"]),
  "the window's own button": (_app: ElectronApplication, page: Page) =>
    page.getByRole("button", { name: "Close window" }).click(),
  "a menu's Quit": (app: ElectronApplication) =>
    app.evaluate(({ app }) => void setImmediate(() => app.quit())),
};
type Way = keyof typeof WAYS;
/** A Mac keeps an app open when its window closes, so there only Quit ends it. */
const ways = (Object.keys(WAYS) as Way[]).filter(
  (way) => process.platform !== "darwin" || way === "a menu's Quit",
);
const USUAL_WAY: Way = process.platform === "darwin" ? "a menu's Quit" : "Ctrl+W";

let provider: MockProviderServer;
test.beforeAll(async () => {
  provider = await startMockProvider();
});
test.afterAll(() => provider.close());

const open = (from: { userDataDir?: string; homeDir?: string } = {}) =>
  launchApp({ ...from, reuseMockProvider: provider });

/** Closes the app one way, waits until it has ended, and opens it again on the same folder. */
async function closeAndOpen(launched: LaunchedApp, way: Way = USUAL_WAY): Promise<LaunchedApp> {
  const { app, page, userDataDir, homeDir } = launched;
  const ended = new Promise<void>((resolve) => app.process().once("exit", () => resolve()));
  // The app may be gone before the press's own answer comes back.
  void WAYS[way](app, page).catch(() => {});
  await ended;
  await launched.close();
  return open({ userDataDir, homeDir });
}

async function pasteText(field: Locator, text: string): Promise<void> {
  await field.evaluate((element, words) => {
    const clipboardData = new DataTransfer();
    clipboardData.setData("text/plain", words);
    element.dispatchEvent(
      new ClipboardEvent("paste", { clipboardData, bubbles: true, cancelable: true }),
    );
  }, text);
}
const LONG = `What the players said\n${"The lamp room is too dark. ".repeat(200)}`;

test("the message box keeps its words through every way of closing", async () => {
  test.setTimeout(180_000);
  let launched = await open();
  try {
    for (const way of ways) {
      const words = `Make the moth slower.\nTyped before ${way}`;
      await promptInput(launched.page).fill(words);
      launched = await closeAndOpen(launched, way);
      await expect(promptInput(launched.page), way).toHaveValue(words);
    }
  } finally {
    await launched.close();
  }
});

test("the message box keeps its long paste and picture, and nothing once it is sent", async () => {
  test.setTimeout(120_000);
  let launched = await open();
  try {
    const paste = () => launched.page.locator("[data-voice-input-paste]");
    const picture = () => launched.page.locator("[data-voice-input-attachment]");
    await promptInput(launched.page).fill("Read this first");
    await pasteText(promptInput(launched.page), LONG);
    await pastePictures(promptInput(launched.page), [{ name: "moth.png" }]);
    await expect(paste()).toHaveCount(1);
    await expect(picture()).toHaveCount(1);
    launched = await closeAndOpen(launched);
    await expect(promptInput(launched.page)).toHaveValue("Read this first");
    await expect(paste()).toHaveCount(1);
    await expect(picture()).toHaveCount(1);

    await promptInput(launched.page).press("Enter");
    await expect(promptInput(launched.page)).toHaveValue("");
    await expect(paste()).toHaveCount(0);
    launched = await closeAndOpen(launched);
    await expect(promptInput(launched.page)).toBeEnabled();
    // The message did leave: it is the record's newest one.
    await expect
      .poll(() =>
        launched.page.evaluate(async () => (await window.heygm.conversation.lastTurn())?.you),
      )
      .toContain("Read this first");
    await expect(promptInput(launched.page)).toHaveValue("");
    await expect(paste()).toHaveCount(0);
    await expect(picture()).toHaveCount(0);
  } finally {
    await launched.close();
  }
});

const CARD = "Choose where the survey starts";
const TASK = "keep-words-task";

/** A card that asks, and a job a helper is on. */
function seeded(): string {
  const userDataDir = scratchDir("heygm-keep-words-");
  const db = openDatabase(userDataDir);
  try {
    new CardStore(db).upsert({
      id: "survey-start",
      author: "firstmate",
      meta: "firstmate",
      title: CARD,
      priority: 20,
      status: "ready",
      createdAt: Date.now(),
      body: "<p>Which harbour?</p>",
      actions: [{ id: "go", label: "Start the survey", default: true }],
    });
    seedTask(new TaskService({ db, strict: true, now: Date.now }), {
      id: TASK,
      title: "Light the lamp room",
      intent: { goal: "A lamp room people can see in.", userWords: "light the lamp room" },
      status: "idle",
      worktreeDir: "/work/lamp-room",
    });
  } finally {
    db.close();
  }
  return userDataDir;
}

test("a card's reply and a line to a helper keep their last words and their paste", async () => {
  test.setTimeout(120_000);
  let launched = await open({ userDataDir: seeded() });
  const reply = () => cardReply(launched.page).field;
  const pasted = () => cardReply(launched.page).row.getByRole("button", { name: /^Remove file/ });
  const line = async () => {
    const { page } = launched;
    const key = await page.evaluate(async (id) => (await window.heygm.tasks.detail(id)).key, TASK);
    await expandDock(page, "now");
    await pressRow(page, key);
    await showTabByKeys(page, "crewmate");
    return crewComposer(crewmateView(page, TASK));
  };
  try {
    await showCard(launched.page, CARD);
    await pasteText(reply(), LONG);
    await expect(pasted()).toHaveCount(1);
    // Closed at once: no pause in the typing sends the words to the first mate's computer first.
    await reply().fill("After the morning tide");
    launched = await closeAndOpen(launched);
    await showCard(launched.page, CARD);
    await expect(reply()).toHaveValue("After the morning tide");
    await expect(pasted()).toHaveCount(1);

    await (await line()).fill("Keep the lamp yellow");
    launched = await closeAndOpen(launched);
    await expect(await line()).toHaveValue("Keep the lamp yellow");
  } finally {
    await launched.close();
  }
});

/** A game whose idea is told, opened at its step. */
async function givenGame(page: Page, change: PathChange): Promise<void> {
  await page.evaluate(async (change) => {
    const { repo } = await window.heygm.repos.setup({ kind: "init", name: "moth-post" });
    await window.heygm.game.start(repo.id, { name: "Moth Post", way: "idea" });
    await window.heygm.game.change(repo.id, { step: { id: "idea", to: "passed" }, ...change });
  }, change);
  await page.locator("[data-open-game-path]").click();
}

test("the boxes that make a game keep their words, and let them go once saved", async () => {
  test.setTimeout(180_000);
  let launched = await open();
  const box = (marker: string) => launched.page.locator(`[data-game-text="${marker}"]`);
  const start = () =>
    launched.page
      .locator("[data-game-go-on]")
      .getByRole("button", { name: m.gameStartOne() })
      .click();
  const openGame = () => launched.page.locator("[data-open-game-path]").click();
  const almostFun = () => launched.page.locator('[data-game-answer="change"]').check();
  try {
    await test.step("the idea of a new game", async () => {
      await start();
      await box("pitch").fill("A moth carries letters.");
      launched = await closeAndOpen(launched);
      await start();
      await expect(box("pitch")).toHaveValue("A moth carries letters.");
      await box("pitch").fill("");
      await launched.page.keyboard.press("Escape");
    });
    await test.step("a small change", async () => {
      await givenGame(launched.page, {
        set: { engine: { kind: "none" } },
        played: { step: "prototype", how: "elsewhere" },
      });
      await almostFun();
      await box("small-change").fill("Slow the moth down near a lamp");
      launched = await closeAndOpen(launched);
      await openGame();
      await almostFun();
      await expect(box("small-change")).toHaveValue("Slow the moth down near a lamp");
    });
    await test.step("what players said, gone from the box once it is saved", async () => {
      await launched.page.evaluate(async () => {
        const [game] = await window.heygm.game.list();
        if (game)
          await window.heygm.game.change(game.repoId, { step: { id: "demo", to: "active" } });
      });
      launched = await closeAndOpen(launched);
      await openGame();
      await launched.page.locator('[data-game-step="demo"]').click();
      await box("demo").fill("Two got stuck at the lamp.");
      launched = await closeAndOpen(launched);
      await openGame();
      await launched.page.locator('[data-game-step="demo"]').click();
      await expect(box("demo")).toHaveValue("Two got stuck at the lamp.");
      await launched.page.locator("[data-game-save-demo]").click();
      await launched.page.locator("[data-game-notes-more] > summary").click();
      await expect(box("players")).toHaveValue("");
    });
  } finally {
    await launched.close();
  }
});

test("a question's own words and a job not saved yet are still there", async () => {
  test.setTimeout(150_000);
  let launched = await open();
  const box = (marker: string) => launched.page.locator(`[data-game-text="${marker}"]`);
  const until = async (id: string) => {
    const { page } = launched;
    const path = page.locator("[data-game-path]");
    while (!(await page.locator(`[data-game-path$="/${id}"]`).isVisible())) {
      const now = await path.getAttribute("data-game-path");
      await page.locator("[data-game-skip]").click();
      await expect(path).not.toHaveAttribute("data-game-path", now ?? "");
    }
  };
  const questions = async () => {
    await launched.page.locator('[data-game-step="idea"]').click();
    await launched.page.locator("[data-game-more-questions]").click();
  };
  const jobs = async () => {
    await launched.page.getByRole("button", { name: "Settings", exact: true }).click();
    await openSettingsPlace(launched.page, "jobs");
    await launched.page.locator("[data-automation-new]").click();
    return launched.page.locator("#automation-prompt");
  };
  try {
    await test.step("the answer, ready to go on with, and saved once by Continue", async () => {
      await givenGame(launched.page, {});
      await questions();
      await until("genre");
      await launched.page.locator("[data-own-describe]").click();
      await box("own").fill("A quiet delivery game");
      launched = await closeAndOpen(launched);
      await launched.page.locator("[data-open-game-path]").click();
      await questions();
      await until("genre");
      await expect(box("own")).toHaveValue("A quiet delivery game");
      await launched.page.locator("[data-game-continue]").click();
      await until("promises");
      await box("promises").fill("The moth is always kind.");
      launched = await closeAndOpen(launched);
      await launched.page.locator("[data-open-game-path]").click();
      await questions();
      await until("promises");
      await expect(box("promises")).toHaveValue("The moth is always kind.");
      await launched.page.locator("[data-game-continue]").click();
      await expect
        .poll(() =>
          launched.page.evaluate(async () => {
            const [listed] = await window.heygm.game.list();
            const game = listed && (await window.heygm.game.open(listed.repoId));
            return [game?.journey.own.genre, game?.journey.answers.promises];
          }),
        )
        .toEqual(["A quiet delivery game", "The moth is always kind."]);
    });
    await test.step("a job", async () => {
      await (await jobs()).fill("Read what players said each morning");
      launched = await closeAndOpen(launched);
      await expect(await jobs()).toHaveValue("Read what players said each morning");
    });
  } finally {
    await launched.close();
  }
});
