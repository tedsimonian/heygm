import { writeFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { renderWake } from "../../src/core/orchestrator/wakes";
import { GM_PERSONA } from "../../src/core/pi/piResources";
import { launchClaudeStudio } from "./claudeStudio";
import type { LaunchedApp } from "./launch";
import { CLAUDE_HELPER_MARKER, MOCK_COMPLETION_TEXT, SPAWN_PROMPT_MARKER } from "./mockProvider";
import { reportLine, taskKey } from "./rails";

/**
 * A helper the host cannot watch that stops with no card up reaches the
 * GM at once (from the person's words "make this missed
 * escalation structurally impossible", 2026-10-18). A Claude helper runs
 * its own background work, so the app cannot prove it stopped; its report
 * used to be left to the idle clock, which first woke the GM twenty
 * minutes later. Whatever the report says - a blocker only the person can
 * clear, in DOP-18's and an earlier task's cases - the app never reads its words, so
 * every report nothing holds now wakes the GM with them.
 *
 * The mock provider supplies the models' words; the report, its sort and the
 * wake are the app's own.
 */

const TITLE = `write a short status note ${CLAUDE_HELPER_MARKER}`;

let launched: LaunchedApp;

/** Every string in a request body that carries `needle`: the served text, unescaped. */
function servedTexts(body: string, needle: string): string[] {
  const found: string[] = [];
  const walk = (value: unknown): void => {
    if (typeof value === "string") {
      if (value.includes(needle)) found.push(value);
    } else if (Array.isArray(value)) value.forEach(walk);
    else if (value && typeof value === "object") Object.values(value).forEach(walk);
  };
  walk(JSON.parse(body));
  return found;
}

test.beforeAll(async () => {
  launched = await launchClaudeStudio();
});

test.afterAll(async () => {
  await launched.close();
});

test("a Claude helper that stops with no card up wakes the GM with its report", async () => {
  const { page, mockProvider } = launched;
  const input = page.getByRole("textbox", { name: "Task prompt" });
  await expect(input).toBeEnabled({ timeout: 30_000 });
  await input.click();
  await input.fill(`${SPAWN_PROMPT_MARKER} ${TITLE}`);
  await input.press("Enter");
  const key = await taskKey(page, TITLE);
  await expect(reportLine(page, key)).toBeVisible({ timeout: 45_000 });
  const task = await page.evaluate(
    async (title) =>
      (await window.heygm.tasks.board()).tasks.find((row) => row.title === title) ?? null,
    TITLE,
  );

  // The GM is served the report's own words, though no card is up.
  const wake = renderWake({
    facts: {
      kind: "report",
      task: { id: task?.id ?? "", title: TITLE },
      helper: task?.assignee ?? "",
      excerpt: MOCK_COMPLETION_TEXT,
      filed: [],
      cards: [],
    },
  });
  const served = () =>
    (mockProvider?.requestBodies() ?? [])
      .filter((body) => body.includes(GM_PERSONA))
      .flatMap((body) => servedTexts(body, wake));
  await expect.poll(() => served().length, { timeout: 45_000 }).toBeGreaterThan(0);
  expect(await page.evaluate(() => window.heygm.cards.list())).toEqual([]);
  writeFileSync(test.info().outputPath("gm-wake.txt"), `${served()[0] ?? ""}\n`);
});
