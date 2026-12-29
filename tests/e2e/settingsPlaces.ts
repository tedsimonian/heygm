import { expect, type Locator, type Page } from "@playwright/test";
import { type SettingsSpot, settingsSpotOf } from "../../src/shared/settingsLayout";
import { pressKey } from "./windowKeys";

/**
 * Where a place in Settings is, from the list the app itself reads
 * (docs/settings.md): `place` is a page, an inner page or a section's kept
 * name, and `item` a row of that section.
 */
function spotOf(place: string, item?: string): SettingsSpot {
  const spot = settingsSpotOf(place, item);
  if (!spot) throw new Error(`Settings has no place named ${place}`);
  return spot;
}

/** The tab of the page that holds a place. */
export function settingsTab(page: Page, place: string, item?: string): Locator {
  return page.locator(`[data-settings-tab="${spotOf(place, item).page}"]`);
}

/** The page or inner page Settings shows now, by its id. */
export function settingsPanel(page: Page, place: string, item?: string): Locator {
  const spot = spotOf(place, item);
  const inner = spot.inner
    ? `[data-settings-inner="${spot.inner}"]`
    : ":not([data-settings-inner])";
  return page.locator(`[role="tabpanel"][data-settings-page="${spot.page}"]${inner}`);
}

/**
 * Opens a place in Settings as a person does, once Settings is open: its page
 * in the list, the page's More options, and the Open button of the inner page
 * that holds it. With `keys`, by the keyboard alone.
 */
export async function openSettingsPlace(
  page: Page,
  place: string,
  options: { item?: string; keys?: true } = {},
): Promise<Locator> {
  const { inner, page: on } = spotOf(place, options.item);
  const press = (control: Locator) => (options.keys ? pressKey(control, "Enter") : control.click());
  await press(settingsTab(page, on));
  const own = settingsPanel(page, on);
  await expect(own).toBeVisible();
  const more = own.locator("[data-settings-more-toggle]");
  if ((await more.count()) > 0 && (await more.getAttribute("aria-expanded")) === "false")
    await press(more);
  if (!inner) return own;
  // The version stands in the foot of the list, not on a page.
  const open = `[data-settings-open="${inner}"]`;
  await press(own.locator(open).or(page.locator(`[data-settings-foot] ${open}`)));
  const shown = settingsPanel(page, inner);
  await expect(shown).toBeVisible();
  return shown;
}
