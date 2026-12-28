import type { Reasoning } from "@shared/reasoning";
import type { TaskView } from "@shared/tasks";
import { WORK_AREAS, WORK_FAMILIES, type WorkArea, workAreaOf } from "@shared/workAreas";
import type { Stand } from "./layout";

// The kinds of job that have a place on the table, what says a task's kind,
// and where the console stands. ./layout.ts says where everything else lies.

/** The kinds of job are the areas of a game's work. */
export type JobPlace = WorkArea;

/** What of a task says which kind of job it is. */
export type PlacedTask = Pick<TaskView, "tags" | "reviewOf" | "area">;

/**
 * The kind of job a task names: the first of its tags that names one, by the
 * tag's exact word, since a tag is the person's own say. A check of another
 * task's work is a test. Other work stands at the area the GM filed it under,
 * and a task with none, or with one this build does not know, names no kind.
 */
export function namedPlaceOf(task: PlacedTask | undefined): JobPlace | undefined {
  for (const tag of task?.tags ?? []) {
    const place = workAreaOf(tag.name);
    if (place) return place;
  }
  return task?.reviewOf ? "tests" : workAreaOf(task?.area);
}

/** Where a task's cartridge stands: its kind of job, and Code for one that names none. */
export const jobPlaceOf = (task: PlacedTask | undefined): JobPlace => namedPlaceOf(task) ?? "code";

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
export const IN_CONSOLE: Stand = { x: CONSOLE.x, y: CONSOLE.y + 0.02, z: 0.75, k: 0.8 };

/** Which shell a kind of job has: its family's color, and the plain one for what names no job. */
export const shellOf = (place: JobPlace | null): number =>
  place ? WORK_FAMILIES.indexOf(WORK_AREAS[place].family) : WORK_FAMILIES.length;

/** How many of a cartridge's five plus signs are lit. */
export const PLUSES = 5;
const LIT: Readonly<Record<Reasoning["level"], number>> = {
  default: 0,
  off: 0,
  minimal: 1,
  low: 1,
  medium: 2,
  high: 3,
  xhigh: 4,
  max: PLUSES,
};
/** What a task's cartridge says of its helper: its model's name, and how hard it thinks as plus signs. */
export const runsOf = (
  task: Pick<TaskView, "model" | "reasoning"> | undefined,
  modelName: (model: string) => string,
): { model: string; think: number } => ({
  model: task?.model ? modelName(task.model) : "",
  think: task?.model && task.reasoning ? LIT[task.reasoning.level] : 0,
});
