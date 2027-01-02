import type { Scenario } from "../mockProvider";

/**
 * Helpers that keep writing (an approved plan; the latency check,
 * tests/e2e/latency.check.spec.ts). Each helper the GM
 * commissions with this marker in its title notes its progress once every
 * `WRITING_STUDIO_PERIOD_MS`, for as long as the app runs, the way a helper
 * at work keeps its task's record moving: every line is a change the Tasks
 * list redraws for. It never reports, so its task stays active and its
 * writes never stop.
 */
export const WRITING_STUDIO_MARKER = "keep writing progress";
/** The studio the plan names: six helpers writing at once. */
export const WRITING_STUDIO_SIZE = 6;
export const WRITING_STUDIO_PERIOD_MS = 1_000;

export const writingStudio: Scenario =
  () =>
  ({ body, isGm, wantsStream }) => {
    if (isGm || !wantsStream || !body.includes(WRITING_STUDIO_MARKER)) return undefined;
    // The lines already written are in the turn's own transcript.
    const part = body.split("Checked part ").length;
    return {
      afterMs: WRITING_STUDIO_PERIOD_MS,
      calls: [{ name: "note_progress", args: { text: `Checked part ${part} of the change.` } }],
    };
  };
