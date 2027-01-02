import { emoteMark } from "../../src/core/orchestrator/emoteMarks";
import type { Scenario } from "../../tests/e2e/mockProvider";
import { providerMessages } from "../../tests/e2e/providerRequest";

/**
 * The scoreboard's first typed message. The stand-in answers it the way
 * today's GM does: one answer holding its words and a greeting's
 * emote mark (`src/core/orchestrator/emoteMarks.ts`). A change to how the
 * GM answers a hello changes this script in the same change, so the
 * scoreboard's count follows the app.
 */
export const HELLO = "hi";
const HELLO_TURN = new RegExp(`\\[user\\]\\n${HELLO}(\\s*$|\\n)`);
const WORDS = "Hello, person. Nothing is running yet, so tell me what you'd like to work on.";

/** Whether the newest served input ends in the hello as the person's words. */
function isHello(body: string): boolean {
  const users = providerMessages(body).filter((message) => message.role === "user");
  return HELLO_TURN.test(users.at(-1)?.text ?? "");
}

export function hello(): Scenario {
  const scenario: Scenario =
    () =>
    ({ body, isGm, wantsStream, hasToolResults }) => {
      if (!wantsStream || !isGm || hasToolResults || !isHello(body)) return undefined;
      return { text: `${WORDS}\n${emoteMark("greet")}` };
    };
  // Ahead of the stand-in's own answers, whose words-only chat answer the
  // answer check would retry.
  return Object.assign(scenario, { answersFirst: true as const });
}
