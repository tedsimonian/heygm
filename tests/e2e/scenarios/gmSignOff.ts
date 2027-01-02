import type { Scenario } from "../mockProvider";
import { answering } from "../providerRequest";

/**
 * Saying you are done under the GM's own card answers the message it
 * was shown for (the person's "figure out why it didn't
 * count the earlier card interactions as answer to my message").
 *
 * The GM shows an answering decision for the person's message. The
 * person's line under it is a person turn about that card: the scripted
 * GM first puts the mark on a line naming a message the card does not
 * wait on, which the host refuses, then marks its real answer.
 * Whether the words say "done" is a real model's judgment; the scripted one
 * only needs a needle, and the person's line is it.
 */
export const GM_SIGN_OFF_PROMPT_MARKER = "which repo holds the panels plan";
export const GM_SIGN_OFF_CARD_TITLE = "The panels plan is already in your project";
/** The person's closing line, worded with no phrase the host could look for. */
export const GM_SIGN_OFF_PERSON_LINE = "this card can close now";
export const GM_SIGN_OFF_ANSWER = "Closing it now; both panels pieces are being built.";

export const gmSignOff: Scenario =
  () =>
  ({ isGm, wantsStream, latestUserTail, hasToolResults }) => {
    if (!isGm || !wantsStream) return undefined;
    const about = latestUserTail.match(/about: card (card-gm-[\w-]+)/)?.[1];
    if (about && latestUserTail.includes(GM_SIGN_OFF_PERSON_LINE)) {
      if (hasToolResults) return { text: "Signed the card off." };
      const named = answering(latestUserTail).answers_message ?? 0;
      return {
        calls: [
          {
            name: "emit_card",
            args: {
              id: about,
              title: GM_SIGN_OFF_CARD_TITLE,
              reply: "Closing it.",
              answers_message: named + 1,
              signs_off: true,
            },
          },
          {
            name: "emit_card",
            args: {
              id: about,
              title: GM_SIGN_OFF_CARD_TITLE,
              reply: GM_SIGN_OFF_ANSWER,
              answers_message: named,
              signs_off: true,
            },
          },
        ],
      };
    }
    if (hasToolResults || about || !latestUserTail.includes(GM_SIGN_OFF_PROMPT_MARKER)) {
      return undefined;
    }
    return {
      calls: [
        {
          name: "emit_card",
          args: {
            title: GM_SIGN_OFF_CARD_TITLE,
            body: "<p>Both panels pieces are planned in your project already.</p>",
            answering: true,
            actions: [
              { id: "ok", label: "That's what I meant", default: true },
              { id: "other", label: "I meant other work", declines: true },
            ],
          },
        },
      ],
    };
  };
