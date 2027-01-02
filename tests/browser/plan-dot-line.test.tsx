import type { PlanItem } from "@shared/taskPlan";
import type { TaskDetail } from "@shared/tasks";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { expect, onTestFinished, test } from "vitest";
import { RestCard } from "../../src/renderer/src/character/studio/StudioSummary";
import { speak } from "./languageSweep";
import "../../src/renderer/src/design/styles.css";
import "../../src/renderer/src/character/studio/summary.css";

/**
 * A job's pop-up shows its steps as a row of blocks (Ted, 2 January 2027: "A.
 * Picture first"): one for each step that was not skipped, side by side in
 * reading order, inside the pop-up, with a color of its own for done, being
 * worked on and still to come.
 *
 * Data: plans of four and of fifteen steps with every state beside every other.
 * Layer: the pop-up in one page with the window's stylesheets, in both themes
 * and both reading directions.
 * Platform prerequisites: none.
 * Shared resources: none beyond the page this file draws in.
 */

const STATES = ["done", "skipped", "done", "current", "next"] as const;
const plan = (count: number): PlanItem[] =>
  Array.from({ length: count }, (_, at) => {
    const state = at < STATES.length - 1 ? STATES[at] : "next";
    return { label: `Step ${at + 1}`, short: `S${at + 1}`, state } as PlanItem;
  });

function blockFaults(items: PlanItem[], rightToLeft: boolean): string[] {
  const at = Date.now();
  const task = {
    id: "t1",
    key: "SCR-1",
    title: "Prepare the next release",
    status: "active",
    activity: "running",
    workPosture: { state: "active", reason: "turn" },
    flags: { blocked: false, held: false, needsYou: false, ready: false },
    blockedBy: [],
    cards: [],
    activityLog: [],
    plan: { at, items: items.map((item) => ({ ...item, since: at })) },
  } as unknown as TaskDetail;
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  try {
    flushSync(() => root.render(<RestCard row={task} detail={task} board={[]} />));
    const kept = items.filter(({ state }) => state !== "skipped");
    const blocks = [...host.querySelectorAll<HTMLElement>(".blocks [data-plan-item]")];
    expect(blocks.map((block) => block.dataset.planItem)).toEqual(kept.map(({ state }) => state));
    const edge = host.querySelector("[data-studio-summary]")?.getBoundingClientRect();
    if (!edge) throw new Error("No pop-up");
    const boxes = blocks.map((block) => block.getBoundingClientRect());
    const faults = boxes.flatMap((box, index) => {
      const before = boxes[index - 1];
      const apart = !before || (rightToLeft ? box.right < before.left : before.right < box.left);
      return [
        ...(apart ? [] : [`block ${index + 1} is not past the one before it`]),
        ...(box.left > edge.left && box.right < edge.right
          ? []
          : [`block ${index + 1} is outside`]),
        ...(box.width >= 3 ? [] : [`block ${index + 1} is ${box.width}px wide`]),
      ];
    });
    const colors = new Map(
      blocks.map((block) => [block.dataset.planItem, getComputedStyle(block).backgroundColor]),
    );
    if (new Set(colors.values()).size !== 3) faults.push("two states share a color");
    return faults;
  } finally {
    root.unmount();
    host.remove();
  }
}

test("a job's steps stand as blocks in reading order, each state in its own color", () => {
  onTestFinished(() => {
    speak("en");
    delete document.documentElement.dataset.theme;
  });
  const faults: string[] = [];
  for (const theme of ["dark", "light"])
    for (const tag of ["en", "ar"])
      for (const count of [5, 15]) {
        document.documentElement.dataset.theme = theme;
        speak(tag);
        faults.push(
          ...blockFaults(plan(count), tag === "ar").map(
            (fault) => `${theme}, ${tag}, ${count} steps: ${fault}`,
          ),
        );
      }
  expect(faults).toEqual([]);
});
