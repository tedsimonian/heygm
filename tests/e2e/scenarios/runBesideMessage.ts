import type { Scenario, ScenarioAnswer } from "../mockProvider";
import { sinceLastUser } from "../providerRequest";

/**
 * An automation's run served in the same turn as the person's parked words
 * on another subject (an Outside intake round filed in such a turn
 * was saved as the person's message's answer and lost its rule). The
 * GM's first start names neither; refused, it retries with the run's name
 * as the refusal gives it.
 */
export const RUN_BESIDE_MESSAGE = {
  rule: "Outside intake",
  prompt: "Read the project's waiting issues and run one intake round",
  words: "where are we on supporting the other seat?",
  ask: "parked-question",
  title: "Run one intake round",
  goal: "Read the project's waiting issues and propose the work each needs.",
} as const;

/** The round's start, naming the run when `origin` is given. */
const start = (origin?: string): ScenarioAnswer => ({
  calls: [
    {
      name: "spawn_helper",
      args: {
        title: RUN_BESIDE_MESSAGE.title,
        goal: RUN_BESIDE_MESSAGE.goal,
        user_words: RUN_BESIDE_MESSAGE.prompt,
        ...(origin ? { origin } : {}),
      },
    },
  ],
});

/** The run's name as the refusal lists it for `origin`. */
const refusedOrigin = (result: string | undefined) =>
  result?.match(new RegExp(`one of (\\S+) \\("${RUN_BESIDE_MESSAGE.rule}"\\)`))?.[1];

/** The GM's turn that reads both: start, then start again naming the run. */
export const runBesideMessageGm: Scenario =
  () =>
  ({ body, isGm, wantsStream }): ScenarioAnswer | undefined => {
    if (!isGm || !wantsStream) return undefined;
    const { user, results } = sinceLastUser(body);
    if (!user.includes(RUN_BESIDE_MESSAGE.prompt) || !user.includes(RUN_BESIDE_MESSAGE.words))
      return undefined;
    if (results.length === 0) return start();
    if (results.length === 1) {
      const origin = refusedOrigin(results[0]);
      if (!origin) return { text: "The start went through without naming its source." };
      return start(origin);
    }
    return { text: "Started the intake round." };
  };

/**
 * Whether a GM request carries the result of the start naming the
 * run. The row, its origin and the message's attachments are separate
 * writes, and the start answers only after all three, so a reader in
 * another process sees the round whole only from this request on.
 */
export const runStartAnswered = (body: string): boolean => {
  const { user, results } = sinceLastUser(body);
  return (
    user.includes(RUN_BESIDE_MESSAGE.prompt) &&
    user.includes(RUN_BESIDE_MESSAGE.words) &&
    results.length >= 2
  );
};

/** The round's helper ends its first turn at once. */
export const runBesideMessageRound: Scenario =
  () =>
  ({ body, isGm, wantsStream }) => {
    if (isGm || !wantsStream || !body.includes(RUN_BESIDE_MESSAGE.goal)) return undefined;
    return { text: "Read the waiting issues." };
  };
