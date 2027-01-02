import type { Scenario } from "../mockProvider";

/**
 * A helper whose turn is still going when the person asks to
 * move its task. A commission carrying this phrase is held on its first
 * step - the model still working - until the spec calls `releaseHeldStudio`;
 * the step after that reports and ends the turn.
 */
export const HELD_MOVE_TURN_MARKER = "while the move waits";
export const HELD_MOVE_TURN_REPORT = "The header is fixed.";

export const heldMoveTurn: Scenario = () => {
  let held = false;
  return ({ body, isGm }) => {
    if (isGm || !body.includes(HELD_MOVE_TURN_MARKER)) return undefined;
    if (!held) {
      held = true;
      return { held: true };
    }
    return { text: HELD_MOVE_TURN_REPORT };
  };
};
