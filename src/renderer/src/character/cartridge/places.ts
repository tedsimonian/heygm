import type { TaskView } from "@shared/tasks";
import { type WorkArea, workAreaOf } from "@shared/workAreas";

// Where everything stands on the table (./camera.ts has the units): the
// console at the left, six slot boxes for the six kinds of job, an open case
// for resting cartridges, and a mat of its own for each other computer.

/** The kinds of job are the areas of a game's work. */
export type JobPlace = WorkArea;

/** The slot boxes, in the order they stand: a row of three, then the row nearer. */
export const BOXES = ["art", "story", "levels", "sound", "code", "tests"] as const;
export type Box = (typeof BOXES)[number];

/** The box each area's work stands at: its own, or for an area with none, the nearest kind's. */
export const BOX_OF: Readonly<Record<JobPlace, Box>> = {
  design: "code",
  story: "story",
  levels: "levels",
  ui: "art",
  sound: "sound",
  art: "art",
  animation: "art",
  code: "code",
  tests: "tests",
  release: "code",
};

export const SLOT_BOX: Readonly<Record<Box, { x: number; y: number }>> = {
  art: { x: 0.4, y: 3 },
  story: { x: 3.2, y: 3 },
  levels: { x: 6, y: 3 },
  sound: { x: 0.4, y: -1.8 },
  code: { x: 3.2, y: -1.8 },
  tests: { x: 6, y: -1.8 },
};
/** The copper line every slot box is joined to, and where it reaches the console. */
export const COPPER = { y: 0.6, consoleX: -2.2 } as const;
export const CONSOLE = { x: -3.55, y: 0.75 } as const;

/** Where the other computers' mats stand: two in a column, each further pair a column on. */
const BOARD = [
  { x: 9.4, y: 2 },
  { x: 8.95, y: -3 },
] as const;
const BOARD_COLUMN = 3.5;
export function boardAt(index: number): { x: number; y: number } {
  const { x, y } = BOARD[(index % 2) as 0 | 1];
  return { x: x + Math.floor(index / 2) * BOARD_COLUMN, y };
}

/**
 * The kind of job a task is: the first of its tags that names one, by the
 * tag's exact word, since a tag is the person's own say. A check of another
 * task's work is a test. Other work stands at the area the GM filed it under,
 * and work with none, or with one this build does not know, at Code.
 */
export function jobPlaceOf(
  task: Pick<TaskView, "tags" | "reviewOf" | "area"> | undefined,
): JobPlace {
  for (const tag of task?.tags ?? []) {
    const place = workAreaOf(tag.name);
    if (place) return place;
  }
  if (task?.reviewOf) return "tests";
  return workAreaOf(task?.area) ?? "code";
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

/** A cartridge's stand: its middle's place on the table, and its size next to the picture's own. */
export type Stand = { x: number; y: number; z: number; k: number };

/** A stand in a box of slots at (x, y): three full cartridges, two rows of five smaller ones, or a packed deck. */
export function slotStand(x: number, y: number, at: number, count: number): Stand {
  if (count <= 3) return { x: x + ([0, 0.733, -0.733][at % 3] ?? 0), y: y + 0.1, z: 0.42, k: 0.78 };
  if (count <= 10) {
    const row = Math.floor(at / 5);
    return {
      x: x - 0.88 + (at % 5) * 0.44,
      y: y + 0.1 - row * 0.42,
      z: 0.42 - row * 0.06,
      k: 0.46,
    };
  }
  return packed({ x, y: y + 0.35, z: 0.42 }, 2.1, at, count);
}

/** A stand in the open case: six across, two rows of eight smaller ones, or a packed deck. */
export function caseStand(at: number, count: number): Stand {
  if (count <= 6) return { x: -5.25 + (at % 6) * 0.58, y: -2.75, z: 0.2, k: 0.6 };
  if (count <= 16)
    return { x: -5.35 + (at % 8) * 0.44, y: -2.45 - Math.floor(at / 8) * 0.5, z: 0.2, k: 0.45 };
  return packed({ x: -3.8, y: -2.35, z: 0.2 }, 3.2, at, count);
}

/** Three rows that share a fixed width, however many there are. */
function packed(
  back: { x: number; y: number; z: number },
  width: number,
  at: number,
  count: number,
): Stand {
  const across = Math.ceil(count / 3);
  const step = width / across;
  const row = Math.floor(at / across);
  return {
    x: back.x + ((at % across) - (across - 1) / 2) * step,
    y: back.y - row * 0.4,
    z: back.z,
    k: Math.min(0.4, Math.max(0.24, step)),
  };
}

/** Inside the console, where a cartridge starts and ends. */
export const IN_CONSOLE: Stand = { x: CONSOLE.x, y: CONSOLE.y + 0.02, z: 1.3, k: 0.8 };
