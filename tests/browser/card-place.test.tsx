import { SMALLEST_WINDOW } from "@shared/smallestWindow";
import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { CARD_DRAG_MIN } from "../../src/renderer/src/cards/cardGeometry";
import { fakeBridge } from "./bridge";
import { seededHome } from "./freshHome";
import { intersects } from "./layout";
import { cardLeave, inShown, stageAtRest } from "./stack";
import { openWindow } from "./window";

/**
 * A card from a task that runs on another computer names where it runs in
 * its head, whatever the length of its task's title (FI3-1019; docs/helper.md,
 * "A card from there"): the title gives way, the place reads whole.
 */

// Longer than the narrowest card's head has room for, so there the title must give way.
const TITLE =
  "Hello-World answer only - read the README, report its first line, and say whether anything else in the project changed since yesterday";
const PLACE = "on Mac mini";
const CARD = "The README's first line is Hello World";

const readsWhole = (el: Element) => el.scrollWidth <= el.clientWidth + 1;

const shownHead = (selector: string) => inShown(`[data-card-head] ${selector}`);

test("a card from a task on another Mac names where it runs whole, however long its task's title", async () => {
  const bridge = fakeBridge(await seededHome({ title: TITLE, place: PLACE, card: CARD }));
  // The window reports the card it draws as seen whenever its page holds the
  // focus, which an earlier file in the same browser session can leave it holding.
  bridge.answer("inf:cards:seen-update", { ok: true });
  await openWindow(bridge);
  for (const size of [
    { width: 1200, height: 800 },
    SMALLEST_WINDOW,
    { ...SMALLEST_WINDOW, narrow: true },
  ]) {
    await page.viewport(size.width, size.height);
    if ("narrow" in size) {
      const layer = document.querySelector<HTMLElement>("[data-card-layer]");
      layer?.querySelector<HTMLElement>('[data-card-edge="right"]')?.focus();
      await userEvent.keyboard("{Home}");
      await expect.poll(() => layer?.getBoundingClientRect().width).toBeCloseTo(CARD_DRAG_MIN, 0);
      await stageAtRest();
    }
    await expect.element(page.getByRole("region", { name: CARD, exact: true })).toBeVisible();
    const place = shownHead("[data-card-place]");
    await expect.element(place).toHaveTextContent(PLACE);
    // Whole, but for the browser's rounding of a part of a pixel.
    await expect.element(place).toBeInViewport({ ratio: 0.99 });
    expect(readsWhole(place), `the place reads whole at ${size.width}x${size.height}`).toBe(true);
    const meta = shownHead("[data-card-meta]");
    // The work's name as the board keeps it, which ends a long one at a word.
    const name = meta.textContent ?? "";
    expect(name.endsWith("…")).toBe(true);
    expect(TITLE.startsWith(name.slice(0, -1))).toBe(true);
    if ("narrow" in size) expect(readsWhole(meta), "the title gives way").toBe(false);
    const box = place.getBoundingClientRect();
    expect(intersects(box, meta.getBoundingClientRect())).toBe(false);
    const close = cardLeave();
    expect(intersects(box, close.getBoundingClientRect())).toBe(false);
  }
  expect([...new Set(bridge.unanswered)]).toEqual([]);
});
