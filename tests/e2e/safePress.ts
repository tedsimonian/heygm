import type { Locator, Page } from "@playwright/test";
import { expect } from "@playwright/test";
import * as m from "@shared/i18n/messages.generated";

/** How long a hold lasts here: HoldButton's 1.2 seconds and some room. */
const HOLD = 1_600;

/** The button of an act that can come back, by its `name` (`HoldButton`). */
export const holdButton = (scope: Page | Locator, name: string): Locator =>
  scope.locator(`[data-hold="${name}"]`);

/** Presses it with the mouse, and keeps holding until it acts. */
export async function hold(button: Locator): Promise<void> {
  await button.click({ delay: HOLD });
}

/** Holds the focused button by a key until it acts. */
export async function holdKey(page: Page, key: "Enter" | "Space"): Promise<void> {
  await page.keyboard.down(key);
  await page.waitForTimeout(HOLD);
  await page.keyboard.up(key);
}

/** The box of an act nobody can undo, by its `name` (`AgreeDialog`). */
export const agreeBox = (page: Page, name: string): Locator =>
  page.locator(`[data-agree="${name}"]`);

/** Types the words the box asks for; its act waits for them. */
export async function agree(page: Page, name: string): Promise<void> {
  const box = agreeBox(page, name);
  const act = box.locator("[data-agree-act]");
  await expect(act).toBeDisabled();
  await box.locator("[data-agree-words]").fill(m.uiAgreePhrase());
  await act.click();
}

/** Leaves the box: nothing happened. */
export async function goBack(page: Page, name: string): Promise<void> {
  await agreeBox(page, name).locator("[data-agree-back]").click();
  await expect(agreeBox(page, name)).toHaveCount(0);
}
