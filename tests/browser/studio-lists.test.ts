import type { TaskView } from "@shared/tasks";
import { beforeEach, expect, inject, test } from "vitest";
import { commands, page, userEvent } from "vitest/browser";
import { fakeBridge } from "./bridge";
import { freshHome, subscribed } from "./freshHome";
import { openWindow } from "./window";

/**
 * docs/studio-stage.md, "The list of an area or a computer": a press on an area
 * or a computer lists who works there, whoever needs the person first, and
 * every way in and out of it works from the keyboard too.
 */

const LEVELS = 8;
/** The one in Levels that needs the person: the last to come, so only its need puts it first. */
const ASKING = `levels-${LEVELS - 1}`;

function studio(): TaskView[] {
  const [task] = inject("studioStory").staffed.tasks;
  if (!task) throw new Error("The studio story's board holds no helper");
  const one = (id: string, area: string, over: Partial<TaskView> = {}): TaskView => ({
    ...task,
    id,
    title: `Work on ${id}`,
    tags: [{ id: area, name: area, by: "person" }],
    activity: "running",
    workPosture: { state: "active", reason: "turn" },
    ...over,
  });
  return [
    ...Array.from({ length: LEVELS }, (_, at) => one(`levels-${at}`, "levels")).map((level) =>
      level.id === ASKING
        ? {
            ...level,
            activity: "idle" as const,
            workPosture: { state: "idle" as const, reason: "guidance" as const },
            answerNoteId: "note-1",
          }
        : level,
    ),
    one("remote", "art", { executionDeviceId: "computer-1" }),
  ];
}

const place = (key: string) => {
  const button = document.querySelector<HTMLElement>(`[data-studio-place="${key}"]`);
  if (!button) throw new Error(`The board has no ${key}`);
  return button;
};
/** A press on a place's name: a press on a cartridge in it opens that one's record. */
const press = (key: string) => {
  const name = place(key).firstElementChild;
  if (!name) throw new Error(`The board does not name ${key}`);
  return userEvent.click(name);
};
const list = () => document.querySelector<HTMLElement>("[data-studio-closer]");
const rows = () =>
  [...(list()?.querySelectorAll("[data-studio-closer-helper]") ?? [])].map((row) =>
    row.getAttribute("data-studio-closer-helper"),
  );
const openedOn = () => list()?.dataset.studioCloser ?? null;
const message = () => document.querySelector<HTMLTextAreaElement>('[name="task-prompt"]');

let opened = false;
/** One window for the whole file (./studioWindow.ts). */
async function open() {
  if (opened) return;
  opened = true;
  await commands.emulateReducedMotion("reduce");
  const { staffed } = inject("studioStory");
  await page.viewport(1200, 800);
  await openWindow(
    fakeBridge({
      ...subscribed(freshHome()),
      "gm:tasks:board": () => ({ ...staffed, tasks: studio() }),
      "gm:devices:list": () => [
        {
          id: "computer-1",
          kind: "mac",
          name: "Desk PC",
          pairedAt: 1_700_000_000_000,
          onThisMac: false,
          inReach: true,
          seenAt: 1_700_000_100_000,
          tasks: 1,
          runs: [],
        },
      ],
    }),
  );
  await expect.poll(() => document.querySelectorAll("[data-computer-cluster]").length).toBe(1);
}

beforeEach(async () => {
  if (list()) await userEvent.keyboard("{Escape}");
});

test("an area lists its studio, whoever needs the person first, and all of them on demand", async () => {
  await open();
  expect(place("levels").getAttribute("aria-label")).toBe(`Levels, ${LEVELS} helpers`);
  await press("levels");
  await expect.poll(openedOn).toBe("levels");
  expect(rows()).toHaveLength(6);
  expect(rows()[0]).toBe(ASKING);
  const lines = [...(list()?.querySelectorAll("li small") ?? [])].map((line) => line.textContent);
  expect(lines[0]).toBe("Levels guy · Needs you");
  expect(lines[1]).toMatch(/ · Working$/);
  await userEvent.click(page.getByRole("button", { name: `Show all ${LEVELS}` }));
  await expect.poll(() => rows().length).toBe(LEVELS);
});

test("Enter opens a list, Tab goes into it, and Escape leads back to where it was", async () => {
  await open();
  place("levels").focus();
  await userEvent.keyboard("{Enter}");
  await expect.poll(openedOn).toBe("levels");
  expect(list()?.contains(document.activeElement)).toBe(true);
  await userEvent.keyboard("{Tab}");
  expect(list()?.contains(document.activeElement)).toBe(true);
  await userEvent.keyboard("{Escape}");
  await expect.poll(list).toBeNull();
  expect(document.activeElement).toBe(place("levels"));
});

test("a press elsewhere closes a list, and one on a computer opens that one's", async () => {
  await open();
  await press("levels");
  await expect.poll(openedOn).toBe("levels");
  await press("@computer-1");
  await expect.poll(openedOn).toBe("@computer-1");
  expect(rows()).toEqual(["remote"]);
  expect(list()?.getAttribute("aria-label")).toBe("Desk PC");
  await userEvent.click(document.querySelector("[data-studio-scene]") ?? document.body, {
    position: { x: 2, y: 2 },
    force: true,
  });
  await expect.poll(list).toBeNull();
});

test("an area with nobody starts a message about it, after what was typed", async () => {
  await open();
  const input = message();
  if (!input) throw new Error("The window drew no message box");
  await userEvent.fill(input, "The village is too dark.");
  await press("sound");
  await expect.poll(openedOn).toBe("sound");
  await userEvent.click(page.getByRole("button", { name: "Ask your GM for Sound" }));
  await expect.poll(list).toBeNull();
  expect(message()?.value).toMatch(/^The village is too dark\.\n\n.*Sound.* $/);
  await expect.poll(() => document.activeElement).toBe(message());
});
