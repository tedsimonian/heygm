import type { TaskView } from "@shared/tasks";
import { expect, inject, test } from "vitest";
import { commands, page } from "vitest/browser";
import { fakeBridge } from "./bridge";
import { freshHome, subscribed } from "./freshHome";
import { nearStudio } from "./studio";
import { openWindow } from "./window";

/**
 * The studio as cartridges on the GM's table (src/renderer/src/character/cartridge/),
 * from the board's own rows to the painted stage.
 */

const tag = (name: string) => [{ id: name, name, by: "person" as const }];

test("each helper's cartridge stands at its kind of job, and goes home when its task is done", async () => {
  await commands.emulateReducedMotion("reduce");
  const { staffed } = inject("studioStory");
  const [task] = staffed.tasks;
  if (!task) throw new Error("The helpers story's board holds no helper");
  const busy = {
    activity: "running",
    workPosture: { state: "active", reason: "turn" },
  } as const;
  const tasks: TaskView[] = [
    { ...task, ...busy, id: "hero", title: "Hero walk cycle", tags: tag("art"), tier: "high" },
    { ...task, ...busy, id: "tune", title: "Cave music", tags: tag("sound"), tier: "low" },
    { ...task, ...busy, id: "check", title: "Check the jump", reviewOf: "jump" },
    {
      ...task,
      id: "map",
      title: "First level",
      tags: tag("levels"),
      activity: "idle",
      workPosture: { state: "idle", reason: "guidance" },
      answerNoteId: "note-1",
      tier: "premium",
    },
    {
      ...task,
      id: "jump",
      title: "Double jump",
      activity: "idle",
      workPosture: { state: "idle", reason: "inactive" },
    },
  ];
  let board = { ...staffed, tasks };
  const bridge = fakeBridge({ ...subscribed(freshHome()), "gm:tasks:board": () => board });
  await page.viewport(1440, 900);
  await openWindow(bridge);
  await expect
    .poll(() => nearStudio().dataset.cartridges)
    .toBe(
      "check:tests:checking hero:art:working jump:tray:resting map:levels:asking tune:sound:working",
    );

  if (import.meta.env.VITE_SHOT) await page.screenshot({ path: "/tmp/table-dark.png" });
  board = { ...board, seq: board.seq + 10, tasks: tasks.filter((row) => row.id !== "hero") };
  bridge.push("gm:tasks", board);
  await expect.poll(() => nearStudio().dataset.cartridges).not.toContain("hero");
});
