import { join } from "node:path";
import { expect, type Locator, type Page, test } from "@playwright/test";
import { emoteMark } from "../../src/core/orchestrator/emoteMarks";
import { CardStore } from "../../src/core/storage/cardStore";
import { openDatabase } from "../../src/core/storage/db";
import type { CardAnswer } from "../../src/shared/cards";
import { wordName, wordText } from "../../src/shared/heygmWords";
import * as m from "../../src/shared/i18n/messages.generated";
import { scratchDir } from "../helpers/scratchDirs";
import { cardBody, cardBodySelector, panelBody } from "./frames";
import { askFirstmate, conversation, mateBubble } from "./lastTurn";
import { launchApp } from "./launch";
import { minimumWindowSize, resizeWindow, settled } from "./layout";
import type { Scenario } from "./mockProvider";
import { readSavedData } from "./savedData";
import { openSettingsPlace, settingsPanel } from "./settingsPlaces";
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

/** A word a game has too, and a word in a button or a choice, get no line. */
const HERO_BODY =
  "<p>The art guy draws in a working copy. Your player earns a skill and a token.</p>" +
  "<p>The art guy can start now. <button>Ask the coding guy</button> " +
  '<label><input type="checkbox" name="sound"> Ask the sound guy too</label></p>';

/** One card of the GM's. */
function seedCard(userDataDir: string, body = HERO_BODY): void {
  const db = openDatabase(userDataDir);
  new CardStore(db).upsert({
    id: "card-fm-hero",
    author: "firstmate",
    meta: "firstmate",
    priority: 20,
    title: CARD,
    body,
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
        await expect(panelBody(page, "activity").getByText("Nothing here yet.")).toBeVisible();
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

      // A press on a word in the GM's line under the board opens the conversation, and no word's card.
      if (!quiet) {
        await away();
        const again = await lineOf(body, "coding guy");
        await page.mouse.move(again.x, again.y);
        await page.mouse.click(again.x, again.y);
        await expect(conversation(page)).toBeVisible();
        await expect.poll(() => words(conversation(page))).toContain("coding guy");
        await expect(card).toHaveCount(0);
        await runFromSearch(app, page, "firstmate.reply");
        await page.keyboard.press("Escape");
        await expect(mateBubble(page)).toBeVisible();
      }

      // Settings underlines the words a game has too.
      await page.getByRole("button", { name: "Settings", exact: true }).click();
      await openSettingsPlace(page, "guides");
      const rigor = await lineOf(body, "Rigor");
      await page.mouse.click(rigor.x, rigor.y);
      await expect(card).toContainText(wordText("rigor"));
      await shoot(page, `${theme}-settings`);
      await page.keyboard.press("Escape");
      await expect(card).toHaveCount(0);
      await expect(settingsPanel(page, "guides")).toBeVisible();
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

/**
 * The lines share one page script with a card's questions, so a card that has
 * both still takes every kind of answer (docs/words.md).
 *
 * - Promised result: a pick, a ticked box and a dropdown's choice reach the
 *   window under their own words, from a card whose text has lines.
 * - Data: one card of the GM's with three questions.
 * - Completion signal: the answers saved with the card.
 * - Platform prerequisites: none beyond the hermetic launcher.
 * - Shared resources: none; its own userData and HOME.
 */
test("a card with explained words still sends every answer", async () => {
  const userDataDir = scratchDir("heygm-words-answers-");
  seedCard(
    userDataDir,
    "<p>The art guy draws in a working copy.</p>" +
      "<fieldset data-inf-options-only><legend>Look</legend>" +
      '<label><input type="radio" name="look" value="pixel"> Pixel art</label>' +
      '<label><input type="radio" name="look" value="ink"> Ink lines</label></fieldset>' +
      '<label><input type="checkbox" name="sound" value="yes"> Ask the sound guy too</label>' +
      '<label>Size <select name="size"><option value="">Pick one</option>' +
      '<option value="small">Small hero</option><option value="big">Big hero</option></select></label>',
  );
  const { page, close } = await launchApp({
    userDataDir,
    withMockProvider: true,
    lists: "new-profile",
  });
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  try {
    const frame = cardBody(page, CARD);
    await expect.poll(() => words(frame.locator("body"))).toEqual(["art guy", "working copy"]);
    for (const choice of ['[name="look"][value="ink"]', '[name="sound"]'])
      await frame.locator(choice).evaluate((control: HTMLInputElement) => control.click());
    await frame.locator('select[name="size"]').evaluate((list: HTMLSelectElement) => {
      list.value = "big";
      list.dispatchEvent(new Event("change", { bubbles: true }));
    });
    await page.getByRole("button", { name: "Start", exact: true }).click();
    const answers = () =>
      readSavedData(
        userDataDir,
        (db) =>
          db.prepare("SELECT answers_json FROM cards WHERE id = 'card-fm-hero'").pluck().get() as
            | string
            | null,
      );
    await expect.poll(answers).not.toBeNull();
    const sent = JSON.parse(answers() ?? "[]") as CardAnswer[];
    expect(sent.map(({ name, labels }) => [name, labels])).toEqual([
      ["look", ["Ink lines"]],
      ["sound", ["Ask the sound guy too"]],
      ["size", ["Big hero"]],
    ]);
    expect(errors).toEqual([]);
  } finally {
    await close();
  }
});
