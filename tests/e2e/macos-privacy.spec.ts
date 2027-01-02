import { join } from "node:path";
import { expect, test } from "@playwright/test";
import { PRIVACY_WORDS } from "../../src/core/privacy/appDataWatch";
import { standInPrivacyLog, standInRecorderLog } from "../helpers/privacyLogStandIn";
import { launchApp } from "./launch";
import { expandDock, restOnRow, rowSummary, taskFact } from "./rails";
import { studioRoster } from "./studioRoster";
import { MAC_ONLY_TAG } from "./tags";

/**
 * Direction A (the person chose "Build A: fewer searches,
 * explain and record"): when a helper's search makes macOS ask about
 * other apps' data, the task shows it waits on macOS until the question
 * is answered, and its record keeps both lines (docs/macos-privacy.md).
 *
 * Data: one live helper with its working copy, and macOS's own privacy
 * log lines from a real whole-disk search, printed by a stand-in log
 * reader from inside that working copy. The completion signal is the
 * task's Now line. It needs macOS's own `ps` and `lsof`, which find the
 * task; it shares nothing with another journey.
 */
test.skip(process.platform !== "darwin", "the privacy log and the dialog are macOS's");

test("a helper's search that macOS asks about shows the task waiting on macOS, then its answer", {
  tag: MAC_ONLY_TAG,
}, async () => {
  const fixture = await studioRoster(1, {
    idPrefix: "privacy-studio",
    title: () => "Find the retained archive",
    note: () => "Searching for the retained archive.",
  });
  const log = standInPrivacyLog();
  const app = await launchApp({
    ...fixture,
    withMockProvider: true,
    env: { ...fixture.env, HEYGM_PRIVACY_LOG: log.program },
  });
  try {
    const { page } = app;
    const board = await page.evaluate(() => window.heygm.tasks.board());
    const task = board.tasks.find((row) => row.id === "privacy-studio-0");
    if (!task) throw new Error("The seeded helper's task is missing");
    await expandDock(page, "now");

    await test.step("macOS asks: the task waits on macOS", async () => {
      await log.ask(join(fixture.userDataDir, "studio", "0"));
      await restOnRow(page, task.key);
      const summary = rowSummary(page).locator("[data-studio-summary]");
      await expect(taskFact(summary, "now")).toHaveText(PRIVACY_WORDS.waiting);
    });

    await test.step("the person answers: the task says so and goes on", async () => {
      await log.answer("refused");
      // The summary the pointer rests on follows the task's record.
      const summary = rowSummary(page).locator("[data-studio-summary]");
      await expect(taskFact(summary, "now")).toHaveText(PRIVACY_WORDS.answered.refused);
      const detail = await page.evaluate((id) => window.heygm.tasks.detail(id), "privacy-studio-0");
      const lines = detail.events.map((event: { text: string }) => event.text);
      expect(lines).toEqual(
        expect.arrayContaining([PRIVACY_WORDS.waiting, PRIVACY_WORDS.answered.refused]),
      );
    });
  } finally {
    await app.close();
  }
});

/**
 * "the app names it and stops it at once". A program in a
 * helper's working copy opens the microphone on the app's permission, by
 * made-up lines of macOS's log, since a real one needs a real microphone.
 * The program is real, and so is its end.
 */
test("a helper's program that opens the microphone is stopped and named on its task", {
  tag: MAC_ONLY_TAG,
}, async () => {
  const fixture = await studioRoster(1, {
    idPrefix: "recorder-studio",
    title: () => "Cut the interview",
    note: () => "Cutting the interview.",
  });
  const log = standInRecorderLog();
  const app = await launchApp({
    ...fixture,
    withMockProvider: true,
    env: { ...fixture.env, HEYGM_PRIVACY_LOG: log.program },
  });
  try {
    const { page } = app;
    await log.record(join(fixture.userDataDir, "studio", "0"));
    await expect.poll(() => log.ended()).toBe("137");
    await expect
      .poll(async () => {
        const detail = await page.evaluate(
          (id) => window.heygm.tasks.detail(id),
          "recorder-studio-0",
        );
        return detail.events.map((event: { text: string }) => event.text);
      })
      .toContain("HeyGM stopped recorder: it tried to use the microphone");
  } finally {
    await app.close();
  }
});
