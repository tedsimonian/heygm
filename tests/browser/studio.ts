import { expect } from "vitest";
import { userEvent } from "vitest/browser";

/**
 * The GM and the studio on the stage as a browser test reads them
 * (docs/studio-stage.md): the character's canvas and the near studio layer.
 */

/** The near studio layer's canvas, which carries the studio's placement and pace. */
export function nearStudio(): HTMLCanvasElement {
  const near = document.querySelector<HTMLCanvasElement>('canvas[data-studio-layer="near"]');
  if (!near) throw new Error("The stage drew no near studio layer");
  return near;
}

/** How many helpers are on the table or on their way to it, those a place only counts included, once it is painted. */
export async function studioOnTable(): Promise<number> {
  await expect
    .poll(() => document.querySelector("canvas[data-cartridges]") !== null, {
      message: "The helpers' table is not painted yet",
    })
    .toBe(true);
  const { cartridges = "", piled = "" } = nearStudio().dataset;
  const shown = cartridges.split(" ").filter((one) => one && !one.endsWith(":finished")).length;
  return piled.split(" ").reduce((sum, place) => sum + Number(place.split(":").at(-1) ?? 0), shown);
}

/** The GM's character canvases, hidden ones included. */
export const characters = () => [
  ...document.querySelectorAll<HTMLCanvasElement>('canvas[aria-label^="GM - "]'),
];

/**
 * Returns once the GM is idle on a character that has drawn: the
 * canvas mounts reading idle before its first frame starts the opening
 * greet, so a label on a character that has drawn nothing is not an idle.
 * One that cannot be seen gives back its canvas's pixels on its first step
 * (character/motion.ts, `releaseCanvas`), so a 0-wide canvas has stepped.
 */
export async function gmIdle(timeout = 30_000): Promise<void> {
  await expect
    .poll(
      () =>
        characters().map((canvas) => {
          const blank = document.createElement("canvas");
          blank.width = canvas.width;
          blank.height = canvas.height;
          const drawn = canvas.toDataURL() !== blank.toDataURL();
          return drawn || canvas.width === 0 ? canvas.getAttribute("aria-label") : "undrawn";
        }),
      { timeout, interval: 100 },
    )
    .toEqual(["GM - idle"]);
}

/** The summary beside the helper being read; DOM, never canvas text. */
export const studioSummary = () => document.querySelector<HTMLElement>("[data-studio-summary]");

/** The task id of the helper the pointer (or the keyboard) is on, or null. */
const studioInspecting = () =>
  document.querySelector("[data-studio-formation]")?.getAttribute("data-studio-inspecting") ?? null;

/** After the paint that follows the last input. */
const nextFrame = () =>
  new Promise<void>((resolve) =>
    requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
  );

/**
 * Point at a helper's cartridge the way a person does, as the journeys'
 * `pointAtHelper` does (tests/e2e/studio.ts): once it has landed at its
 * place on the table. Returns the task id the pointer is on and where it was
 * left resting.
 */
export async function pointAtHelper(): Promise<{ id: string; x: number; y: number }> {
  let placed = "";
  await expect
    .poll(
      () => {
        placed = nearStudio().dataset.cartridgesAt?.split(" ")[0] ?? "";
        return placed;
      },
      { message: "No helper's cartridge has landed on the table", timeout: 30_000 },
    )
    .toMatch(/./);
  const [id = "", at = ""] = placed.split(/:(?=[^:]*$)/);
  const [x = 0, y = 0] = at.split(",").map(Number);
  const formation = document.querySelector<HTMLElement>("[data-studio-formation]");
  if (!formation) throw new Error("The stage drew no studio formation");
  let point = { x: 0, y: 0 };
  // The scene may still be gliding to its fit, so each try reads where it stands now.
  await expect
    .poll(async () => {
      const { left, top, width, height } = formation.getBoundingClientRect();
      const scale = width / formation.offsetWidth;
      point = { x: left + width / 2 + x * scale, y: top + height / 2 + y * scale };
      await userEvent.hover(document.documentElement, { position: point, force: true });
      await nextFrame();
      return studioInspecting();
    })
    .toBe(id);
  return { id, ...point };
}
