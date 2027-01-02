import * as m from "@shared/i18n/messages.generated";
import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { fakeBridge } from "./bridge";
import { freshHome } from "./freshHome";
import { openSettingsPlace } from "./settingsPlaces";
import { openSize, openWindow } from "./window";

// With nothing used yet, Usage opened on a lone "All the numbers" and never
// said why it was empty.
test("Usage says there is nothing in the last seven days yet", async () => {
  await openSize();
  await openWindow(fakeBridge(freshHome()));
  await userEvent.click(page.getByRole("button", { name: "Settings", exact: true }));
  await openSettingsPlace("used");
  await expect.element(page.getByText(m.settingsUsageWeekNone())).toBeVisible();
});
