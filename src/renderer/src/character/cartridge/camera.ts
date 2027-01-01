// The table the console and its cartridges stand on, seen by the same camera
// that drew its parts (art/README.md). World units: x right, y away, z up.
// Scene px: from the world's middle, y down, before the scene's own scale.

export type Point = { x: number; y: number; z: number };
export type Seen = { x: number; y: number /** Px one world unit covers there. */; unit: number };

export const clamp01 = (value: number) => Math.max(0, Math.min(1, value));

/** Px one world unit covers in the middle of the table. */
export const UNIT = 88;
/** How far the camera stands from the middle, straight in front of it, and how high it looks down from. */
const FAR = 30;
const TILT = (44 * Math.PI) / 180;
const sin = Math.sin(TILT);
const cos = Math.cos(TILT);

/** Where a point of the table is seen, in scene px. What stands in the middle is seen in the middle. */
export function see(x: number, y: number, z = 0): Seen {
  const unit = (UNIT * FAR) / (FAR + y * cos - z * sin);
  return { x: x * unit, y: -(y * sin + z * cos) * unit, unit };
}

/** How far a line that runs away from the viewer leans at a place, px across for each px down. */
export function lean(x: number, y: number): number {
  const near = see(x, y - 0.1);
  const far = see(x, y + 0.1);
  return (near.x - far.x) / (near.y - far.y);
}
