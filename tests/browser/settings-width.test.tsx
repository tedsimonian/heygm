import { SETTINGS_PAGE_IDS } from "@shared/settingsLayout";
import { SMALLEST_WINDOW } from "@shared/smallestWindow";
import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { fakeBridge } from "./bridge";
import { freshHome, offeredInners } from "./freshHome";
import { within } from "./layout";
import { openSettingsPlace } from "./settingsPlaces";
import { openWindow } from "./window";

test("at the smallest window every Settings page and inner page opens and none needs a sideways scroll", async () => {
  await page.viewport(SMALLEST_WINDOW.width, SMALLEST_WINDOW.height);
  const home = freshHome();
  const bridge = fakeBridge(home);
  await openWindow(bridge);
  await userEvent.click(page.getByRole("button", { name: "Settings", exact: true }));
  const tabs = page.getByRole("tablist", { name: "Settings sections" });
  await expect.element(tabs).toBeVisible();
  const screen = document.querySelector<HTMLElement>('[data-screen-label="Settings"]');
  if (!screen) throw new Error("Settings drew no screen");
  for (const id of [...SETTINGS_PAGE_IDS, ...offeredInners(home)]) {
    await openSettingsPlace(id);
    const tab = page.getByRole("tab", { selected: true });
    expect(
      within(tab.element().getBoundingClientRect(), screen.getBoundingClientRect()),
      `${id}'s tab stays in the window`,
    ).toEqual([]);
    expect(screen.scrollWidth - screen.clientWidth, `${id} has no horizontal scrolling`).toBe(0);
  }
  expect([...new Set(bridge.unanswered)]).toEqual([]);
});
