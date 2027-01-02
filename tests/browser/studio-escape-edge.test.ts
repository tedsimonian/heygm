import { expect, test } from "vitest";
import { commands, userEvent } from "vitest/browser";
import { nearStudio, studioOnTable } from "./studio";
import { openStudioWindow } from "./studioWindow";

/**
 * Escape closes the summary of the helper under the pointer until the pointer
 * leaves that helper. A pointer that rests on it keeps it a little past where
 * it was first reached, so a move out there has not left it.
 */

const nextFrame = () =>
  new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done())));
const inspecting = () =>
  document.querySelector("[data-studio-formation]")?.getAttribute("data-studio-inspecting") ?? null;

test("a summary closed with Escape stays closed while the pointer moves about on its helper", async () => {
  await commands.emulateReducedMotion("reduce");
  const studio = await openStudioWindow();
  studio.arrive();
  await expect.poll(studioOnTable).toBe(1);
  await expect.poll(() => nearStudio().dataset.cartridgesAt).toBeTruthy();
  const at = nearStudio().dataset.cartridgesAt ?? "";
  const [left = 0, top = 0] = at
    .slice(at.lastIndexOf(":") + 1)
    .split(",")
    .map(Number);
  const formation = document.querySelector<HTMLElement>("[data-studio-formation]");
  if (!formation) throw new Error("The stage drew no studio");
  const box = formation.getBoundingClientRect();
  const scale = box.width / formation.offsetWidth;
  const x = box.left + box.width / 2 + left * scale;
  const y = box.top + box.height / 2 + top * scale;

  const pointAt = async (away: number) => {
    await userEvent.hover(document.documentElement, {
      position: { x, y: y + away },
      force: true,
    });
    await nextFrame();
    return inspecting();
  };
  // Coming from outside, the helper is first reached here.
  let reached = 160;
  while ((await pointAt(reached)) === null) reached -= 4;
  expect(reached).toBeGreaterThan(0);
  // Held from inside, it is kept a little past that, by a share of its own reach.
  const past = reached * 1.25;
  expect(await pointAt(0)).not.toBeNull();
  expect(await pointAt(past)).not.toBeNull();

  await userEvent.keyboard("{Escape}");
  await nextFrame();
  expect(inspecting()).toBeNull();
  expect(await pointAt(past)).toBeNull();
  expect(await pointAt(reached - 2)).toBeNull();

  // Off the helper and back on, it opens again.
  await pointAt(160);
  expect(await pointAt(0)).not.toBeNull();
});
