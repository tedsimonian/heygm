import { expect, test } from "@playwright/test";
import { CardStore } from "../../src/core/storage/cardStore";
import { openDatabase } from "../../src/core/storage/db";
import { scratchDir } from "../helpers/scratchDirs";
import { cardBody } from "./frames";
import { launchApp } from "./launch";
import { readSavedData } from "./savedData";
import { showCard } from "./stack";

/**
 * Questions a person answers by looking (docs/card-authoring.md, "Picture
 * options"): a press on an option's drawing picks it, and words typed under
 * the drawings go with it.
 */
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
