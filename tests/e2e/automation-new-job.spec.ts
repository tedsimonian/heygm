import { expect, type Page, test } from "@playwright/test";
import * as m from "../../src/shared/i18n/messages.generated";
import { launchApp } from "./launch";
import { settingsSection } from "./settings";
import { openSettingsPlace } from "./settingsPlaces";
import { focusOn, pressKey, typeInto } from "./windowKeys";

/**
 * A new job in Settings, Automatic jobs, by keys (docs/automation.md, "The
 * automation's page").
 *
 * - Promised result: a refused press puts the keyboard on what is missing;
 *   words not saved are still there after Escape left Settings; a job that
 *   runs once takes its day from HeyGM's own small month; turned on, the
 *   keyboard is on the job in the list.
 * - Data: none; the job is made here.
 * - Completion signal: the field's words, the picked day and the job's row.
 * - Platform prerequisites: none beyond the hermetic launcher.
 * - Shared resources: none; its own userData and HOME.
 */
const WORDS = "Walk the moth along the harbor wall and list each spot where it gets stuck.";

async function openJobs(page: Page) {
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await openSettingsPlace(page, "jobs");
  return settingsSection(page, "automation");
}

test("a new job keeps its words, says what is missing, and picks a day by keys", async () => {
  const { page, close } = await launchApp();
  try {
    let tab = await openJobs(page);
    const add = tab.locator("[data-automation-new]");
    const words = tab.locator("#automation-prompt");
    await pressKey(add, "Enter");

    await test.step("a refused press goes to the empty box", async () => {
      await pressKey(tab.locator("[data-automation-enable]"), "Enter");
      await expect(tab.getByRole("alert")).toHaveText(m.settingsAutomationWritePrompt());
      await expect(words).toBeFocused();
    });

    await test.step("Escape leaves Settings, and the words are still there", async () => {
      await focusOn(words);
      await typeInto(words, WORDS);
      await expect(tab.getByRole("alert")).toHaveCount(0);
      // Starting clean is offered at once, not only after coming back.
      await expect(tab.locator("[data-automation-discard]")).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(tab).toHaveCount(0);
      tab = await openJobs(page);
      await expect(add).toHaveText(m.settingsAutomationGoOn());
      await pressKey(add, "Enter");
      await expect(words).toHaveValue(WORDS);
    });

    await test.step("once asks for a day, and the arrows and Enter pick it", async () => {
      await tab.locator("#automation-when").selectOption("once");
      await pressKey(tab.locator("[data-automation-enable]"), "Enter");
      const day = tab.locator("[data-day-open]");
      await expect(day).toBeFocused();
      await page.keyboard.press("Enter");
      const held = tab.locator("[data-day]:focus");
      await expect(held).toHaveCount(1);
      const today = await held.getAttribute("data-day");
      // Escape closes the month alone.
      await page.keyboard.press("Escape");
      await expect(tab.getByRole("dialog")).toHaveCount(0);
      await expect(day).toBeFocused();
      await page.keyboard.press("Enter");
      await expect(held).toHaveCount(1);
      await page.keyboard.press("Enter");
      // The first minute of today has passed: the page says so and goes to the time.
      const time = tab.getByLabel(m.settingsAutomationTimeOfDay(), { exact: true });
      await time.fill("00:00");
      await pressKey(tab.locator("[data-automation-enable]"), "Enter");
      await expect(tab.getByRole("alert")).toHaveText(m.settingsAutomationPassed());
      await expect(time).toBeFocused();
      await pressKey(day, "Enter");
      await expect(held).toHaveCount(1);
      await page.keyboard.press("PageDown");
      await page.keyboard.press("ArrowRight");
      await expect(held).not.toHaveAttribute("data-day", today ?? "");
      await page.keyboard.press("Enter");
      await expect(tab.getByRole("dialog")).toHaveCount(0);
      await expect(day).toBeFocused();
      await expect(day).toHaveText(/\d/);
    });

    await test.step("turned on, it is in the list and nothing is left to go on with", async () => {
      await pressKey(tab.locator("[data-automation-enable]"), "Enter");
      await pressKey(tab.locator("[data-automation-turn-on]"), "Enter");
      const row = tab.locator("[data-automation-row]");
      await expect(row).toContainText(WORDS.slice(0, 20));
      await expect(row.getByRole("button")).toBeFocused();
      await expect(row.getByRole("switch")).toBeChecked();
      await expect(add).toHaveText(m.settingsAutomationNew());
    });

    await test.step("a change left behind on a saved job shows in the list", async () => {
      const row = tab.locator("[data-automation-row]");
      await expect(row).not.toContainText(m.settingsAutomationUnsaved());
      await pressKey(row.getByRole("button"), "Enter");
      await focusOn(words);
      await typeInto(words, " And the music.");
      await pressKey(tab.locator("[data-automation-back]"), "Enter");
      await expect(row).toContainText(m.settingsAutomationUnsaved());
    });
  } finally {
    await close();
  }
});
