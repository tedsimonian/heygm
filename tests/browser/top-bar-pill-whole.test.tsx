import * as m from "@shared/i18n/messages.generated";
import { SMALLEST_WINDOW } from "@shared/smallestWindow";
import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { fakeBridge } from "./bridge";
import { seededHome, subscribed } from "./freshHome";
import { openWindow } from "./window";

/** A game's name as long as people give them. */
const GAME = "Moth Post and the Lamps of the Northern Ferry";

const PROJECTS = [
  { repoId: "repo-moth", name: GAME, key: "MOTH" },
  { repoId: "repo-web", name: "website", key: "WEB" },
  { repoId: "repo-lab", name: "quota-lab", key: "LAB" },
];

const WORK = [
  { id: "moth-1", title: "Draw the lamp shop", repoId: "repo-moth" },
  { id: "web-1", title: "Refresh the pricing page", repoId: "repo-web" },
  { id: "lab-1", title: "Read the quota ledger again", repoId: "repo-lab" },
];

const all = (selector: string) => [...document.querySelectorAll<HTMLElement>(selector)];

/**
 * In the smallest window the game's button was cut in the middle: the number
 * of things that wait and the arrow were gone. Its name gives up the room.
 */
test("the chosen game's button keeps its count and arrow in the smallest window", async () => {
  const home = subscribed(
    await seededHome({ projects: PROJECTS, work: WORK, waitsOn: ["moth-1", "web-1", "lab-1"] }),
  );
  const bridge = fakeBridge(home);
  bridge.answer("inf:settings:layout:set", (layout) => layout);
  await page.viewport(SMALLEST_WINDOW.width, SMALLEST_WINDOW.height);
  await openWindow(bridge);
  const board = home["inf:tasks:board"];
  if (!board || typeof board === "function") throw new Error("The seeded home read no board");
  bridge.push("inf:tasks", board);

  await expect.poll(() => all("[data-project-focus-pill]").length).toBe(1);
  await userEvent.click(all("[data-project-focus-pill]")[0] as HTMLElement);
  await expect.poll(() => all('[data-project-focus-option="MOTH"]').length).toBe(1);
  await userEvent.click(all('[data-project-focus-option="MOTH"]')[0] as HTMLElement);
  await expect.poll(() => all("[data-pf-focused]").length).toBe(1);
  await expect
    .poll(() => all("[data-project-focus-elsewhere]")[0]?.textContent)
    .toBe(m.shellProjectWaitingElsewhere({ count: 2 }));

  // Section: the name is cut short, and everything after it stays whole inside the button.
  const pill = all("[data-project-focus-pill]")[0] as HTMLElement;
  const name = pill.querySelector<HTMLElement>(".fm-pf-name") as HTMLElement;
  expect(name.textContent).toBe(GAME);
  await expect.poll(() => name.scrollWidth - name.clientWidth).toBeGreaterThan(0);
  const parts = [...pill.children].filter((part) => part !== name) as HTMLElement[];
  expect(parts.length).toBeGreaterThanOrEqual(2);
  for (const part of parts) {
    const { left, right, top, bottom, width } = part.getBoundingClientRect();
    expect(width).toBeGreaterThan(0);
    expect(right).toBeLessThanOrEqual(pill.getBoundingClientRect().right);
    expect(part.scrollWidth).toBeLessThanOrEqual(part.clientWidth + 1);
    const hit = document.elementFromPoint((left + right) / 2, (top + bottom) / 2);
    expect(pill.contains(hit)).toBe(true);
  }
  // Nothing of the game's part reaches the bar's words.
  const last = all("[data-project-focus-clear]")[0]?.getBoundingClientRect().right ?? Infinity;
  const nav = all("[data-topbar-nav]")[0]?.getBoundingClientRect().left ?? 0;
  expect(last).toBeLessThanOrEqual(nav);
});
