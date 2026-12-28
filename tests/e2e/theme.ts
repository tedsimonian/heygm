import { expect, type Page } from "@playwright/test";
import * as m from "../../src/shared/i18n/messages.generated";
import { openSettingsPlace, settingsTab } from "./settingsPlaces";

/**
 * Dark or light is on the first page of Settings. Opens Settings when needed,
 * chooses the wanted one, and leaves Settings open on the page a caller was
 * at, so a caller that was already there stays there. Escape closes if the
 * caller opened Settings for this alone.
 */
export async function setThemeViaSettings(
  page: Page,
  want: "light" | "dark",
  options: { close?: boolean } = {},
): Promise<void> {
  // Exact: a thread's "your picks so far · N" line is a button too.
  const settings = page.getByRole("button", { name: "Settings", exact: true });
  const opened = (await settings.isVisible().catch(() => false)) === true;
  if (opened) await settings.click();
  const previous = await page
    .locator('[data-settings-tab][aria-selected="true"]')
    .getAttribute("data-settings-tab");
  await openSettingsPlace(page, "basics");
  const choice = page
    .getByRole("radiogroup", { name: m.settingsLook(), exact: true })
    .getByRole("radio", { name: want === "dark" ? "Dark" : "Light", exact: true });
  await choice.check();
  await expect(choice).toBeChecked();
  await expect.poll(async () => page.evaluate(() => document.body.dataset.theme ?? "")).toBe(want);
  if ((!opened || options.close === false) && previous) await settingsTab(page, previous).click();
  if (options.close !== false && opened) {
    await page.keyboard.press("Escape");
    await expect(page.locator("[data-screen-label]")).not.toHaveAttribute(
      "data-screen-label",
      "Settings",
    );
  }
}
