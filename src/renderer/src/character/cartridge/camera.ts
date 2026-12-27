// The table the console and its cartridges stand on, seen by the same camera
// that drew its pictures (art/README.md). World units: x right, y away, z up.
// Scene px: from the scene's own middle, y down, at the pictures' 1440 px width.

export type Point = { x: number; y: number; z: number };
export type Seen = { x: number; y: number /** Px one world unit covers there. */; unit: number };

export const clamp01 = (value: number) => Math.max(0, Math.min(1, value));

const EYE = { x: 1.75, y: -12.9, z: 12.6 };
const LOOK_AT = { x: 1.75, y: 0.15, z: 0 };
/** The camera's length in px over the picture's 1440 by 860. */
const FOCAL_PX = 1280;
export const PICTURE = { width: 1440, height: 860 } as const;
/** The scene's middle in the picture: the middle of the mat. */
export const MIDDLE = { x: 614, y: 482 } as const;

// The camera has no sideways lean, so its right is x and its forward and up lie in the y-z plane.
const reach = Math.hypot(LOOK_AT.y - EYE.y, LOOK_AT.z - EYE.z);
const forward = { y: (LOOK_AT.y - EYE.y) / reach, z: (LOOK_AT.z - EYE.z) / reach };
const up = { y: -forward.z, z: forward.y };

/** Where a point of the table is seen, in scene px. */
export function see(x: number, y: number, z = 0): Seen {
  const dx = x - EYE.x;
  const dy = y - EYE.y;
  const dz = z - EYE.z;
  const unit = FOCAL_PX / (dy * forward.y + dz * forward.z);
  return {
    x: PICTURE.width / 2 + dx * unit - MIDDLE.x,
    y: PICTURE.height / 2 - (dy * up.y + dz * up.z) * unit - MIDDLE.y,
    unit,
  };
}
