import { expect, test } from "@playwright/test";
import { type LaunchedApp, launchApp } from "./launch";
import { SPAWN_PROMPT_MARKER } from "./mockProvider";
import { promptInput } from "./prompt";
import { activityFrame, reportLine, startedLine, taskKey } from "./rails";
import { waitForGmIdle } from "./studio";

/**
 * S7c acceptance (person call C7 A, heuristics only): a helper's report
 * is sorted by the whose-turn rule in the host, not by a second model.
 *
 * What that must look like from the person's chair: the report is ONE
 * quiet feed line - the retired triage session used to paraphrase every
 * report a few seconds later, which is two lines about one event - no card
 * is raised for it, and none of the machinery names itself anywhere. The
 * mock helper stops with nothing running, so the rule's answer is
 * "nobody's turn": the GM hears the report's own words, acts if it
 * must, and the app returns to idle.
 */

let launched: LaunchedApp;

test.beforeAll(async () => {
  launched = await launchApp({ withMockProvider: true });
});

test.afterAll(async () => {
  await launched.close();
});

test("a report is one quiet feed line, sorted in code, with no card and no second voice", async () => {
  const { page } = launched;
  const input = promptInput(page);
  await input.click();
  await input.fill(`${SPAWN_PROMPT_MARKER} write a short status note`);
  await input.press("Enter");
  const key = await taskKey(page, "write a short status note");
  await expect(startedLine(page, key)).toBeVisible({ timeout: 30_000 });
  await expect(reportLine(page, key)).toBeVisible({ timeout: 30_000 });
  await waitForGmIdle(page, 20_000);

  // Exactly one line about that report: no paraphrase of it follows.
  const lines = await page.evaluate(() => window.heygm.feed.recent());
  expect(lines.filter((line) => line.taskKey === key && line.event === "report")).toHaveLength(1);

  // The report earned no card, and the task is still the helper's to
  // resume - a report is not a close (WI-11).
  const cards = await page.evaluate(() => window.heygm.cards.list());
  expect(cards).toEqual([]);
  const board = await page.evaluate(() => window.heygm.tasks.board());
  expect(board.tasks.some((task) => task.status === "active")).toBe(true);

  // None of the machinery names itself: the word reaches no surface.
  // biome-ignore lint/plugin/e2e-text-lookup: a retired machinery word must reach no surface; the word is the subject.
  await expect(page.getByText(/supervision/i)).toHaveCount(0);
  await expect(activityFrame(page).getByText(/supervision/i)).toHaveCount(0);
});
