import type { Scenario } from "../mockProvider";
import { calledTool } from "../providerRequest";

/**
 * A plain model asked for one small change to a game
 * (docs/orchestrator-contract.md, "A small job goes to a plain model"): it
 * writes one file, commits nothing, calls none of the app's commands and says
 * what it did. A GM turn is counted, since the path needs none.
 */
export const SMALL_CHANGE_WORDS = "Make the moth fly higher";
export const SMALL_CHANGE_CLOSING = "The moth flies twice as high now.";
/** `file` is what the model writes, set by a journey before it asks. */
export const smallChangeTurns = { gm: 0, file: "jump.txt" };

export const smallChange: Scenario = () => {
  smallChangeTurns.gm = 0;
  return ({ body, isFirstmate, wantsStream }) => {
    if (isFirstmate && body.includes(SMALL_CHANGE_CLOSING)) smallChangeTurns.gm += 1;
    if (isFirstmate || !wantsStream || !body.includes(SMALL_CHANGE_WORDS)) return undefined;
    return calledTool(body, "write")
      ? { text: SMALL_CHANGE_CLOSING }
      : { calls: [{ name: "write", args: { path: smallChangeTurns.file, content: "2\n" } }] };
  };
};
