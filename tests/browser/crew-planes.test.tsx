import { SMALLEST_WINDOW } from "@shared/smallestWindow";
import { expect, test } from "vitest";
import { page } from "vitest/browser";
import { fakeBridge } from "./bridge";
import { crewOnTable, crewSummary, nearCrew, pointAtCrewmate } from "./crew";
import { seededHome, subscribed } from "./freshHome";
import { intersects, windowBox, within } from "./layout";
import { messageBox } from "./prompt";
import { openWindow } from "./window";

/**
 * A full table (docs/crew-stage.md, "The cartridge table"): at the smallest
 * window every crewmate is on it, shown or counted, the table stays inside the
 * window and clear of the message box, and pointing at one cartridge still
 * opens its summary whole inside the window.
 *
 * Data: 48 idle crew seeded on this computer through the core's own task
 * store, with a subscription connected.
 * Completion signal: the near crew canvas's `data-cartridges`, and the
 * summary naming the crewmate the pointer rests on.
 * Platform prerequisites: none; the page is sized to the smallest window.
 * Shared resources: none beyond the page this file draws its one window in.
 */

const CREW = 48;
/** The trays show this many of those who rest, and a number counts the others. */
const SHOWN = 16;

/** Where the crew's layer breaks the layout: past the window's edges, or over the message box. */
function tableLosses(): string[] {
  const layer = nearCrew().getBoundingClientRect();
  // The layer's first 118 of its 680 px are clear air over the mat, for a cartridge in flight.
  const air = (layer.height * 118) / 680;
  const table = new DOMRect(layer.left, layer.top + air, layer.width, layer.height - air);
  const box = messageBox();
  if (!box) return ["message box missing"];
  const losses = within(table, windowBox());
  if (intersects(table, box.getBoundingClientRect())) losses.push("covers the message box");
  return losses;
}

test(`at the smallest window ${CREW} crew all fit the stage above the prompt, and a crewmate can still be read`, async () => {
  const bridge = fakeBridge(subscribed(await seededHome({ crew: CREW })));
  // The core booted on the seed counts every crewmate idle, none restarted.
  expect((await bridge.api.crew.counts()).idle).toBe(CREW);
  await page.viewport(SMALLEST_WINDOW.width, SMALLEST_WINDOW.height);
  await openWindow(bridge);
  await expect.poll(crewOnTable).toBe(CREW);
  await expect.poll(() => nearCrew().dataset.cartridgesAt?.split(" ").length).toBe(SHOWN);
  expect(tableLosses()).toEqual([]);
  // Pointing at one opens its summary, whole inside the window. Read once it
  // has settled: the task record fills it in after it opens, and the next
  // frame places it again for its new size.
  const { id } = await pointAtCrewmate();
  await expect.poll(() => crewSummary()?.getAttribute("data-crew-summary")).toBe(id);
  await expect.element(crewSummary() as HTMLElement).toBeVisible();
  await expect
    .poll(() => {
      const summary = crewSummary();
      return summary ? within(summary.getBoundingClientRect(), windowBox()) : ["summary missing"];
    })
    .toEqual([]);
  expect([...new Set(bridge.unanswered)]).toEqual([]);
});
