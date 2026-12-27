import type { CrewmateFrame } from "./stageFrame";

/** A crewmate's name on the stage, in screen pixels. */
export const CREW_MODEL_LABEL = { maxWidthPx: 128, gapPx: 4, edgePx: 8 };

/**
 * How wide a name may be without running past the scene's edge, `halfWidth`
 * from its middle. The scene scales the cartridge, never the name's letters.
 */
export function crewNameWidth(
  frame: Pick<CrewmateFrame, "x">,
  scale: number,
  halfWidth: number,
): number {
  const room = (halfWidth - Math.abs(frame.x)) * 2 * scale - CREW_MODEL_LABEL.edgePx * 2;
  return Math.min(CREW_MODEL_LABEL.maxWidthPx, Math.max(1, room));
}
