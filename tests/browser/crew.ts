import { expect } from "vitest";
import { userEvent } from "vitest/browser";

/**
 * The first mate and the crew on the stage as a browser test reads them
 * (docs/crew-stage.md): the character's canvas and the near crew layer.
 */

/** The near crew layer's canvas, which carries the crew's placement and pace. */
export function nearCrew(): HTMLCanvasElement {
  const near = document.querySelector<HTMLCanvasElement>('canvas[data-crew-layer="near"]');
  if (!near) throw new Error("The stage drew no near crew layer");
  return near;
}

/** How many crewmates are on the table or on their way to it, those a place only counts included, once it is painted. */
export async function crewOnTable(): Promise<number> {
  await expect
    .poll(() => document.querySelector("canvas[data-cartridges]") !== null, {
      message: "The crew's table is not painted yet",
    })
    .toBe(true);
  const { cartridges = "", piled = "" } = nearCrew().dataset;
  const shown = cartridges.split(" ").filter((one) => one && !one.endsWith(":finished")).length;
  return piled
    .split(" ")
    .reduce((sum, place) => sum + Number(place.split(":").at(-1) ?? 0), shown);
}

/** The first mate's character canvases, hidden ones included. */
export const characters = () => [
  ...document.querySelectorAll<HTMLCanvasElement>('canvas[aria-label^="GM - "]'),
];

/**
 * Returns once the first mate is idle on a character that has drawn: the
 * canvas mounts reading idle before its first frame starts the opening
 * greet, so a label on a character that has drawn nothing is not an idle.
 * One that cannot be seen gives back its canvas's pixels on its first step
 * (character/motion.ts, `releaseCanvas`), so a 0-wide canvas has stepped.
 */
export async function firstmateIdle(timeout = 30_000): Promise<void> {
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

/** The summary beside the crewmate being read; DOM, never canvas text. */
export const crewSummary = () => document.querySelector<HTMLElement>("[data-crew-summary]");

/** The task id of the crewmate the pointer (or the keyboard) is on, or null. */
const crewInspecting = () =>
  document.querySelector("[data-crew-formation]")?.getAttribute("data-crew-inspecting") ?? null;

/** After the paint that follows the last input. */
const nextFrame = () =>
  new Promise<void>((resolve) =>
    requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
  );

/**
 * Point at a crewmate's cartridge the way a person does, as the journeys'
 * `pointAtCrewmate` does (tests/e2e/crew.ts): once it has landed at its
 * place on the table. Returns the task id the pointer is on and where it was
 * left resting.
 */
export async function pointAtCrewmate(): Promise<{ id: string; x: number; y: number }> {
  let placed = "";
  await expect
    .poll(
      () => {
        placed = nearCrew().dataset.cartridgesAt?.split(" ")[0] ?? "";
        return placed;
      },
      { message: "No crewmate's cartridge has landed on the table", timeout: 30_000 },
    )
    .toMatch(/./);
  const [id = "", at = ""] = placed.split(/:(?=[^:]*$)/);
  const [x = 0, y = 0] = at.split(",").map(Number);
  const formation = document.querySelector<HTMLElement>("[data-crew-formation]");
  if (!formation) throw new Error("The stage drew no crew formation");
  let point = { x: 0, y: 0 };
  // The scene may still be gliding to its fit, so each try reads where it stands now.
  await expect
    .poll(async () => {
      const { left, top, width, height } = formation.getBoundingClientRect();
      const scale = width / formation.offsetWidth;
      point = { x: left + width / 2 + x * scale, y: top + height / 2 + y * scale };
      await userEvent.hover(document.documentElement, { position: point, force: true });
      await nextFrame();
      return crewInspecting();
    })
    .toBe(id);
  return { id, ...point };
}
