import { join } from "node:path";
import { expect, type Locator, type Page, test } from "@playwright/test";
import { emoteMark } from "../../src/core/orchestrator/emoteMarks";
import { CardStore } from "../../src/core/storage/cardStore";
import { openDatabase } from "../../src/core/storage/db";
import { activityPanelNothing } from "../../src/panels/activity/messages.generated";
import { wordName, wordText } from "../../src/shared/heygmWords";
import * as m from "../../src/shared/i18n/messages.generated";
import { scratchDir } from "../helpers/scratchDirs";
import { cardBody, cardBodySelector, panelBody } from "./frames";
import { askFirstmate, mateBubble } from "./lastTurn";
import { launchApp } from "./launch";
import { minimumWindowSize, resizeWindow, settled } from "./layout";
import type { Scenario } from "./mockProvider";
import { setThemeViaSettings } from "./theme";
import { pressKey, runFromSearch, typeInto } from "./windowKeys";

/**
 * HeyGM's own words carry a line and say what they mean (docs/words.md).
 *
 * - Promised result: the GM's words, a card's page and Settings underline each
 *   word once, resting on one opens its meaning, the list holds every word and
 *   is found and read by keyboard, and its switch turns the lines off for good.
 * - Data: one card of the GM's; the scripted GM answers once.
 * - Completion signal: the highlight's own ranges and the open word card.
 * - Platform prerequisites: none beyond the hermetic launcher.
 * - Shared resources: none; its own userData and HOME.
 */
const ASK = "Who draws my hero?";
const REPLY = "The art guy draws your hero, then the coding guy adds it. The art guy starts now.";
const CARD = "Your hero is next";
const shots = process.env.HEYGM_WORDS_SHOTS;

const handsOver: Scenario =
  () =>
  ({ isFirstmate, wantsStream, latestUserTail, hasToolResults }) =>
    isFirstmate && wantsStream && latestUserTail.includes(ASK) && !hasToolResults
      ? { text: `${REPLY}\n${emoteMark("salute")}` }
      : undefined;

/** One card of the GM's: a word a game has too, and a word in a button, get no line. */
function seedCard(userDataDir: string): void {
  const db = openDatabase(userDataDir);
  new CardStore(db).upsert({
    id: "card-fm-hero",
    author: "firstmate",
    meta: "firstmate",
    priority: 20,
    title: CARD,
    body:
      "<p>The art guy draws in a working copy. Your player earns a skill and a token.</p>" +
      "<p>The art guy can start now. <button>Ask the coding guy</button></p>",
    status: "ready",
    createdAt: Date.now(),
    actions: [{ id: "start", label: "Start", variant: "primary", default: true }],
  });
  db.close();
}

type Line = { text: string; x: number; y: number };

/** The words with a line under them, and the middle of each, in the page `root` stands in. */
function lines(root: Locator): Promise<Line[]> {
  return root.evaluate(() =>
    [...(CSS.highlights.get("inf-word") ?? [])].map((held) => {
      const range = held as Range;
      const box = range.getBoundingClientRect();
      return { text: range.toString(), x: box.x + box.width / 2, y: box.y + box.height / 2 };
    }),
  );
}
const words = async (root: Locator) => (await lines(root)).map(({ text }) => text);

async function lineOf(root: Locator, text: string): Promise<Line> {
  await expect.poll(() => words(root)).toContain(text);
  const held = await settled(root.page(), () => lines(root));
  const line = held.find((one) => one.text === text);
  if (!line) throw new Error(`No line under ${text}`);
  return line;
}

const shoot = async (page: Page, name: string) => {
  if (shots) await page.screenshot({ path: join(shots, `${name}.png`) });
};

// Dark talks in the studio's side place; light in the studio that keeps everything open.
for (const theme of ["dark", "light"] as const) {
  const quiet = theme === "dark";
  test(`words say what they mean in chat, cards and Settings, ${theme}`, async () => {
    test.setTimeout(120_000);
    const userDataDir = scratchDir("heygm-words-");
    seedCard(userDataDir);
    const { page, app, close } = await launchApp({
      userDataDir,
      withMockProvider: true,
      ...(quiet ? { lists: "new-profile" as const } : {}),
      scenarios: [handsOver],
    });
    const card = page.locator("[data-word-card]");
    const reply = quiet
      ? page.locator("[data-side-chat] [data-conversation-round]").last()
      : mateBubble(page);
    const body = page.locator("body");
    const away = () => page.mouse.move(2, 2);
    try {
      await setThemeViaSettings(page, theme);
      if (quiet) {
        // A question on the stage puts the message box away; Panels brings the chat back.
        await page.getByRole("button", { name: m.shellSidePanels(), exact: true }).click();
        await expect(panelBody(page, "activity").getByText(activityPanelNothing())).toBeVisible();
        await page.locator('[data-side-tab="chat"]').click();
      }
      await askFirstmate(page, ASK);

      // A card's page: the first of each, no word a game has too, none in a button.
      const page_ = cardBody(page, CARD).locator("body");
      await expect.poll(() => words(page_)).toEqual(["art guy", "working copy"]);
      const frame = await page.locator(cardBodySelector(CARD)).boundingBox();
      if (!frame) throw new Error("The card has no page");
      const copy = await lineOf(page_, "working copy");
      await page.mouse.move(frame.x + copy.x, frame.y + copy.y);
      await expect(card).toContainText(wordText("workingCopy"));
      await shoot(page, `${theme}-card`);
      await away();
      await expect(card).toHaveCount(0);

      // The GM's words in the talk: once, though it says "art guy" twice.
      await expect(reply).toBeVisible();
      const said = await lineOf(body, "coding guy");
      await page.mouse.move(said.x, said.y);
      await expect(card).toContainText(wordText("code"));
      await shoot(page, `${theme}-chat`);
      await page.keyboard.press("Escape");
      await expect(card).toHaveCount(0);
      await expect(reply).toBeVisible();
      expect((await words(body)).filter((word) => word === "art guy")).toHaveLength(1);

      // Every word's card leads to the list, open at that word.
      await away();
      await page.mouse.move(said.x, said.y);
      await card.getByRole("button", { name: m.wordsSeeAll() }).click();
      const list = page.getByRole("dialog", { name: m.wordsTitle() });
      await expect(list.locator('[data-word="code"][data-at]')).toBeInViewport();
      await shoot(page, `${theme}-list`);
      await page.keyboard.press("Escape");
      await expect(list).toHaveCount(0);

      // Settings underlines the words a game has too.
      await page.getByRole("button", { name: "Settings", exact: true }).click();
      await page.getByRole("tab", { name: "Runbooks", exact: true }).click();
      const rigor = await lineOf(body, "Rigor");
      await page.mouse.click(rigor.x, rigor.y);
      await expect(card).toContainText(wordText("rigor"));
      await shoot(page, `${theme}-settings`);
      await page.keyboard.press("Escape");
      await expect(card).toHaveCount(0);
      await expect(page.getByRole("tab", { name: "Runbooks", exact: true })).toBeVisible();
      await page.keyboard.press("Escape");

      // The list alone, by keyboard, in the smallest window: search, no match, and the switch.
      await resizeWindow(app, page, await minimumWindowSize(app));
      await runFromSearch(app, page, "words.open");
      const search = list.getByRole("searchbox", { name: m.wordsSearch() });
      await expect(search).toBeFocused();
      await typeInto(search, "animation");
      await expect(list.locator("dt")).toHaveText([wordName("animation")]);
      await typeInto(search, "zzz");
      await expect(list.getByRole("status")).toHaveText(m.wordsNone({ search: "animationzzz" }));
      await search.fill("");
      await shoot(page, `${theme}-small`);
      const underline = list.getByRole("switch", { name: m.wordsUnderline() });
      await pressKey(underline, "Space");
      await expect(underline).not.toBeChecked();
      await expect.poll(() => words(body)).toEqual([]);
      await expect.poll(() => words(page_)).toEqual([]);
      await page.reload();
      // The side place starts closed; the strip above the message box is always there.
      if (!quiet) await expect(reply).toBeVisible();
      await expect.poll(() => words(page_)).toEqual([]);
      await runFromSearch(app, page, "words.open");
      await expect(underline).not.toBeChecked();
      await underline.click();
      await list.getByRole("button", { name: m.wordsClose() }).click();
      await expect(list).toHaveCount(0);
      await expect.poll(() => words(page_)).toEqual(["art guy", "working copy"]);
    } finally {
      await close();
    }
  });
}
