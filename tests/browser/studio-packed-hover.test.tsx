import type { DeviceView } from "@shared/devices";
import { SMALLEST_WINDOW } from "@shared/smallestWindow";
import { expect, test } from "vitest";
import { commands, page, userEvent } from "vitest/browser";
import { fakeBridge } from "./bridge";
import { seededHome, subscribed } from "./freshHome";
import { studioOnTable } from "./studio";
import { openWindow } from "./window";

/**
 * Hover targets follow the drawn size. Ninety-six resting studio
 * fill the tray, whose cartridges lie closer together than their keyboard targets of
 * at least 24 px, so a neighbour's target can cover a cartridge's painted
 * middle. Pointing or pressing there reads the helper drawn there.
 *
 * Data: 96 idle studio seeded on this computer through the core's own task
 * store, beside one paired work computer in reach.
 * Reduced motion holds the painted center still from measurement through press.
 * Completion: the formation's inspection, the focused button and the open record.
 * Platform prerequisites: none.
 * Shared resources: none beyond the page this file draws its one window in.
 */

const STUDIO = 96;
/** The tray shows this many of them, and a number counts the others. */
const SHOWN = 8;
const PEER: DeviceView = {
  id: "mini",
  kind: "mac",
  name: "Mac mini",
  pairedAt: 1_700_000_000_000,
  onThisMac: false,
  inReach: true,
  seenAt: 1_700_000_100_000,
  tasks: 0,
  runs: [],
};

const nextFrame = () =>
  new Promise<void>((resolve) =>
    requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
  );
const inspecting = () =>
  document.querySelector("[data-studio-formation]")?.getAttribute("data-studio-inspecting") ?? null;

const glyphTargets = () =>
  [
    ...document.querySelectorAll<HTMLButtonElement>(
      ".gm-computer-studio-target[data-studio-model-name]",
    ),
  ].filter((button) => !button.hidden);

async function openPacked() {
  await commands.emulateReducedMotion("reduce");
  const bridge = fakeBridge(subscribed(await seededHome({ studio: STUDIO })));
  bridge.answer("gm:devices:list", () => [PEER]);
  await page.viewport(SMALLEST_WINDOW.width, SMALLEST_WINDOW.height);
  await openWindow(bridge);
  await expect
    .poll(studioOnTable, {
      timeout: 30_000,
    })
    .toBe(STUDIO);
  await expect.poll(() => glyphTargets().length, { timeout: 30_000 }).toBe(SHOWN);
}

// The focus brackets surround the painted glyph independently of its offset name button.
async function coveredHelper() {
  for (const target of glyphTargets()) {
    const id = target.dataset.studioModelName;
    target.focus({ preventScroll: true });
    const placed = () =>
      document.querySelector<HTMLElement>(`[data-placed] > [data-studio-target="${id}"]`);
    await expect.poll(placed).not.toBeNull();
    const brackets = placed();
    if (!brackets) throw new Error(`lost the painted brackets of ${id}`);
    const box = brackets.getBoundingClientRect();
    const x = box.left + box.width / 2,
      y = box.top + box.height / 2;
    target.blur();
    await nextFrame();
    const owner = document
      .elementFromPoint(x, y)
      ?.closest<HTMLElement>(".gm-computer-studio-target")?.dataset.studioModelName;
    if (id && owner && owner !== id) return { id, x, y };
  }
  throw new Error("no painted helper's centre is under a neighbour's target");
}

test("pressing a covered helper in the packed case focuses and opens the painted task", async () => {
  await openPacked();
  const covered = await coveredHelper();
  await userEvent.hover(document.documentElement, {
    position: { x: covered.x, y: covered.y },
    force: true,
  });
  await nextFrame();
  expect(inspecting()).toBe(covered.id);

  // A pressed button takes focus, and the stage shows the focused helper
  // before the hovered one, so the press must focus no neighbour's button.
  const pressFocused: string[] = [];
  const onFocus = (event: FocusEvent) => {
    const id = (event.target as Element).getAttribute?.("data-studio-model-name");
    if (id) pressFocused.push(id);
  };
  document.addEventListener("focusin", onFocus);
  await userEvent.click(document.documentElement, {
    position: { x: covered.x, y: covered.y },
    force: true,
  });
  document.removeEventListener("focusin", onFocus);
  await expect
    .poll(() => document.querySelector("[data-task-record]")?.getAttribute("data-task-record"))
    .toBe(covered.id);
  expect(pressFocused).toEqual([covered.id]);
});
