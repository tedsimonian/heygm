import type { Scenario } from "../mockProvider";

/**
 * A crewmate at work while the person changes an editor (docs/game-editors.md,
 * "Who hears of a change"): its first step touches the powers in its own copy
 * and waits, so what the app tells it lands between its steps.
 */
export const gameEditors: Scenario = Object.assign(() => {
  let started = false;
  return ({ isFirstmate, wantsStream }: { isFirstmate: boolean; wantsStream: boolean }) => {
    if (isFirstmate || !wantsStream) return undefined;
    if (started) return { text: "The first version is ready." };
    started = true;
    return {
      calls: [{ name: "bash" as const, args: { command: "echo >> data/powers.json && sleep 15" } }],
    };
  };
}, {});
