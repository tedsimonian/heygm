import type { TaskView } from "@shared/tasks";
import type { Stand } from "./layout";

// The kinds of job that have a place on the table, what says a task's kind,
// and where the console stands. ./layout.ts says where everything else lies.

/** The kinds of job, in the order their slot boxes stand: the row behind the console, then the row in front. */
export const JOB_PLACES = ["art", "story", "levels", "sound", "code", "tests"] as const;
export type JobPlace = (typeof JOB_PLACES)[number];

/**
 * The kind of job a task is: the first of its tags that names one, by the
 * tag's exact word. A check of another task's work is a test; untagged work is code.
 */
export function jobPlaceOf(task: Pick<TaskView, "tags" | "reviewOf"> | undefined): JobPlace {
  for (const tag of task?.tags ?? []) {
    const name = tag.name.toLowerCase();
    const place = JOB_PLACES.find((known) => known === name);
    if (place) return place;
  }
  return task?.reviewOf ? "tests" : "code";
}

/**
 * The lamps a cartridge has lit, one for each step its task's record shows is
 * behind it: its change saved, reviewed, checked, and joined to the game.
 */
export function savedSteps(task: Pick<TaskView, "delivery"> | undefined): number {
  const change = task?.delivery;
  if (!change) return 0;
  const joined = change.landedMode !== undefined || change.ci === "merged";
  return [
    joined || change.headSha !== undefined || change.prNumber !== undefined,
    joined || change.reviewVerdict === "pass",
    joined || change.ci === "green",
    joined,
  ].filter(Boolean).length;
}

/** The console's foot. Its picture stands up from here, so its middle is seen in the world's middle. */
export const CONSOLE = { x: 0, y: -1.13, size: 0.74 } as const;

/** Inside the console, where a cartridge starts and ends. */
export const IN_CONSOLE: Stand = { x: CONSOLE.x, y: CONSOLE.y + 0.02, z: 1.3, k: 0.8 };
