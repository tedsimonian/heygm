import type { ThisMac } from "@shared/devices";
import * as m from "@shared/i18n/messages.generated";
import { SMALLEST_WINDOW } from "@shared/smallestWindow";
import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { fakeBridge } from "./bridge";
import { seededHome, subscribed } from "./freshHome";
import { openWindow } from "./window";

/**
 * A person's report on a window that controls another computer: "the text
 * line is just too long", its words running under the All projects pill.
 * At the smallest window, with that computer's long name and the work notice
 * folded into the bar, the pill, the name and the folded line stand beside
 * each other and stop short of the bar's own words: the name is cut, and the
 * folded line stays whole and pressable.
 */

const PROJECTS = [
  { repoId: "repo-inf", name: "heygm", key: "INF" },
  { repoId: "repo-web", name: "website", key: "WEB" },
  { repoId: "repo-lab", name: "quota-lab", key: "LAB" },
];

/** This computer controls the other one and runs its work, which macOS refused to start. */
const CONTROLLING: ThisMac = {
  role: "view",
  name: "Alexandria's MacBook Pro (2)",
  address: "192.168.1.20",
  joinedAt: 1,
  contact: "in-reach",
  readOnly: null,
  heardAt: 1,
  caughtUp: 0,
  runsWork: true,
  workSetup: { state: "blocked", reason: "background-off" },
};

const box = (selector: string) => {
  const element = document.querySelector<HTMLElement>(selector);
  return element ? element.getBoundingClientRect() : null;
};

test("the bar's left part keeps to itself at the smallest window", async () => {
  const home = subscribed(await seededHome({ projects: PROJECTS }));
  const bridge = fakeBridge(home);
  bridge.answer("inf:devices:this-mac", CONTROLLING);
  await page.viewport(SMALLEST_WINDOW.width, SMALLEST_WINDOW.height);
  await openWindow(bridge);
  await expect.poll(() => box("[data-project-focus-pill]")).not.toBeNull();
  await expect.poll(() => box("[data-remote-control]")).not.toBeNull();

  // Section: Not now folds the work notice into the bar, beside the other computer's name.
  await expect
    .element(page.getByRole("button", { name: m.viewWorkNotNow(), exact: true }))
    .toBeVisible();
  await userEvent.click(page.getByRole("button", { name: m.viewWorkNotNow(), exact: true }));
  await expect.poll(() => box("[data-work-setup-line]")).not.toBeNull();

  // Section: the pill, the name, the folded line and the bar's words follow each other, none over another.
  const parts = [
    "[data-project-focus-pill]",
    "[data-remote-control]",
    "[data-work-setup-line]",
    "[data-topbar-nav]",
  ];
  await expect
    .poll(() => {
      const boxes = parts.map(box);
      return Math.min(
        ...boxes.slice(1).map((next, at) => (next?.left ?? 0) - (boxes[at]?.right ?? Infinity)),
      );
    })
    .toBeGreaterThanOrEqual(0);
  const work = box("[data-work-setup-line]") as DOMRect;
  const name = document.querySelector<HTMLElement>("[data-remote-control] .fm-remote-name");
  expect(name?.textContent).toBe(CONTROLLING.name);
  // The name gives up its room, cut short, and the folded line keeps its words.
  expect((name as HTMLElement).scrollWidth).toBeGreaterThan((name as HTMLElement).clientWidth);
  const fold = document.querySelector<HTMLElement>("[data-work-setup-line] button") as HTMLElement;
  expect(fold.scrollWidth).toBeLessThanOrEqual(fold.clientWidth);
  const hit = document.elementFromPoint(work.left + work.width / 2, work.top + work.height / 2);
  expect(fold.contains(hit)).toBe(true);
});
