import { expect, type Locator, test } from "@playwright/test";
import { launchApp } from "./launch";
import { minimumWindowSize, resizeWindow } from "./layout";
import { openSettingsPlace, settingsTab } from "./settingsPlaces";
import { pressKey } from "./windowKeys";

test("Appearance groups the existing saved choices without changing General or resetting them", async () => {
  const app = await launchApp({ withMockProvider: true });
  try {
    const { page } = app;
    // An existing appearance record survives the move.
    await page.evaluate(() =>
      window.heygm.settings.setAppearance({
        theme: "light",
        showStudioModelNames: false,
      }),
    );
    await page.reload();
    await page.getByRole("button", { name: "Settings", exact: true }).click();
    await expect(settingsTab(page, "basics")).toHaveAttribute("aria-selected", "true");
    await page.screenshot({ path: test.info().outputPath("general.png") });
    await openSettingsPlace(page, "basics");
    const light = page.getByRole("radio", { name: "Light", exact: true });
    const dark = page.getByRole("radio", { name: "Dark", exact: true });
    // Studio labels: a saved switch turned off reads Off, and Model turns them back on.
    const labels = page.locator('[data-setting="studio-labels"]');
    const labelsOff = labels.getByRole("radio", { name: "Off", exact: true });
    const labelsModel = labels.getByRole("radio", { name: "Model", exact: true });
    await expect(light).toBeChecked();
    await openSettingsPlace(page, "appearance", { item: "studio-labels" });
    await expect(labelsOff).toBeChecked();
    await openSettingsPlace(page, "basics");
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.screenshot({ path: test.info().outputPath("appearance-light.png") });
    await dark.check();
    await expect.poll(() => page.evaluate(() => document.body.dataset.theme)).toBe("dark");
    await openSettingsPlace(page, "appearance", { item: "studio-labels" });
    await labels.getByText("Model", { exact: true }).click();
    await expect
      .poll(() => page.evaluate(() => window.heygm.settings.getPreferences()))
      .toMatchObject({
        appearance: {
          theme: "dark",
          showStudioModelNames: true,
        },
      });
    await page.screenshot({ path: test.info().outputPath("appearance-dark.png") });
    await resizeWindow(app.app, page, await minimumWindowSize(app.app));
    // Appearance scrolls at the smallest window, so each control is reached
    // there rather than expected on its first screen, where a row added above
    // it would push it out (docs/testing.md, "The e2e assertion contract").
    const reached = async (controls: Locator[]) => {
      for (const control of controls) {
        await control.scrollIntoViewIfNeeded();
        await expect(control).toBeInViewport();
      }
    };
    await reached([labels]);
    await openSettingsPlace(page, "basics");
    await reached([dark, light]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    await page.screenshot({ path: test.info().outputPath("appearance-minimum.png") });
    await page.reload();
    await page.getByRole("button", { name: "Settings", exact: true }).click();
    await expect(settingsTab(page, "basics")).toHaveAttribute("aria-selected", "true");
    await expect(dark).toBeChecked();
    await openSettingsPlace(page, "appearance", { item: "studio-labels" });
    await expect(labelsModel).toBeChecked();
    await openSettingsPlace(page, "basics");
    await light.check();
    // Native radios also expose the other choice through the keyboard.
    await pressKey(light, "ArrowLeft");
    await expect(dark).toBeChecked();
    await expect.poll(() => page.evaluate(() => document.body.dataset.theme)).toBe("dark");
  } finally {
    await app.close();
  }
});
