import type { Scenario } from "../mockProvider";

/** A helper that goes on working for as long as the journey lasts, while the journey saves its files for it. */
export const heldHelper: Scenario =
  () =>
  ({ isFirstmate, wantsStream }) =>
    isFirstmate || !wantsStream ? undefined : { held: true };
