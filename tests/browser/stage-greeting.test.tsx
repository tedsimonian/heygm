import { SMALLEST_WINDOW } from "@shared/smallestWindow";
import { STAGE_GREETING_TITLE } from "@shared/stageGreeting";
import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { fakeBridge } from "./bridge";
import { freshHome, subscribed } from "./freshHome";
import { messageBox } from "./prompt";
import { openSize, openWindow } from "./window";

const part = <T extends HTMLElement = HTMLElement>(selector: string): T => {
  const found = document.querySelector<T>(selector);
  if (!found) throw new Error(`The window shows no ${selector}`);
  return found;
};
const shows = (selector: string) =>
  expect.poll(() => document.querySelector(selector)).not.toBeNull();
const box = () => part<HTMLTextAreaElement>('[data-game-text="pitch"]');

/**
 * The start of a first game (docs/first-launch.md, "The first game"): it
 * stands on a stage-greeted profile while the gate is closed, no turn has been
 * accepted, no card is up and there is no game; it fits the smallest window,
 * asks before it sends, and leaves with the first turn.
 */
test("the first game's start fits the smallest window, asks before it sends, and leaves on the first turn", async () => {
  const home = subscribed(await freshHome());
  home["inf:app:first-run"] = {
    welcomedAt: 1000,
    firstTurnAt: null,
    welcomeState: "consumed",
    greetingState: "stage",
    gateOpen: false,
  };
  home["inf:game:list"] = [];
  let pickerCalls = 0;
  const bridge = fakeBridge({
    ...home,
    "inf:converse": () => ({ ok: true }),
    "inf:app:choose-folder": () => {
      pickerCalls += 1;
      return "/tmp/my-game";
    },
    "inf:game:look": () => {
      throw new Error("HeyGM could not read that folder.");
    },
  });

  await openSize();
  await openWindow(bridge);
  await shows('[data-game-start-screen="home"]');
  expect(part("[data-game-start-screen] h1").textContent).toBe(STAGE_GREETING_TITLE);
  // One box at a time: the message box gives its place up.
  expect(messageBox()).toBeNull();
  await expect.poll(() => document.activeElement).toBe(box());

  await page.viewport(SMALLEST_WINDOW.width, SMALLEST_WINDOW.height);
  for (const way of [
    '[data-game-text="pitch"]',
    '[data-game-way="idea"]',
    '[data-game-way="existing"]',
    "[data-game-ideas]",
  ]) {
    const { top, bottom } = part(way).getBoundingClientRect();
    expect(top, way).toBeGreaterThanOrEqual(0);
    expect(bottom, way).toBeLessThanOrEqual(SMALLEST_WINDOW.height);
  }
  await openSize();

  // With nothing in the box, the button says what to do and starts nothing.
  await userEvent.click(part('[data-game-way="idea"]'));
  await expect.poll(() => part("[data-game-say]").textContent).not.toBe("");
  expect(document.activeElement).toBe(box());

  // A folder that cannot be read says so and keeps the way back.
  await userEvent.click(part('[data-game-way="existing"]'));
  await shows("[data-game-pick-folder]");
  await userEvent.click(part("[data-game-pick-folder]"));
  await shows("[data-game-error]");
  expect(pickerCalls).toBe(1);
  await userEvent.keyboard("{Escape}");
  await shows('[data-game-start-screen="home"]');

  // On a view of another computer there is no folder to choose here.
  bridge.push("inf:devices:this-mac", {
    role: "view",
    name: "Mac mini",
    address: "192.168.1.30",
    joinedAt: 0,
    contact: "in-reach",
    readOnly: null,
    heardAt: null,
    caughtUp: 1,
  });
  await userEvent.click(part('[data-game-way="existing"]'));
  await shows("[data-game-clone]");
  expect(document.querySelector("[data-game-pick-folder]")).toBeNull();
  await userEvent.keyboard("{Escape}");
  await shows('[data-game-start-screen="home"]');

  // The yellow button starts paid work, so it asks first and makes nothing yet.
  await userEvent.fill(box(), "A moth that carries letters");
  await userEvent.click(part('[data-game-way="idea"]'));
  await shows('[data-game-sure="yes"]');
  await shows("[data-game-cost-limit]");
  expect(bridge.requests("inf:repos:setup")).toHaveLength(0);
  await userEvent.keyboard("{Escape}");
  await shows('[data-game-start-screen="home"]');
  expect(box().value).toBe("A moth that carries letters");

  await userEvent.fill(box(), "What can you do?");
  await userEvent.keyboard("{Enter}");
  await shows('[data-game-sure="talk"]');
  expect(bridge.requests("inf:converse")).toHaveLength(0);
  await userEvent.click(part('[data-game-sure="talk"]'));
  await expect.poll(() => bridge.requests("inf:converse").length).toBe(1);
  await expect.poll(() => document.querySelector("[data-game-start-screen]")).toBeNull();
  await expect.poll(messageBox).not.toBeNull();
});
