import { expect, test } from "vitest";
import { fakeBridge } from "./bridge";
import { seededHome, subscribed } from "./freshHome";
import { within } from "./layout";
import { pointAtHelper, studioSummary } from "./studio";
import { openSize, openWindow } from "./window";

/**
 * A person's report: on a task carrying several tags, the summary's Tags
 * line ran past the summary's right edge. The pop-up names no tags now (Ted,
 * 2 January 2027: "too programmy"); the job's own page does, and the title
 * and the helper's name stay inside the pop-up.
 *
 * Data: one idle helper on this computer whose task carries the six tags
 * from the report, seeded through the core's own task and tag writers, with
 * a subscription connected.
 * Completion signal: the summary naming the helper the pointer rests on,
 * with its title drawn.
 * Platform prerequisites: none; the page is the app's default window.
 * Shared resources: none beyond the page this file draws its one window in.
 */

/** The tags in the report's picture, longer together than the summary is wide. */
const TAGS = ["Bug", "Enhancement", "Refactor", "Reliability", "Security", "Test system"];

/** The box the words themselves are drawn in, which a cell's own box does not bound. */
function wordsBox(el: Element): DOMRect {
  const range = document.createRange();
  range.selectNodeContents(el);
  return range.getBoundingClientRect();
}

test("a job with six tags names none on its pop-up, whose words stay inside its edge", async () => {
  const bridge = fakeBridge(subscribed(await seededHome({ tags: TAGS })));
  await openSize();
  await openWindow(bridge);
  const { id } = await pointAtHelper();
  await expect.poll(() => studioSummary()?.getAttribute("data-studio-summary")).toBe(id);
  const summary = studioSummary() as HTMLElement;
  const title = summary.querySelector<HTMLElement>('[data-task-fact="task"]');
  const how = summary.querySelector<HTMLElement>('[data-task-fact="status"]')?.parentElement;
  for (const line of [title, how]) {
    expect(line?.textContent).toBeTruthy();
    expect(within(wordsBox(line as HTMLElement), summary.getBoundingClientRect())).toEqual([]);
  }
  for (const tag of TAGS) expect(summary.textContent).not.toContain(tag);
  expect([...new Set(bridge.unanswered)]).toEqual([]);
});
