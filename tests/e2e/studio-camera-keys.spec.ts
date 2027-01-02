import { expect, test } from "@playwright/test";
import { clusterFixture } from "./clusterFixture";
import { launchApp } from "./launch";
import { resizeWindow, settled } from "./layout";
import { expandDock, hideRecord, recordCard } from "./rails";
import { nextFrame, studioInspecting, studioSummary } from "./studio";
import { farthestBareStage, studioGlyphs } from "./studioStage";
import { pressWindowKey } from "./windowKeys";

/** How near the view comes (src/renderer/src/character/studio/studioCanvas.ts). */
const CLOSEST = 2;

test("the approved studio camera pans, zooms at the pointer and returns to the whole board", async () => {
  const app = await launchApp({ userDataDir: clusterFixture([12, 8]), withMockProvider: true });
  try {
    const { page } = app;
    await resizeWindow(app.app, page, { width: 960, height: 640 });
    await expandDock(page, "activity");
    await expandDock(page, "now");
    const scene = page.locator("[data-studio-scene]");
    const browsing = page.locator("html[data-studio-browsing]");
    const formation = page.locator("[data-studio-formation]");
    const center = () =>
      formation.evaluate((element) => {
        const box = element.getBoundingClientRect();
        return {
          x: (box.left + box.right) / 2,
          // Layout keeps a box in 64ths of a pixel, so the scale is read to a ten-thousandth.
          scale: Math.round((box.width / (element as HTMLElement).offsetWidth) * 1e4) / 1e4,
        };
      });
    // One turn of the wheel comes only so much closer; these reach the nearest.
    const closer = async () => {
      for (let turn = 0; turn < 4; turn++) await page.mouse.wheel(0, -900);
    };
    await expect.poll(async () => (await center()).scale < 1).toBe(true);
    await expect
      .poll(() =>
        scene.evaluate(
          (element) =>
            !element.getAnimations().some((animation) => animation.playState === "running"),
        ),
      )
      .toBe(true);
    const rest = await center();
    const pointer = Math.round(rest.x + 40);
    await page.mouse.move(pointer, 300);
    await closer();
    await expect.poll(async () => (await center()).scale).toBe(CLOSEST);
    const zoom = await center();
    expect((pointer - zoom.x) / zoom.scale).toBeCloseTo((pointer - rest.x) / rest.scale, 0);
    await page.mouse.wheel(85, 0);
    await expect.poll(async () => (await center()).x).toBeLessThan(zoom.x);
    const panned = await center();
    await page.mouse.move(500, 340);
    await page.mouse.down();
    await page.mouse.move(550, 340, { steps: 10 });
    await page.mouse.up();
    await expect.poll(async () => (await center()).x).toBeGreaterThan(panned.x);
    // A helper under the double-click would take its first click and open
    // its record, so the point is chosen while the stage stands still.
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.getByRole("button", { name: "Reset view", exact: true }).click();
    await expect.poll(async () => (await center()).scale).toBeCloseTo(rest.scale);
    const { point: bare } = await settled(page, () => farthestBareStage(page));
    if (!bare) throw new Error("The camera's room shows no bare stage");
    await page.mouse.move(bare.x, bare.y);
    await nextFrame(page);
    expect(await studioInspecting(page), "The chosen bare stage is on a helper").toBeNull();
    await page.mouse.dblclick(bare.x, bare.y);
    await expect.poll(async () => (await center()).scale).toBeGreaterThan(rest.scale * 1.2);
    await page.getByRole("button", { name: "Reset view", exact: true }).click();
    await expect.poll(async () => (await center()).scale).toBeCloseTo(rest.scale);
    await page.emulateMedia({ reducedMotion: null });

    await pressWindowKey(app.app, "C", ["meta", "shift"]);
    await expect(browsing).toHaveCount(1);
    await expect(scene).toBeFocused();
    await page.mouse.move(pointer, 300);
    await page.keyboard.down("Control");
    await closer();
    await page.keyboard.up("Control");
    await expect.poll(async () => (await center()).scale).toBe(CLOSEST);
    const beforeKey = await center();
    await pressWindowKey(app.app, "Right");
    await expect.poll(async () => (await center()).x).toBeLessThan(beforeKey.x);
    await pressWindowKey(app.app, "Tab");
    await expect(page.locator("[data-studio-model-name]:focus")).toHaveCount(1);
    await pressWindowKey(app.app, "0");
    await expect.poll(async () => (await center()).scale).toBeCloseTo(rest.scale);
    await pressWindowKey(app.app, "Escape");
    await expect(browsing).toHaveCount(0);
    await expect(
      page.locator("[data-studio-model-name]:focus, [data-studio-mark]:focus"),
    ).toHaveCount(0);

    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.mouse.move(pointer, 300);
    await page.keyboard.down("Control");
    await page.mouse.wheel(0, -100);
    await page.keyboard.up("Control");
    await expect.poll(async () => (await center()).scale).toBeGreaterThan(rest.scale * 1.1);

    // A drag brings the tray, where resting studio lie, into the room between the panels.
    await page.mouse.move(480, 470);
    await page.mouse.down();
    await page.mouse.move(560, 470, { steps: 10 });
    await page.mouse.up();
    // The approved still press must also work on painted glyphs with no DOM hit target.
    const room = await page.evaluate(() => ({
      left: document.querySelector('[data-rail="left"]')?.getBoundingClientRect().right ?? 0,
      right:
        document.querySelector('[data-rail="right"]')?.getBoundingClientRect().left ?? innerWidth,
      height: innerHeight,
    }));
    const glyph = (await studioGlyphs(page)).find(
      ({ mark, x, y }) =>
        !mark &&
        x > room.left &&
        x < room.right &&
        y > room.height / 5 &&
        y < (room.height * 4) / 5,
    );
    if (!glyph?.id) throw new Error("No painted helper is in the zoomed room");
    const mask = await page.addStyleTag({
      content: "[data-studio-model-name] { pointer-events: none !important; }",
    });
    await page.mouse.move(glyph.x, glyph.y);
    await expect(studioSummary(page)).toHaveAttribute("data-studio-summary", glyph.id);
    await pressWindowKey(app.app, "Escape");
    await expect(studioSummary(page)).toHaveCount(0);
    await page.mouse.down();
    await page.mouse.up();
    await expect(recordCard(page)).toHaveAttribute("data-task-record", glyph.id);
    await mask.evaluate((node) => {
      node.parentNode?.removeChild(node);
    });
    await hideRecord(page).click();
    // Its own target takes the press now, or a neighbour's that covers it hands it over.
    await page.mouse.click(glyph.x, glyph.y);
    await expect(recordCard(page)).toHaveAttribute("data-task-record", glyph.id);
  } finally {
    await app.close();
  }
});
