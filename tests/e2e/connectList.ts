import { expect, type Locator } from "@playwright/test";

/**
 * Puts every AI of one place's list on screen (docs/subscriptions-tab.md):
 * with an account there the list waits behind Add an AI, and all but the
 * first four wait behind Show more. `place` is Settings' list, one computer's
 * group or the first launch's gate. A list that is open already stays as it is.
 */
export async function showEveryAi(place: Locator): Promise<void> {
  const add = place.locator("[data-add-ai]").first();
  const list = place.locator("[data-connect-chips]").first();
  await expect(add.or(list).first()).toBeVisible({ timeout: 25_000 });
  if (!(await list.isVisible())) await add.click();
  await expect(list).toBeVisible();
  const more = list.locator('[data-connect-more][aria-expanded="false"]');
  if ((await more.count()) > 0) await more.click();
}
