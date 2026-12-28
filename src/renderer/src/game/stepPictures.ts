import type { PathStepId } from "@shared/game/path";

/** A block of dots on a step's label: column, row, columns wide, rows high, color. */
export type Block = readonly [x: number, y: number, w: number, h: number, ink: Ink];
type Ink = "ink" | "yellow" | "red" | "blue" | "green" | "pink";

/** The label is this many dots wide and high. */
export const DOTS = { columns: 15, rows: 11 } as const;

/** One small pixel picture for each step, drawn for HeyGM. */
export const STEP_PICTURES: Readonly<Record<PathStepId, readonly Block[]>> = {
  // A light bulb.
  idea: [
    [6, 1, 3, 1, "yellow"],
    [5, 2, 5, 4, "yellow"],
    [6, 6, 3, 1, "yellow"],
    [6, 7, 3, 1, "ink"],
    [6, 9, 3, 1, "ink"],
    [2, 3, 1, 1, "red"],
    [12, 3, 1, 1, "red"],
  ],
  // A plain figure jumps over a block.
  prototype: [
    [1, 9, 13, 1, "ink"],
    [9, 7, 3, 2, "ink"],
    [4, 2, 3, 3, "blue"],
    [3, 5, 2, 1, "blue"],
    [6, 5, 2, 1, "blue"],
  ],
  // A map with its route and the place it ends.
  plan: [
    [1, 1, 13, 1, "ink"],
    [1, 9, 13, 1, "ink"],
    [1, 2, 1, 7, "ink"],
    [13, 2, 1, 7, "ink"],
    [3, 7, 1, 1, "blue"],
    [5, 7, 1, 1, "blue"],
    [7, 6, 1, 1, "blue"],
    [7, 4, 1, 1, "blue"],
    [9, 3, 3, 1, "red"],
    [10, 2, 1, 3, "red"],
  ],
  // Bricks, with one more on its way.
  build: [
    [2, 8, 3, 2, "blue"],
    [6, 8, 3, 2, "red"],
    [10, 8, 3, 2, "green"],
    [4, 5, 3, 2, "yellow"],
    [8, 5, 3, 2, "blue"],
    [6, 1, 3, 2, "pink"],
  ],
  // A screen that plays.
  demo: [
    [1, 1, 13, 1, "ink"],
    [1, 8, 13, 1, "ink"],
    [1, 2, 1, 6, "ink"],
    [13, 2, 1, 6, "ink"],
    [6, 9, 3, 1, "ink"],
    [6, 3, 1, 4, "green"],
    [7, 3, 1, 4, "green"],
    [8, 4, 1, 2, "green"],
  ],
  // A gem that shines.
  polish: [
    [5, 3, 5, 1, "blue"],
    [4, 4, 7, 2, "blue"],
    [5, 6, 5, 1, "blue"],
    [6, 7, 3, 1, "blue"],
    [7, 8, 1, 1, "blue"],
    [2, 1, 1, 3, "yellow"],
    [1, 2, 3, 1, "yellow"],
    [12, 7, 1, 3, "yellow"],
    [11, 8, 3, 1, "yellow"],
  ],
  // A rocket.
  release: [
    [7, 0, 1, 1, "red"],
    [6, 1, 3, 2, "red"],
    [6, 3, 3, 4, "ink"],
    [7, 4, 1, 1, "blue"],
    [5, 6, 1, 2, "red"],
    [9, 6, 1, 2, "red"],
    [6, 8, 3, 1, "yellow"],
    [7, 9, 1, 1, "yellow"],
  ],
  // A heart and a plus: the game lives on.
  live: [
    [2, 3, 2, 1, "red"],
    [5, 3, 2, 1, "red"],
    [1, 4, 7, 2, "red"],
    [2, 6, 5, 1, "red"],
    [3, 7, 3, 1, "red"],
    [4, 8, 1, 1, "red"],
    [11, 3, 1, 5, "ink"],
    [9, 5, 5, 1, "ink"],
  ],
};
