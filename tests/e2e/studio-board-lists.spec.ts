import { expect, type Page, test } from "@playwright/test";
import * as m from "../../src/shared/i18n/messages.generated";
import { WORK_AREA_IDS } from "../../src/shared/workAreas";
import { clusterFixture } from "./clusterFixture";
import { launchApp } from "./launch";
import { resizeWindow } from "./layout";
import { openSettingsPlace } from "./settingsPlaces";
import { focusOn, pressKey } from "./windowKeys";

/**
 * The board used from the keyboard, with a chat beside it (docs/studio-stage.md,
 * "The list of an area or a computer", "Looking closer").
 *
 * - Promised result: a place's list takes the keyboard and hides no fact;
 *   a number opens its place's list; the chat covers no name; and Tab
 *   brings what it reaches into a zoomed view.
 * - Data: `clusterFixture`, 26 helpers here and two computers out of reach.
 * - Completion signal: each list's heading, the view's own bar.
 * - Platform prerequisites: none beyond the hermetic launcher.
 * - Shared resources: none; its own userData and HOME.
 */
const list = (page: Page) => page.locator("[data-studio-closer]");
const place = (page: Page, key: string) => page.locator(`[data-studio-place="${key}"]`);
const edge = (page: Page, selector: string, side: "top" | "bottom" | "right") =>
  page.evaluate(
    ([at, which]) =>
      Math.max(
        ...[...document.querySelectorAll(at)].map(
          (node) => node.getBoundingClientRect()[which as "top" | "bottom" | "right"],
        ),
      ),
    [selector, side] as const,
  );

test("the board's lists, numbers, chat and zoom work together in the smallest window", async () => {
  test.setTimeout(150_000);
  const userDataDir = clusterFixture([26, 9, 3], undefined, undefined, (_, index) => ({
    title: `Make thing number ${index}`,
    shape: { kind: "implement", area: WORK_AREA_IDS[index % WORK_AREA_IDS.length] },
  }));
  const { app, page, close } = await launchApp({
    userDataDir,
    withMockProvider: true,
    lists: "new-profile",
  });
  try {
    await resizeWindow(app, page, { width: 960, height: 640 });
    const computer = await page
      .locator('[data-studio-place^="@"]')
      .first()
      .getAttribute("data-studio-place");
    if (!computer) throw new Error("The board shows no other computer");

    await test.step("a list takes the keyboard, stands above the facts and gives focus back", async () => {
      for (const key of ["tray", computer]) {
        await pressKey(place(page, key), "Enter");
        await expect(list(page).getByRole("heading")).toBeFocused();
        expect(await edge(page, "[data-studio-closer]", "bottom")).toBeLessThanOrEqual(
          await edge(page, "[data-studio-facts]", "top"),
        );
        const rows = list(page).locator("[data-studio-closer-helper]");
        const before = await rows.count();
        await list(page)
          .getByRole("button", { name: /^Show all/ })
          .press("Enter");
        await expect(rows.nth(before)).toBeFocused();
        await page.keyboard.press("Escape");
        await expect(list(page)).toHaveCount(0);
        await expect(place(page, key)).toBeFocused();
      }
    });

    await test.step("a task opened from a list leads back to its place", async () => {
      await pressKey(place(page, "tray"), "Enter");
      await pressKey(list(page).locator("[data-studio-closer-helper]").first(), "Enter");
      await expect(page.locator("[data-task-record]")).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(place(page, "tray")).toBeFocused();
    });

    await test.step("an area whose helpers all rest says so", async () => {
      await pressKey(place(page, "ui"), "Enter");
      await expect(list(page)).toContainText(m.studioAreaResting());
      await page.keyboard.press("Escape");
    });

    await test.step("the number on the tray opens everyone in it", async () => {
      await page.locator('[data-studio-pile="tray"] button').click();
      await expect(list(page)).toHaveAttribute("data-studio-closer", "tray");
      await expect(list(page).getByText("Design guy").first()).toBeVisible();
      await page.keyboard.press("Escape");
    });

    await test.step("the chat covers no area's name", async () => {
      await page.locator("[data-talk-to-gm]").click();
      const box = page.getByLabel("Task prompt");
      await box.fill("Hello there");
      await box.press("Enter");
      const chat = page.locator("[data-side-place]");
      await expect(chat).toContainText("Hello there");
      await expect
        .poll(
          async () =>
            (await edge(page, '[data-studio-place]:not([data-studio-place^="@"])', "right")) -
            ((await chat.boundingBox())?.x ?? 0),
        )
        .toBeLessThanOrEqual(0);
      await page.keyboard.press("Escape");
      await expect(chat).toHaveCount(0);
    });

    // A low window shows the newest round alone, so no empty box stands above it on the board.
    await test.step("the kept-open studio shows one round over the board", async () => {
      const keepOpen = async () => {
        await page.getByRole("button", { name: "Settings", exact: true }).click();
        await openSettingsPlace(page, "appearance", { item: "keep-studio-open" });
        await page.getByRole("switch", { name: m.settingsAppearanceStudioOpen() }).click();
        await page.getByRole("button", { name: "Back", exact: true }).click();
      };
      await keepOpen();
      const box = page.getByLabel("Task prompt");
      await box.fill("Hello again");
      await box.press("Enter");
      const newest = page.locator("[data-last-turn-pair]:visible");
      await expect(newest).toHaveCount(1);
      await expect(newest).toContainText("Hello again");
      await expect
        .poll(
          async () =>
            (await edge(page, "[data-last-turn-pair]:not([data-older])", "top")) -
            (await edge(page, "[data-last-turn]", "top")),
        )
        .toBe(0);
      await keepOpen();
    });

    await test.step("Tab brings what it reaches into a zoomed view, and moves nothing else", async () => {
      await page.mouse.move(540, 210);
      for (let turn = 0; turn < 4; turn++) await page.mouse.wheel(0, -100);
      await expect(page.getByRole("button", { name: "Reset view", exact: true })).toBeVisible();
      await focusOn(page.locator("[data-talk-to-gm]"));
      const reached = new Set<string>();
      for (let press = 0; press < 30; press++) {
        await page.keyboard.press("Tab");
        const at = await page.evaluate(() => {
          const bar = document.querySelector("[data-topbar]")?.getBoundingClientRect();
          const node = document.activeElement;
          const box = node?.getBoundingClientRect();
          return {
            bar: bar && [bar.x, bar.y],
            place:
              node?.getAttribute("data-studio-place") ??
              node?.getAttribute("data-studio-model-name"),
            seen:
              !!box &&
              box.right > 0 &&
              box.bottom > 0 &&
              box.left < innerWidth &&
              box.top < innerHeight,
          };
        });
        expect(at.bar).toEqual([0, 0]);
        if (!at.place) continue;
        reached.add(at.place);
        expect(at.seen, `${at.place} has focus outside the window`).toBe(true);
      }
      expect(reached.size).toBeGreaterThan(8);
    });
  } finally {
    await close();
  }
});
