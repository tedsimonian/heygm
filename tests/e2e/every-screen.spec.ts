import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import type { AxeResults } from "axe-core";
import { SETTINGS_PAGE_IDS } from "../../src/shared/settingsLayout";
import { observeElement } from "./frames";
import { launchApp } from "./launch";
import { openSettingsPlace, settingsTab } from "./settingsPlaces";
import { setThemeViaSettings } from "./theme";
import { runFromSearch } from "./windowKeys";

/**
 * Every main screen, opened in the real window in both themes and read by
 * axe-core against WCAG 2.2 A and AA (docs/testing/before-done.md).
 *
 * - Promised result: each screen opens, says something, logs no error, and
 *   every control has a name and readable colors.
 * - Data: none; a new person's app with a model connected.
 * - Completion signal: each screen's own heading, or the page opened.
 * - Platform prerequisites: none beyond the hermetic launcher.
 * - Shared resources: none; its own userData and HOME.
 */
const AXE = readFileSync(createRequire(import.meta.url).resolve("axe-core/axe.min.js"), "utf8");
const shots = process.env.HEYGM_EVERY_SCREEN_SHOTS;

/** What is broken today, each with the most places it may show. Only take from this list. */
const KNOWN: readonly { rule: string; screen: RegExp; most: number }[] = [
  // The light theme's quiet gray, 4.46 to 1 where 4.5 is asked.
  { rule: "color-contrast", screen: /^light Settings/, most: 40 },
  // A button whose spoken name leaves out words it shows.
  { rule: "label-content-name-mismatch", screen: /./, most: 2 },
];

async function brokenOn(page: Page, screen: string): Promise<string[]> {
  await page.evaluate(AXE);
  const { violations } = await page.evaluate(() =>
    (window as unknown as { axe: { run: (...args: unknown[]) => Promise<AxeResults> } }).axe.run(
      document,
      {
        iframes: false,
        runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"],
      },
    ),
  );
  return violations.flatMap(({ id, nodes }) => {
    const known = KNOWN.find(({ rule, screen: on }) => rule === id && on.test(screen));
    if (known && nodes.length <= known.most) return [];
    return [`${screen}: ${id} at ${nodes.map((node) => node.html.slice(0, 160)).join(" ; ")}`];
  });
}

for (const theme of ["dark", "light"] as const) {
  test(`every screen opens and can be read, ${theme}`, async () => {
    test.setTimeout(360_000);
    const { app, page, close } = await launchApp({ withMockProvider: true, lists: "new-profile" });
    const broken: string[] = [];
    page.on("pageerror", (error) => broken.push(`${theme}: ${error.message}`));
    const read = async (screen: string) => {
      const name = `${theme} ${screen}`;
      if (shots) await page.screenshot({ path: join(shots, `${name.replace(/\W+/g, "-")}.png`) });
      broken.push(...(await brokenOn(page, name)));
    };
    const topBar = (name: string) => page.getByRole("button", { name, exact: true });
    try {
      await setThemeViaSettings(page, theme);
      await expect(page.locator("[data-talk-to-gm]")).toBeVisible();
      await read("Home");
      await page.locator("[data-talk-to-gm]").click();
      await expect(page.getByLabel("Task prompt")).toBeFocused();
      await read("Home, the chat");
      for (const tab of ["activity", "now"]) {
        await page.locator(`[data-side-tab="${tab}"]`).click();
        await read(`Home, ${tab}`);
      }
      await page.keyboard.press("Escape");
      await runFromSearch(app, page, "work.open");
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await read("All work");
      await page.keyboard.press("Escape");
      await topBar("Roadmap").click();
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await read("Roadmap");
      await page.keyboard.press("Escape");
      await topBar("Story").click();
      await expect(page.locator("[data-story-screen]").getByRole("heading")).toBeVisible();
      await read("Story");
      await page.keyboard.press("Escape");
      await topBar("Editors").click();
      await expect(page.locator("[data-editors-empty]").getByRole("heading")).toBeVisible();
      await read("Editors");
      await page.keyboard.press("Escape");
      await topBar("Settings").click();
      for (const id of SETTINGS_PAGE_IDS) {
        const shown = await openSettingsPlace(page, id);
        await expect(settingsTab(page, id)).toHaveAttribute("aria-selected", "true");
        await expect(shown).toContainText(/\S/);
        await read(`Settings ${id}`);
        const inners = shown.locator("[data-settings-open]");
        for (const inner of await inners.evaluateAll((buttons) =>
          buttons.map((button) => button.getAttribute("data-settings-open") ?? ""),
        )) {
          const opened = await openSettingsPlace(page, inner);
          // Observe is a page of its own in a frame; every other page says its own words.
          if (inner === "observe") await expect(observeElement(page)).toBeVisible();
          else await expect(opened).toContainText(/\S/);
          await read(`Settings ${id} ${inner}`);
        }
      }
      expect(broken).toEqual([]);
    } finally {
      await close();
    }
  });
}
