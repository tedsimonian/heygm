import { contractChange, listsChange } from "@core/connection/contractChanges";

/** A Helper tab read that names the revision its reader holds (`helper-transcript-held.md`). */
export const HELPER_TRANSCRIPT_HELD = contractChange("helper-transcript-held");

/**
 * A Helper tab read as a home can take it: one that does not list the change
 * refuses a second argument, so the read goes with the task alone and the home
 * answers the whole transcript, which the window's read drops as unchanged.
 */
export function studioTranscriptArgsFor(
  channel: string,
  rawArgs: unknown[],
  homeChanges: readonly string[] | null,
): unknown[] {
  if (channel !== "gm:tasks:helper" || rawArgs.length < 2) return rawArgs;
  return listsChange(homeChanges, HELPER_TRANSCRIPT_HELD) ? rawArgs : rawArgs.slice(0, 1);
}
