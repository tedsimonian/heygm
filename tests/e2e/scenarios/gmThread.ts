import { resolveGmCardId } from "../../../src/core/pi/cardTool";
import type { ScriptedArgs } from "../../helpers/scriptedCalls";
import type { Scenario } from "../mockProvider";
import { answering, providerToolCalls } from "../providerRequest";
import { GM_THREAD_CARD_TITLE, GM_THREAD_DEFAULT_LABEL } from "../studioCards";
import { THREAD_PROSE_REPLY, THREAD_REVISE_REPLY } from "../studioScripts";

/**
 * Cards as threads, phase 2: a Gm-authored card. The person's
 * reply is a person TURN about that card (not a helper steer). The
 * GM revises under the same id, or answers under it with its body
 * left out, which writes `reply` alone and keeps the card as it is
 * - it has no reply tool, and its closing words alone leave the
 * person's question open. Either answer names the person's message (the
 * person's "Only a line that says it answers it"). Under a card it never
 * wrote in this conversation, its answer is its closing words. The
 * person's two replies are the helper thread's, in the shared stand-in.
 */
export const GM_THREAD_PROMPT_MARKER = "keep a gm thread open";
export const GM_THREAD_CARD_REVISED_TITLE = "Lead with the caption, not the chips";
export const GM_THREAD_REVISE_ANSWER = "Good catch; the card now leads with the caption.";
export const GM_THREAD_PROSE_ANSWER = "The chips stay; the caption is the first thing you read.";

const ORIGINAL_CARD = {
  title: GM_THREAD_CARD_TITLE,
  body: '<p>Lead with the caption, not the chips.</p><p>The chips are still there; they just are not the first thing you read.</p><label for="tone">Tone</label><input id="tone" name="tone" value="calm">',
  actions: [
    { id: "chips-first", label: "Lead with the chips" },
    { id: "caption-first", label: GM_THREAD_DEFAULT_LABEL, default: true },
  ],
};

const REVISED_CARD = {
  title: GM_THREAD_CARD_REVISED_TITLE,
  body: '<p>Lead with the caption, not the chips.</p><p>The chips stay underneath once the caption has said what this is.</p><label for="tone">Tone</label><input id="tone" name="tone" value="calm">',
  actions: [
    { id: "chips-first", label: "Keep the chips first" },
    { id: "caption-first", label: GM_THREAD_DEFAULT_LABEL, default: true },
  ],
};

/** The card the about line names, as the id emit_card revises. */
function aboutId(served: string): string {
  const id = served.match(/about: card (card-[\w-]+)/)?.[1] ?? "gm-thread-card";
  return id.startsWith("card-gm-") ? id : "gm-thread-card";
}

/**
 * The GM's own card, and its answers to the person's replies
 * about it. Asked before the first-run wake: a coalesced person turn
 * carries that wake, and the person's words outrank it. Revise and prose
 * require the about line so thread-activity excerpts of earlier replies
 * cannot steal the prompt.
 */
export const gmThread: Scenario =
  () =>
  ({ body, isGm, wantsStream, latestUserTail, hasToolResults }) => {
    if (!isGm || !wantsStream || hasToolResults) return undefined;
    if (latestUserTail.includes("about: card") && latestUserTail.includes(THREAD_REVISE_REPLY)) {
      // The revision lands at once: the body frame the thread's opening
      // just remounted is swapped while its first document still loads.
      return {
        calls: [
          {
            name: "emit_card",
            args: {
              ...REVISED_CARD,
              id: aboutId(latestUserTail),
              reply: GM_THREAD_REVISE_ANSWER,
              ...answering(latestUserTail),
            },
          },
        ],
      };
    }
    if (latestUserTail.includes("about: card") && latestUserTail.includes(THREAD_PROSE_REPLY)) {
      // Nothing on the card changes: under the id and title of its own
      // latest emit of this card, read from the conversation as a real model
      // reads it, the answer leaves the body out, so the card keeps what that
      // emit declared (holds_place among it).
      const about = latestUserTail.match(/about: card (card-[\w-]+)/)?.[1];
      const latest = providerToolCalls(body).findLast(
        (call) =>
          call.name === "emit_card" &&
          typeof call.args.id === "string" &&
          resolveGmCardId(call.args.id) === about,
      );
      if (!latest) return { text: GM_THREAD_PROSE_ANSWER };
      // The conversation's own emit_card, whose arguments the tool's schema took.
      const { id, title } = latest.args as ScriptedArgs<"emit_card">;
      return {
        calls: [
          {
            name: "emit_card",
            args: { id, title, reply: GM_THREAD_PROSE_ANSWER, ...answering(latestUserTail) },
          },
        ],
      };
    }
    if (latestUserTail.includes(GM_THREAD_PROMPT_MARKER)) {
      return {
        calls: [{ name: "emit_card", args: { ...ORIGINAL_CARD, id: "gm-thread-card" } }],
      };
    }
    return undefined;
  };
