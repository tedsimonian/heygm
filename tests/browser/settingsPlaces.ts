import { settingsSpotOf } from "@shared/settingsLayout";
import { userEvent } from "vitest/browser";
import { shown } from "./devicesTab";

/**
 * Opens a place in Settings, once Settings is open, the way a person does: its
 * page in the list, the page's More options, and the Open button of the inner
 * page that holds it. `place` is a page, an inner page or a section's kept
 * name, and `item` a row of that section (docs/settings.md).
 */
export async function openSettingsPlace(place: string, item?: string): Promise<HTMLElement> {
  const spot = settingsSpotOf(place, item);
  if (!spot) throw new Error(`Settings has no place named ${place}`);
  await userEvent.click(await shown(`[data-settings-tab="${spot.page}"]`));
  const own = `[data-settings-page="${spot.page}"]:not([data-settings-inner])`;
  const page = await shown(own);
  const more = page.querySelector<HTMLElement>(
    '[data-settings-more-toggle][aria-expanded="false"]',
  );
  if (more) await userEvent.click(more);
  if (!spot.inner) return page;
  // The version stands in the foot of the list, not on a page.
  const open = `[data-settings-open="${spot.inner}"]`;
  await userEvent.click(await shown(`${own} ${open}, [data-settings-foot] ${open}`));
  return shown(`[data-settings-inner="${spot.inner}"]`);
}
