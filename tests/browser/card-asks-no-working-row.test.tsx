import type { TaskBoard } from "@shared/tasks";
import { expect, test } from "vitest";
import { page } from "vitest/browser";
import { fakeBridge } from "./bridge";
import { seededHome, subscribed } from "./freshHome";
import { answerStack, stageAtRest } from "./stack";
import { openWindow } from "./window";

/** The seeded task and its card (tests/helpers/browserHomes/card-working-before-thread.ts), here with choices. */
const WORKING_TASK = "working-before-thread";
const TITLE = "Plan: a bigger preview";
const DOING = "Rendering the preview at 1280 px";

test("a card that asks something shows no working row under its question", async () => {
  const home = subscribed(
    await seededHome({ title: TITLE, firstmateTitle: "Ship the login fix", doing: DOING }),
  );
  const bridge = fakeBridge(home);
  answerStack(bridge, home);
  const board = home["inf:tasks:board"] as TaskBoard;
  bridge.answer("inf:tasks:board", {
    ...board,
    tasks: board.tasks.map((task) =>
      task.id === WORKING_TASK ? { ...task, activity: "running" as const } : task,
    ),
  });
  await page.viewport(1280, 800);
  await openWindow(bridge);
  await expect
    .element(page.getByRole("button", { name: "Approve and build", exact: true }))
    .toBeVisible();
  await stageAtRest();
  expect(document.querySelector("[data-working-cue]")).toBeNull();
});
