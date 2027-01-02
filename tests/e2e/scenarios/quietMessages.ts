import type { Scenario } from "../mockProvider";

export const QUIET_WORK_MARKER = "keep working while my earlier clue becomes second-to-last";

/** The newest model request stays open across the older round's reading clock. */
export const quietMessages: Scenario =
  () =>
  ({ isGm, wantsStream, latestUserTail }) =>
    isGm && wantsStream && latestUserTail.includes(QUIET_WORK_MARKER) ? { held: true } : undefined;
