import type { Scenario } from "../mockProvider";

/**
 * A crewmate at work while the person changes a board (docs/game-boards.md,
 * "Who hears of a change"): its first step runs a command that waits, so what
 * the app tells it lands between its steps.
 */
export const gameBoards: Scenario = Object.assign(() => {
  let started = false;
  return ({ isFirstmate, wantsStream }: { isFirstmate: boolean; wantsStream: boolean }) => {
    if (isFirstmate || !wantsStream) return undefined;
    if (started) return { text: "The first version is ready." };
    started = true;
    return { calls: [{ name: "bash" as const, args: { command: "sleep 15" } }] };
  };
}, {});
