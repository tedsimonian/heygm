import { expect, test } from "vitest";
import { commands, userEvent } from "vitest/browser";
import { openStudioOnComputers } from "./studioWindow";

/**
 * docs/studio-stage.md: every place on the board is reached by keyboard. The
 * camera can leave a computer outside the room the panels, the top bar and
 * the message box leave, so Tab to one while browsing the studio moves the
 * scene until it stands inside.
 */

const target = (id: string) => {
  const button = document
    .querySelector(`[data-computer-cluster="${id}"]`)
    ?.closest<HTMLElement>("[data-studio-place]");
  if (!button) throw new Error(`The stage has no button for ${id}`);
  return button;
};

/** The room's sides, as the stage outlines the room while it is browsed. */
function room() {
  const edge = (side: string) =>
    Number.parseFloat(
      document.documentElement.style.getPropertyValue(`--studio-outline-${side}`) || "NaN",
    );
  return { left: edge("left"), right: innerWidth - edge("right") };
}

/** How far a computer's button stands to the side of the room, px; 0 when it is whole inside. */
function outside(id: string): number {
  const box = target(id).getBoundingClientRect();
  const { left, right } = room();
  return Math.max(0, left - box.left, box.right - right);
}

const COMPUTERS = ["computer-1", "computer-2", "computer-3", "computer-4", "computer-5"];

test("Tab to a computer the camera left outside the room brings it into the room", async () => {
  await commands.emulateReducedMotion("reduce");
  await openStudioOnComputers(COMPUTERS.length, COMPUTERS);
  await expect
    .poll(() => document.querySelectorAll("[data-computer-cluster]").length, { timeout: 30_000 })
    .toBe(COMPUTERS.length);

  const right = (id: string) => target(id).getBoundingClientRect().right;
  const farthest = COMPUTERS.reduce((far, id) => (right(id) > right(far) ? id : far));
  window.dispatchEvent(new Event("gm:browse-studio"));
  expect(document.documentElement.hasAttribute("data-studio-browsing")).toBe(true);
  // Close up the board is wider than the smallest window's room, so moved
  // aside as far as it goes the scene leaves the last computer out.
  for (let press = 0; press < 8; press++) await userEvent.keyboard("=");
  for (let press = 0; press < 8; press++) await userEvent.keyboard("{ArrowRight}");
  await expect.poll(() => outside(farthest)).toBeGreaterThan(10);

  for (let press = 0; press < 40; press++) {
    if (document.activeElement === target(farthest)) break;
    await userEvent.keyboard("{Tab}");
  }
  expect(document.activeElement).toBe(target(farthest));
  await expect.poll(() => outside(farthest)).toBeLessThan(1);
});
