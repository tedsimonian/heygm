import type { Box, SummaryRoom } from "./hover";

// Where the list of an area or a computer goes (./StudioCloser.tsx): beside what
// was pressed, so both show, and always whole inside the stage's open room.

/** Px of light left round what was pressed. */
export const HOLE_AIR = 10;
const BESIDE = 24;
const MARGIN = 12;

export function closerPlace(
  pressed: Box,
  size: { width: number; height: number },
  { within, avoid, foot = within.bottom }: SummaryRoom,
): { x: number; y: number; most: number } {
  const middle = (within.left + within.right) / 2;
  let left = within.left;
  let right = within.right;
  for (const box of avoid)
    if ((box.left + box.right) / 2 < middle) left = Math.max(left, box.right);
    else right = Math.min(right, box.left);
  left += MARGIN;
  right -= MARGIN + size.width;
  const top = within.top + MARGIN;
  const most = Math.max(120, Math.min(foot, within.bottom) - MARGIN - top);
  const height = Math.min(size.height, most);
  const after = pressed.right + BESIDE;
  const before = pressed.left - BESIDE - size.width;
  // Toward the middle of the stage first, then the other side, then the far edge.
  const toRight = (pressed.left + pressed.right) / 2 < middle;
  const fits = (x: number) => x >= left && x <= right;
  const x = (toRight ? [after, before] : [before, after]).find(fits) ?? (toRight ? right : left);
  const y = (pressed.top + pressed.bottom - height) / 2;
  return {
    x: Math.max(left, Math.min(right, x)),
    y: Math.max(top, Math.min(top + most - height, y)),
    most,
  };
}
