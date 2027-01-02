import type { Scenario } from "../mockProvider";
import { answering, calledTool } from "../providerRequest";

/**
 * A decision the person's reply settled ends its choices (#454: on 0.8.14
 * the author answered a decision card with a reply in its thread, and its
 * choices stayed pressable afterwards; the person's pick on an earlier task:
 * "Marked settled by your reply, your words kept as its answer").
 *
 * The GM starts an answer task; its helper asks which export
 * format to use. The person answers in the card's thread instead of
 * pressing a choice. The scripted helper first tries the mark on an
 * interim line, which the host refuses, then marks its real answer as
 * settling the card. Whether the words decide the question is a real
 * model's judgment; the scripted one only needs the person's line as its
 * needle.
 */
export const SETTLED_PROMPT_MARKER = "ask me which format and wait:";
export const SETTLED_CARD_TITLE = "Which export format should the report use?";
export const SETTLED_CHOICES = ["Use CSV", "Use JSON"] as const;
/** The person's answer, as an earlier task's lab worded it. */
export const SETTLED_PERSON_LINE = "go with JSON, and include the timestamps";
export const SETTLED_HELPER_LINE = "The report will export JSON with timestamps.";
export const SETTLED_REASON = "the report exports JSON with timestamps";

export const threadSettled: Scenario = () => {
  return ({ body, isGm, wantsStream, latestUserTail, hasToolResults }) => {
    if (!wantsStream) return undefined;
    if (isGm) {
      if (hasToolResults || !latestUserTail.includes(SETTLED_PROMPT_MARKER)) return undefined;
      return {
        calls: [
          {
            name: "spawn_helper",
            args: {
              title: "Pick the report's export format",
              goal: "Ask the user which export format the report uses, and answer with it.",
              user_words: `${SETTLED_PROMPT_MARKER} the report's export format`,
              constraints: [{ kind: "read-only" }],
            },
          },
        ],
      };
    }
    if (!body.includes(SETTLED_PROMPT_MARKER)) return undefined;
    if (hasToolResults) return { text: "Waiting on the user." };
    const cardId = body.match(/Card shown: [^(]*\((card-[\w-]+)\)/)?.[1] ?? "missing";
    if (latestUserTail.includes(SETTLED_PERSON_LINE)) {
      const named = answering(latestUserTail);
      return {
        calls: [
          {
            name: "reply",
            args: {
              card_id: cardId,
              text: "Checking.",
              interim: true,
              settles: SETTLED_REASON,
              ...named,
            },
          },
          {
            name: "reply",
            args: {
              card_id: cardId,
              text: SETTLED_HELPER_LINE,
              settles: SETTLED_REASON,
              ...named,
            },
          },
        ],
      };
    }
    if (calledTool(body, "emit_card")) return undefined;
    return {
      calls: [
        {
          name: "emit_card",
          args: {
            title: SETTLED_CARD_TITLE,
            body: "<p>I recommend CSV: the finance sheet opens it as is.</p>",
            answering: true,
            asking: true,
            actions: [
              { id: "csv", label: SETTLED_CHOICES[0], default: true },
              { id: "json", label: SETTLED_CHOICES[1] },
            ],
          },
        },
        { name: "report", args: { text: "The card asks which export format to use." } },
      ],
    };
  };
};
