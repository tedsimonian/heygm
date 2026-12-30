import { expect, test } from "@playwright/test";
import * as m from "../../src/shared/i18n/messages.generated";
import { openDevicesPage } from "./deviceFixtures";
import { launchApp } from "./launch";
import { openSettingsPlace } from "./settingsPlaces";
import { runFromSearch } from "./windowKeys";

/**
 * Settings' buttons do what they say: signing out of every site asks first,
 * every switch has a name, a game tool's folder is picked rather than typed,
 * and nothing leads to a page or a store HeyGM does not have.
 */
test("Settings asks before removing every sign-in, names its switches and picks a tool's folder", async () => {
  const started = await launchApp();
  const { app, page } = started;
  try {
    await runFromSearch(app, page, "settings.secrets");
    const all = page.locator("[data-website-sign-ins-remove-all]").first();
    await all.getByRole("button", { name: m.settingsWebsiteSignInsRemoveAll() }).click();
    const keep = all.getByRole("button", { name: m.settingsGeneralResetKeep() });
    await expect(keep).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(all.locator("[data-website-sign-ins-question]")).toHaveCount(0);
    const start = all.getByRole("button", { name: m.settingsWebsiteSignInsRemoveAll() });
    await expect(start).toBeFocused();
    await start.click();
    await all.getByRole("button", { name: m.settingsWebsiteSignInsRemoveAll() }).click();
    await expect(all.locator("[data-website-sign-ins-question]")).toHaveCount(0);

    await openSettingsPlace(page, "basics");
    await expect(page.locator('[data-setting="start-at-login"]')).toBeVisible();
    const names: (string | null)[] = [];
    for (const place of ["basics", "look", "keyboard-voice", "helpers", "privacy"]) {
      const shown = await openSettingsPlace(page, place);
      names.push(
        ...(await shown
          .getByRole("switch")
          .evaluateAll((all) => all.map((one) => one.getAttribute("aria-label")))),
      );
    }
    expect(names.length).toBeGreaterThan(8);
    expect(names.every((name) => !!name)).toBe(true);
    await expect(page.getByRole("button", { name: m.settingsSharingPrivacyPolicy() })).toHaveCount(
      0,
    );

    await openSettingsPlace(page, "devices");
    await openDevicesPage(page, "add");
    await expect(page.locator('[data-device-add="mac"]')).toBeVisible();
    await expect(page.locator('[data-device-add="phone"]')).toHaveCount(0);
    await openDevicesPage(page, "network");
    await expect(page.locator("[data-device-topology]")).toBeVisible();
    await expect(page.locator("[data-device-topology] ellipse")).toHaveCount(0);

    await runFromSearch(app, page, "settings.automation");
    await expect(page.locator("[data-automation-new]")).toBeVisible();
    // An empty list says so once and asks for no pick.
    await expect(page.getByText(m.settingsAutomationEmpty())).toHaveCount(1);

    await app.evaluate(({ dialog }) => {
      dialog.showOpenDialog = (async () => ({
        canceled: false,
        filePaths: ["/games/My Game"],
      })) as unknown as typeof dialog.showOpenDialog;
    });
    await runFromSearch(app, page, "settings.integrations");
    await page.getByRole("button", { name: "Unity", exact: false }).first().click();
    const form = page.locator("[data-integration-mcp-form]");
    await form.locator("[data-integration-game-folder]").click();
    await expect(form.locator("input").nth(1)).toHaveValue(
      'unity mcp --project-path "/games/My Game"',
    );
  } finally {
    await started.close();
  }
});
