import type { Scenario } from "../mockProvider";

/**
 * A hard task: "start a hard task: <title>" has the mock
 * GM spawn a helper asking for the high level, as a GM
 * judges a hard task, so routing walks the high level first.
 */
// e2e-typed-words: the person's own words that start a scripted hard spawn; they only share a phrase with the product's
export const HARD_TASK_PROMPT_MARKER = "start a hard task:";

export const hardTask: Scenario =
  () =>
  ({ isGm, wantsStream, latestUserTail, hasToolResults }) => {
    if (!isGm || !wantsStream || hasToolResults) return undefined;
    const title = latestUserTail.match(new RegExp(`${HARD_TASK_PROMPT_MARKER} ([^"\\\\]+)`))?.[1];
    if (!title) return undefined;
    return {
      calls: [
        {
          name: "spawn_helper",
          args: {
            title: title.trim(),
            goal: `Complete the task "${title.trim()}" and report the outcome.`,
            user_words: `${HARD_TASK_PROMPT_MARKER} ${title.trim()}`,
            shape: { intelligence: "high", rigor_ask: "quick" },
          },
        },
      ],
    };
  };
