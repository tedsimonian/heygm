import { expect, type Page, test } from "@playwright/test";
import { CardStore } from "../../src/core/storage/cardStore";
import { openDatabase } from "../../src/core/storage/db";
import { scratchDir } from "../helpers/scratchDirs";
import { launchApp } from "./launch";
import { shownCard, shownCardFrame } from "./stack";

/**
 * Words cut short to fit show whole in the app's own pop-up (docs/keyboard.md,
 * "Facts shown on rest"): in the window and in a card's page, by the
 * pointer's rest and by the keyboard, and never for words that fit.
 */
const GAME = "A small racing game with wet roads, night rain and one more lap to win";
const NOTE = "The quick brown fox jumps over the lazy dog beside the long river";
const STARTED = "A small racing game with wet…";
const shots = process.env.HEYGM_CUT_WORDS_SHOTS;
const label = (page: Page) => page.locator("[data-icon-label]:visible");

test("a long game name shows whole on rest, by pointer and by key", async () => {
  const { page, close } = await launchApp({ withMockProvider: true });
  try {
    await page.evaluate(async (name) => {
      const { repo } = await window.heygm.repos.setup({ kind: "init", name: "racing" });
      await window.heygm.game.start(repo.id, { name, way: "idea" });
      await window.heygm.game.change(repo.id, { step: { id: "idea", to: "passed" } });
    }, GAME);
    await page.locator("[data-open-game-path]").click();
    await expect(page.locator("[data-game-which]")).toContainText(GAME);
    await page.keyboard.press("Escape");
    const game = page.locator("[data-game-go-on]").getByRole("button", { name: GAME }).first();
    const name = game.getByText(GAME);
    await expect(name).toBeVisible();
    await name.hover();
    await expect(label(page)).toContainText(GAME);
    if (shots) await page.screenshot({ path: `${shots}/home.png` });
    await page.mouse.move(2, 2);
    await expect(label(page)).toHaveCount(0);
    for (let press = 0; press < 40; press += 1) {
      await page.keyboard.press("Tab");
      if (await game.evaluate((each) => each === document.activeElement)) break;
    }
    await expect(game).toBeFocused();
    await expect(label(page)).toContainText(GAME);
  } finally {
    await close();
  }
});

test("a name that is only the start of an idea shows the whole idea on the Roadmap", async () => {
  const { page, close } = await launchApp({ withMockProvider: true });
  try {
    await page.evaluate(
      async ([name, pitch]) => {
        const { repo } = await window.heygm.repos.setup({ kind: "init", name: "racing" });
        await window.heygm.game.start(repo.id, { name, way: "idea", pitch });
        await window.heygm.game.change(repo.id, {
          step: { id: "idea", to: "passed" },
        });
      },
      [STARTED, GAME] as const,
    );
    await page.locator("[data-open-game-path]").click();
    await page.locator("[data-game-which]").getByText(STARTED).hover();
    await expect(label(page)).toHaveText(GAME);
    if (shots) await page.screenshot({ path: `${shots}/roadmap.png` });
  } finally {
    await close();
  }
});

test("a card's page shows its cut words whole too", async () => {
  const userDataDir = scratchDir("heygm-cut-words-");
  const db = openDatabase(userDataDir);
  new CardStore(db).upsert({
    id: "cut",
    meta: "",
    status: "ready",
    author: "gm",
    priority: 10,
    createdAt: Date.now(),
    title: "Pick a line",
    body: `<p style="width:160px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${NOTE}</p><p>It fits.</p>`,
    actions: [{ id: "ok", label: "Nice", variant: "primary", default: true }],
  });
  db.close();
  const { page, close } = await launchApp({ withMockProvider: true, userDataDir });
  try {
    await expect(shownCard(page, "Pick a line")).toBeVisible();
    const body = shownCardFrame(page);
    const drawn = body.locator("[data-gm-private-label]:visible");
    // e2e-frame-actions: native -- The pointer resting on the words is what this test is about.
    await body.getByText(NOTE).first().hover();
    await expect(drawn).toHaveText(NOTE);
    if (shots) await page.screenshot({ path: `${shots}/card.png` });
    // e2e-frame-actions: native -- The pointer resting on the words is what this test is about.
    await body.getByText("It fits.").hover();
    await expect(drawn).toHaveCount(0);
  } finally {
    await close();
  }
});
