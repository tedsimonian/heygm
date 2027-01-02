import { expect, test } from "vitest";
import { commands, page, userEvent } from "vitest/browser";
import { openStudioOnComputers } from "./studioWindow";

/**
 * docs/studio-stage.md, "Looking closer": the wheel comes closer at the
 * pointer, a double click by a step, a drag moves the board, and a small bar
 * in the corner of its room leads back to the whole of it. The view is kept
 * for the next start.
 */

const formation = () => {
  const element = document.querySelector<HTMLElement>("[data-studio-formation]");
  if (!element) throw new Error("The stage drew no studio formation");
  const box = element.getBoundingClientRect();
  return {
    x: box.left + box.width / 2,
    y: box.top + box.height / 2,
    scale: box.width / element.offsetWidth,
  };
};
const bar = () => document.querySelector<HTMLElement>("[data-studio-view] button");
const kept = () => localStorage.getItem("heygm.boardView");
/** The stage under a point, as the wheel's own target. */
const stage = (x: number, y: number) => document.elementFromPoint(x, y) ?? document.body;
const wheel = (x: number, y: number, over: WheelEventInit) =>
  stage(x, y).dispatchEvent(
    new WheelEvent("wheel", {
      clientX: x,
      clientY: y,
      bubbles: true,
      cancelable: true,
      ...over,
    }),
  );

test("the board comes closer where the pointer is, moves, and is reset by one press", async () => {
  await commands.emulateReducedMotion("no-preference");
  localStorage.removeItem("heygm.boardView");
  await openStudioOnComputers(3, ["computer-1", "computer-2", "computer-3"]);
  await expect.poll(() => document.querySelectorAll("[data-computer-cluster]").length).toBe(3);
  let rest = formation();
  await expect
    .poll(async () => {
      const before = rest;
      await new Promise((resolve) => setTimeout(resolve, 200));
      rest = formation();
      return Math.abs(rest.scale - before.scale) + Math.abs(rest.x - before.x);
    })
    .toBeLessThan(0.001);
  expect(bar(), "the whole board needs no bar").toBeNull();

  // Level with the board's middle: while the board is lower than its room it stays centered there.
  // Three steps of a wheel, added up while the first still glides.
  const at = { x: Math.round(rest.x + 60), y: Math.round(rest.y) };
  const point = ({ x, y, scale }: typeof rest) => [(at.x - x) / scale, (at.y - y) / scale];
  for (let step = 0; step < 5; step++) wheel(at.x, at.y, { deltaY: -100 });
  await expect.poll(() => formation().scale / rest.scale).toBeGreaterThan(2);
  await expect.poll(() => bar() !== null).toBe(true);
  const close = formation();
  const [x = 0, y = 0] = point(close);
  expect(x).toBeCloseTo(point(rest)[0] ?? 0, 0);
  expect(y).toBeCloseTo(point(rest)[1] ?? 0, 0);

  // Out again, never further than the whole board, which puts the bar away.
  for (let step = 0; step < 8; step++) wheel(at.x, at.y, { deltaY: 100 });
  await expect.poll(() => bar()).toBeNull();
  expect(formation().scale).toBeCloseTo(rest.scale, 3);
  expect(kept()).toBeNull();

  // A pinch follows the fingers at once.
  wheel(at.x, at.y, { deltaY: -20, ctrlKey: true });
  expect(formation().scale / rest.scale).toBeCloseTo(Math.exp(0.2), 2);
  await expect.element(page.getByRole("button", { name: "Reset view" })).toBeVisible();

  // The bar's buttons, and the arrow keys while one of them has the keyboard.
  await userEvent.click(page.getByRole("button", { name: "Zoom in" }));
  await expect.poll(() => formation().scale / rest.scale).toBeGreaterThan(1.65);
  await new Promise((resolve) => setTimeout(resolve, 400));
  const before = formation();
  await userEvent.keyboard("{ArrowRight}");
  await expect.poll(() => formation().x).toBeLessThan(before.x - 40);
  expect(kept()).not.toBeNull();

  await userEvent.click(page.getByRole("button", { name: "Reset view" }));
  await expect.poll(() => bar()).toBeNull();
  const back = formation();
  expect(back.scale).toBeCloseTo(rest.scale, 3);
  expect(back.x).toBeCloseTo(rest.x, 0);
  expect(back.y).toBeCloseTo(rest.y, 0);
  expect(kept()).toBeNull();

  // Closest is where the bar stops, and says so.
  for (let step = 0; step < 20; step++) wheel(at.x, at.y, { deltaY: -100 });
  await expect.poll(() => formation().scale).toBeCloseTo(2, 2);
  await expect.element(page.getByRole("button", { name: "Zoom in" })).toBeDisabled();
});
