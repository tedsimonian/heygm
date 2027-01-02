import * as m from "@shared/i18n/messages.generated";
import { SMALLEST_WINDOW } from "@shared/smallestWindow";
import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { railStore } from "../../src/renderer/src/plugins/railStore";
import { freshHome } from "./freshHome";
import { openStudioWindow } from "./studioWindow";

const cartridges = () =>
  document.querySelector<HTMLElement>('[data-studio-layer="near"]')?.dataset.cartridges;
const helpers = () => document.querySelectorAll("[data-studio-model-name]").length;
const places = () => document.querySelectorAll("[data-studio-place]:not([hidden])").length;
const rect = (selector: string) =>
  document.querySelector<HTMLElement>(selector)?.getBoundingClientRect();

/**
 * The last AI can go while helpers are out. The page then asks for one, and the
 * board with its names makes room until an AI is connected again.
 */
test("the board makes room while the page asks for an AI, and comes back after", async () => {
  const studio = await openStudioWindow();
  studio.arrive();
  await expect.poll(helpers).toBeGreaterThan(0);
  await expect.poll(cartridges).not.toBe("");
  const firstRun = freshHome()["gm:app:first-run"];
  if (!firstRun || typeof firstRun === "function")
    throw new Error("A fresh home answers its first run");

  // Section: with no AI left, the title stands under the console and no name of the board is there.
  studio.bridge.answer("gm:app:first-run", { ...firstRun, gateOpen: true });
  studio.bridge.push("gm:models:changed", { ok: true });
  await expect.poll(() => document.querySelector('[data-first-run-gate="open"]')).not.toBeNull();
  await expect.poll(cartridges).toBe("");
  await expect.poll(places).toBe(0);
  expect(helpers()).toBe(0);
  for (const { width, height } of [
    { width: 1440, height: 900 },
    { width: 1202, height: 801 },
    SMALLEST_WINDOW,
  ]) {
    await page.viewport(width, height);
    await expect
      .poll(() => {
        const title = document.querySelector("[data-gate-title]")?.getBoundingClientRect();
        const gm = document.querySelector(".gm-cartridge-gm")?.getBoundingClientRect();
        return title && gm ? title.top - gm.bottom : null;
      })
      .toBeGreaterThanOrEqual(0);
  }

  // Section: beside open side panels, the console, the words and the corner button all move over.
  studio.bridge.answer("gm:settings:layout:set", (layout) => layout);
  railStore.setKeepStudioOpen(false);
  await userEvent.click(page.getByRole("button", { name: m.shellSidePanels(), exact: true }));
  await expect.poll(() => rect('[data-side-place="open"]')).toBeDefined();
  await expect
    .poll(() => {
      const side = rect("[data-side-place]")?.left ?? 0;
      const parts = [".gm-gate", ".gm-gate-corner", ".gm-cartridge-gm"].map(rect);
      return Math.min(...parts.map((part) => side - (part?.right ?? Infinity)));
    })
    .toBeGreaterThanOrEqual(0);
  // The console stands right over the title.
  await expect
    .poll(() => {
      const title = rect("[data-gate-title]");
      const gm = rect(".gm-cartridge-gm");
      return title && gm ? Math.abs(title.left + title.right - gm.left - gm.right) : null;
    })
    .toBeLessThanOrEqual(4);

  // Section: with an AI again, the helpers are back on the board.
  studio.bridge.answer("gm:app:first-run", { ...firstRun, gateOpen: false });
  studio.bridge.push("gm:models:changed", { ok: true });
  await expect.poll(helpers).toBeGreaterThan(0);
  await expect.poll(cartridges).not.toBe("");
});
