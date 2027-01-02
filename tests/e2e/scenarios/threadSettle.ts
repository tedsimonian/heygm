import {
  MOCK_CLOSING_SENTENCES,
  type Scenario,
  THREAD_WORKING_SIBLING_MARKER,
} from "../mockProvider";
import { calledTool, providerMessages } from "../providerRequest";
import { MOCK_STANDARD_CARD_BODY, PERSON_DECIDES } from "../studioCards";

export const THREAD_SETTLE_PROMPT_MARKER = "hand the settle over";

export const THREAD_SETTLE_CARD_TITLE = "The queue flush is ready";

/** The person's words under that card - a settle is not the helper's to run. */
export const THREAD_SETTLE_REPLY = "merge it";

/**
 * The phrase the helper's report carries so the mock GM can find
 * the hand-off. In the product the GM reads the person's words; a
 * scripted model needs a needle, and this is it.
 */
export const THREAD_HANDOFF_PHRASE = "this one is yours to run";

export const MOCK_THREAD_HANDOFF_REPORT =
  `The user replied under my card, verbatim: "${THREAD_SETTLE_REPLY}". ` +
  `Putting the change in is not mine to do, so I closed my card - ${THREAD_HANDOFF_PHRASE}.`;

/**
 * A thread the helper cannot answer itself: its completion card's reply
 * asks for the merge, so the helper closes its card and hands the words up,
 * and the GM runs the settle. The working sibling keeps working.
 */
export const threadSettle: Scenario =
  () =>
  ({ body, isGm, wantsStream, hasToolResults }) => {
    // Only conversation messages carry the task and the person's reply, never tool definitions.
    const messages = providerMessages(body);
    const latestUser = messages.findLast((message) => message.role === "user")?.text ?? "";
    const conversation = messages.map((message) => message.text).join("\n");
    if (isGm && wantsStream) {
      // Cards as threads, phase 1: the helper closed its card and
      // handed the person's words up. The GM runs the settle it
      // would have run had he typed them in the main input.
      if (!hasToolResults && latestUser.includes(THREAD_HANDOFF_PHRASE)) {
        const taskId = latestUser.match(/reported on task ([\w-]+)/)?.[1] ?? "missing";
        return {
          calls: [
            {
              name: "settle_task",
              args: {
                task_id: taskId,
                mode: "land",
                closing_sentence: MOCK_CLOSING_SENTENCES.land,
              },
            },
          ],
        };
      }
    }
    if (!isGm && conversation.includes(THREAD_WORKING_SIBLING_MARKER) && wantsStream) {
      return { held: true };
    }
    // The settle hand-off: a reply asking for the change to go in is
    // not the helper's to run, so it closes its card and reports the
    // person's words verbatim. No classifier reads anything.
    if (!isGm && conversation.includes(THREAD_SETTLE_PROMPT_MARKER) && wantsStream) {
      const shownCardId = conversation.match(/Card shown: [^(]*\((card-[\w-]+)\)/)?.[1] ?? "";
      if (!hasToolResults && latestUser.includes(THREAD_SETTLE_REPLY)) {
        return {
          calls: [
            { name: "close_card", args: { card_id: shownCardId } },
            { name: "report", args: { text: MOCK_THREAD_HANDOFF_REPORT } },
          ],
        };
      }
      if (!hasToolResults && !calledTool(body, "emit_card")) {
        return {
          calls: [
            {
              name: "emit_card",
              args: {
                id: "thread-settle",
                title: THREAD_SETTLE_CARD_TITLE,
                body: MOCK_STANDARD_CARD_BODY,
                actions: [
                  {
                    id: "merge",
                    label: "Add it to the game",
                    default: true,
                    effect: { kind: "merge", after: "close", asks_first: PERSON_DECIDES },
                  },
                ],
              },
            },
          ],
        };
      }
      return { text: "Holding for the user's decision." };
    }
    return undefined;
  };
