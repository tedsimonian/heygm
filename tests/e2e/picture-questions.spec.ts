import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import * as m from "@shared/i18n/messages.generated";
import { CardStore } from "../../src/core/storage/cardStore";
import { openDatabase } from "../../src/core/storage/db";
import { scratchDir } from "../helpers/scratchDirs";
import { cardBody } from "./frames";
import { launchApp } from "./launch";
import { minimumWindowSize, resizeWindow } from "./layout";
import { PASTE_PICTURE_PNG_BASE64 } from "./prompt";
import { readSavedData } from "./savedData";
import { clickInBody, showCard } from "./stack";

/**
 * Questions a person answers by looking (docs/card-authoring.md, "Picture
 * options"): a press on an option's drawing picks it, and words typed under
 * the drawings go with it.
 */
const QUIET = "I like quiet games";
const WIND = "Only wind, no enemies";
const TITLE = "How should your mountain race play?";
const option = (value: string, words: string, mark = "") =>
  `<label><input type="radio" name="q1" value="${value}"${mark}><svg data-drawing viewBox="0 0 160 90"><rect width="160" height="90" fill="#7ab"/><use href="#car" x="60" y="40" width="40" height="40"/></svg>${words}</label>`;
const BODY = `<svg width="0" height="0"><defs><symbol id="car" viewBox="0 0 40 40"><rect y="15" width="40" height="15" fill="#c33"/></symbol></defs></svg>
<fieldset class="inf-picture-options" data-inf-options-only><legend>How does the car take a corner?</legend>${option("grip", "It grips and turns", " data-inf-recommended")}${option("slide", "The tail slides out")}${option("heavy", "Heavy and slow to turn")}<label>How fast is it?<textarea name="q1_words" rows="1"></textarea></label></fieldset>`;

test("a press on a drawing picks its option, and typed words go with it", async () => {
  const userDataDir = scratchDir("heygm-picture-questions-");
  const db = openDatabase(userDataDir);
  new CardStore(db).upsert({
    id: "first-questions",
    title: TITLE,
    author: "firstmate",
    priority: 50,
    meta: "firstmate",
    body: BODY,
    status: "ready",
    createdAt: Date.now(),
    actions: [
      { id: "suggestions", label: "Use your suggestions" },
      { id: "build", label: "Build it", default: true },
    ],
  });
  db.close();
  const launched = await launchApp({ userDataDir, withMockProvider: true });
  try {
    const { page } = launched;
    await showCard(page, TITLE);
    const frame = cardBody(page, TITLE);
    const tiles = frame.locator("label:has([data-drawing])");
    await expect(tiles).toHaveCount(3);

    // Side by side, each drawing as wide as its tile.
    const boxes = await tiles.evaluateAll((all) =>
      all.map((tile) => {
        const { top, width } = tile.getBoundingClientRect();
        return {
          top,
          inner: width - 2,
          drawn: tile.querySelector("[data-drawing]")?.getBoundingClientRect().width,
        };
      }),
    );
    expect(new Set(boxes.map((box) => Math.round(box.top))).size).toBe(1);
    for (const box of boxes) expect(box.drawn).toBeCloseTo(box.inner, 0);

    await tiles
      .nth(1)
      .locator("[data-drawing]")
      .evaluate((drawing) => drawing.dispatchEvent(new MouseEvent("click", { bubbles: true })));
    await expect(frame.locator('input[value="slide"]')).toBeChecked();
    await frame.locator('[name="q1_words"]').evaluate((field: HTMLTextAreaElement) => {
      field.value = "Like my old van";
      field.dispatchEvent(new Event("input", { bubbles: true }));
    });
    await page.getByRole("button", { name: "Build it" }).click();
    await expect
      .poll(
        () =>
          readSavedData(
            userDataDir,
            (db) =>
              db
                .prepare("SELECT answers_json AS sent FROM cards WHERE id = 'first-questions'")
                .get() as {
                sent: string | null;
              },
          ).sent,
      )
      .toMatch(/The tail slides out.*Like my old van/);
  } finally {
    await launched.close();
  }
});

const shots = process.env.HEYGM_GAME_PATH_SHOTS;
const picture = async (page: Page, name: string) => {
  if (shots) await page.screenshot({ path: join(shots, `${name}.png`) });
};

const EIGHT = [
  [
    "How does the moth move?",
    "It glides and drifts",
    "It flaps with each press",
    "It follows your mouse",
  ],
  ["What makes it hard?", "The wind pushes you", "Bats come close", "The lamp goes out"],
  [
    "What happens when you drop a letter?",
    "You fly back for it",
    "You lose a little time",
    "The night ends",
  ],
  ["What makes you play again?", "New streets open", "You beat your time", "New wings"],
  ["What do you keep for tomorrow?", "Your street map", "Your best night", "Letters you read"],
  ["How does the night look?", "Blue with warm windows", "Dark with one lamp", "Purple fog"],
  ["Where will you play it?", "In a browser", "On a phone", "On the TV"],
] as const;
const DRAWN = ["#26304f", "#417a55", "#6b4a2f"];
const BEFORE = "Pick what looks most like your game.";
const AFTER = "Next, I build the game from your picks.";
const eightQuestions = () =>
  `<svg width="0" height="0"><defs><symbol id="moth" viewBox="0 0 40 40"><path d="M20 20 4 6v22zM20 20 36 6v22z" fill="#ffb3a0"/><rect x="18" y="12" width="4" height="20" fill="#222"/></symbol></defs></svg><p>${BEFORE}</p>${EIGHT.map(
    ([question, ...options], q) =>
      `<fieldset class="inf-picture-options" data-inf-options-only><legend>${question}</legend>${options
        .map(
          (words, o) =>
            `<label><input type="radio" name="q${q + 1}" value="${"abc"[o]}"${o === 0 ? " data-inf-recommended" : ""}><svg data-drawing viewBox="0 0 160 90"><rect width="160" height="90" fill="${DRAWN[o]}"/><rect y="${60 + o * 8}" width="160" height="30" fill="#5a9e74"/><use href="#moth" x="${20 + o * 40}" y="${20 + q * 4}" width="40" height="40"/></svg>${words}</label>`,
        )
        .join(
          "",
        )}<label>More about this, or something else<textarea name="q${q + 1}_words" rows="1"></textarea></label></fieldset>`,
  ).join(
    "",
  )}<p><label>What would annoy you?<br>Suggestion: nothing that hurries you<br><textarea name="q8"></textarea></label></p><p>${AFTER}</p>`;

const NO_SPACE = "w".repeat(9_000);
const LONG = "I want the wind to feel soft, like a warm summer night, ".repeat(30).trim();

/** A card with eight questions, seven of them to answer by looking (docs/card-authoring.md, "One question at a time"). */
test("eight questions come one at a time, each with room for the person's own words", async () => {
  test.setTimeout(180_000);
  const userDataDir = scratchDir("heygm-eight-questions-");
  const give = join(userDataDir, "to-attach");
  mkdirSync(give);
  // e2e-fixture: input -- the picture the person attaches to a question.
  writeFileSync(join(give, "street.png"), Buffer.from(PASTE_PICTURE_PNG_BASE64, "base64"));
  const db = openDatabase(userDataDir);
  new CardStore(db).upsert({
    id: "eight-questions",
    title: "Eight questions about your game",
    author: "firstmate",
    priority: 50,
    meta: "firstmate",
    body: eightQuestions(),
    status: "ready",
    createdAt: Date.now(),
    actions: [
      { id: "suggestions", label: "Use your suggestions" },
      { id: "build", label: "Build it", default: true },
    ],
  });
  db.close();
  const launched = await launchApp({ userDataDir, withMockProvider: true });
  try {
    const { app, page } = launched;
    await showCard(page, "Eight questions about your game");
    const frame = cardBody(page, "Eight questions about your game");
    const onPage = (at: number | "all") =>
      expect(page.locator(`[data-card-page="${at}"]`)).toBeVisible();
    const use = page.locator("[data-card-page-use]");
    const words = page.locator('[data-game-text="card-words"]');
    const tile = (label: string) => frame.locator("label", { hasText: label });
    const back = page.locator("[data-card-page-back]");
    const build = page.getByRole("button", { name: "Build it" });

    await test.step("only the first question is there, and nothing can be built yet", async () => {
      await onPage(1);
      await expect(page.getByText(m.gameQuestionOf({ number: "1", total: "8" }))).toBeVisible();
      await expect(tile(EIGHT[0][1])).toBeVisible();
      await expect(tile(EIGHT[1][1])).toBeHidden();
      await expect(frame.locator('[name="q1_words"]')).toBeHidden();
      await expect(frame.getByText(BEFORE)).toBeVisible();
      await expect(frame.getByText(AFTER)).toBeHidden();
      await expect(build).toHaveCount(0);
      await expect(back).toHaveCount(0);
      await picture(page, "q1");
    });

    await test.step("the list of answers has the card's buttons, and its reply field one press deeper", async () => {
      const field = page.locator("[data-card-reply] textarea");
      await page.locator("[data-card-page-rest]").click();
      await onPage("all");
      await expect(build).toBeVisible();
      await expect(frame.getByText(AFTER)).toBeVisible();
      await expect(field).toHaveCount(0);
      await picture(page, "q-rest");
      await page.locator("[data-card-page-add]").click();
      await expect(field).toBeFocused();
      await clickInBody(frame.locator("[data-inf-page]").first());
      await onPage(1);
      await expect(field).toHaveCount(0);
    });

    await test.step("a pick names the button, which takes it and goes on", async () => {
      await clickInBody(tile(EIGHT[0][2]));
      await expect(use).toHaveText(m.cardPagesUse({ choice: EIGHT[0][2] }));
      await picture(page, "q1-picked");
      await use.click();
      await onPage(2);
      await expect(tile(EIGHT[1][1])).toBeVisible();
      await expect(frame.getByText(BEFORE)).toBeHidden();
    });

    await test.step("own words, a very long text and a picture stay with their question", async () => {
      await words.fill(WIND);
      await expect(use).toHaveText(m.cardPagesUseMine());
      await page
        .locator("[data-game-box]")
        .filter({ has: words })
        .locator("[data-game-files]")
        .setInputFiles(join(give, "street.png"));
      await expect(words).toHaveValue("Only wind, no enemies [street.png]");
      await picture(page, "q2-own");
      await use.click();
      await onPage(3);
      await expect(words).toHaveValue("");
      // Shift+Enter starts a line, and the question stays.
      await words.fill(WIND);
      await words.press("Shift+Enter");
      await words.pressSequentially(QUIET);
      await expect(words).toHaveValue(`${WIND}\n${QUIET}`);
      await onPage(3);
      // One word with no space wraps inside the box.
      await words.fill(NO_SPACE);
      expect(await words.evaluate((box) => box.scrollWidth - box.clientWidth)).toBeLessThanOrEqual(
        0,
      );
      await expect(use).toBeInViewport();
      await picture(page, "q3-one-word");
      await words.fill(LONG);
      await expect(use).toBeInViewport();
      await picture(page, "q3-long");
      await clickInBody(tile(EIGHT[2][3]));
      await expect(use).toHaveText(m.cardPagesUseBoth());
      await back.click();
      await onPage(2);
      await expect(words).toHaveValue("Only wind, no enemies [street.png]");
      await use.click();
      await expect(words).toHaveValue(LONG);
      await use.click();
      await onPage(4);
    });

    await test.step("help asks the GM about this very question, with the words typed so far", async () => {
      await words.fill(QUIET);
      await page.locator("[data-card-page-help]").click();
      await expect(page.getByText(m.cardPagesHelpSent())).toBeVisible();
      // Each ask goes once, also after the other one and after leaving the question.
      await page.locator("[data-card-page-new]").click();
      await expect(page.getByText(m.cardPagesNewSent())).toBeVisible();
      await expect(page.locator("[data-card-page-help]")).toBeDisabled();
      await back.click();
      await onPage(3);
      await use.click();
      await onPage(4);
      await expect(page.locator("[data-card-page-help]")).toBeDisabled();
      await expect(page.locator("[data-card-page-new]")).toBeDisabled();
      await picture(page, "q4-help");
      // The ask stands in the card's thread, and the question stays as it was beside it.
      const asked = page.getByText(m.cardPagesHelpAsk({ question: EIGHT[3][0] })).first();
      await expect(asked).toBeVisible();
      await expect(asked).toContainText(QUIET);
      await onPage(4);
      await expect(words).toHaveValue(QUIET);
      await words.fill("");
      // Untouched, the button takes the suggestion.
      await expect(use).toHaveText(m.cardPagesUse({ choice: EIGHT[3][1] }));
    });

    await test.step("by keys: a number picks, Enter goes on", async () => {
      await clickInBody(tile(EIGHT[3][3]));
      await page.keyboard.press("2");
      await expect(use).toHaveText(m.cardPagesUse({ choice: EIGHT[3][2] }));
      await page.keyboard.press("Enter");
      await onPage(5);
      await page.keyboard.press("3");
      await page.keyboard.press("Enter");
      await onPage(6);
    });

    await test.step("pick the rest for me shows every answer, and a press on one changes it", async () => {
      await page.locator("[data-card-page-rest]").click();
      await onPage("all");
      await expect(build).toBeVisible();
      const list = frame.locator("[data-inf-page]");
      await expect(list).toHaveCount(8);
      await expect(list.nth(1)).toContainText(WIND);
      await expect(tile(EIGHT[3][2])).toBeVisible();
      await expect(tile(EIGHT[3][3])).toBeHidden();
      await expect(tile(EIGHT[5][1])).toBeVisible();
      await picture(page, "q-all");
      await clickInBody(list.nth(5));
      await onPage(6);
      await clickInBody(tile(EIGHT[5][3]));
      await use.click();
      await onPage(7);
      await use.click();
      await onPage(8);
      await expect(words).toBeFocused();
      await words.fill("Loud sounds");
      await picture(page, "q8-words");
      await words.press("Enter");
      await onPage("all");
    });

    await test.step("a small window in light colors keeps every button in reach", async () => {
      await page.evaluate(() => window.heygm.settings.setAppearance({ theme: "light" }));
      await resizeWindow(app, page, await minimumWindowSize(app));
      await picture(page, "q-all-small");
      await clickInBody(frame.locator("[data-inf-page]").first());
      await onPage(1);
      await use.scrollIntoViewIfNeeded();
      await expect(use).toBeInViewport();
      await picture(page, "q1-small");
      await page.locator("[data-card-page-rest]").click();
      await onPage("all");
    });

    await build.click();
    const sent = () =>
      readSavedData(
        userDataDir,
        (db) =>
          db
            .prepare("SELECT answers_json AS sent FROM cards WHERE id = 'eight-questions'")
            .get() as { sent: string | null },
      ).sent;
    await expect.poll(sent).not.toBeNull();
    const answers = JSON.stringify(sent());
    for (const said of [EIGHT[0][2], WIND, LONG, EIGHT[5][3], "Loud sounds"])
      expect(answers).toContain(said);
  } finally {
    await launched.close();
  }
});
