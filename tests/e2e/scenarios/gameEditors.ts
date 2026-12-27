import type { Scenario } from "../mockProvider";

/**
 * A crewmate at work while the person changes an editor (docs/game-editors.md,
 * "Who hears of a change"): its first step touches the powers in its own copy
 * and lasts until the person's save is in the game's history, so what the app
 * tells it lands between its steps.
 */
const UNTIL_SAVED =
  'echo >> data/powers.json; for n in $(seq 100); do git log --all --format=%s | grep -q "change Powers" && break; sleep 1; done; sleep 2';

export const gameEditors: Scenario = Object.assign(() => {
  let started = false;
  return ({ isFirstmate, wantsStream }: { isFirstmate: boolean; wantsStream: boolean }) => {
    if (isFirstmate || !wantsStream) return undefined;
    if (started) return { text: "The first version is ready." };
    started = true;
    return {
      calls: [{ name: "bash" as const, args: { command: UNTIL_SAVED } }],
    };
  };
}, {});
