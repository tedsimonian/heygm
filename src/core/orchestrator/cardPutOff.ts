import { type Card, mergeEffectOf } from "@shared/cards";
import type { TaskRecord } from "../storage/taskRecords";
import { cardEmitter, GM_CARD_PREFIX } from "./cardEmit";
import { standingAuthorization } from "./mergeAuthorization";

/** Who writes the line that would put a card off: the host passes the caller it authenticated. */
export type PutOffCaller = { actor: "gm" } | { actor: "helper"; taskId: string };

/**
 * What the host reads before an author's line may carry `puts_off`
 * (an earlier task part put-off-by-reply): the card the line names while it is on
 * the stack, the record of the card's task, the person's message the card
 * waits on, and the line's other marks.
 */
export type PutOffFacts = {
  caller: PutOffCaller;
  card: Card | undefined;
  /** The card's own task, when it has one. */
  record: TaskRecord | undefined;
  answersMessage: number | undefined;
  /** The person's message the card waits on for its author's answer, if any. */
  waitingOn: number | undefined;
  interim: boolean;
  settles: boolean;
  signsOff: boolean;
};

/** Whether the caller is the card's own author, the one who answers its thread. */
function ownCard(caller: PutOffCaller, card: Card): boolean {
  if (caller.actor === "gm") return card.id.startsWith(GM_CARD_PREFIX);
  return card.taskId === caller.taskId && cardEmitter(card.id, caller.taskId) === "helper";
}

/**
 * Why an author's line may not put its card off, or undefined when it may.
 * Typed facts only: whether the person's words ask to see the card later,
 * and when, is the author's judgment, never the host's (docs/principles.md,
 * "Put ambiguous judgments in agent instructions"). A put-off answers
 * nothing, so a merge or a consent may be put off and comes back with its
 * choices; what never is: someone else's card, the app's own step with its
 * own Not now, and a merge the app is already making under the person's
 * approval, which the card would hide while it runs.
 */
export function putOffRefusal(facts: PutOffFacts): string | undefined {
  const { card, record } = facts;
  // i18n-exempt: refusals served only to the author's model
  if (facts.settles || facts.signsOff)
    return "puts_off, settles and signs_off are three endings; pass only one.";
  if (facts.answersMessage === undefined)
    // i18n-exempt: a refusal served only to the author's model
    return "puts_off needs answers_message, naming the user's message that asks to see the card later.";
  // i18n-exempt: a refusal served only to the author's model
  if (facts.interim)
    return "puts_off takes the card away until its moment, so it is never an interim line.";
  if (!card || !ownCard(facts.caller, card))
    // i18n-exempt: a refusal served only to the author's model
    return "puts_off goes only on your own card while it is on the stack.";
  if (facts.caller.actor === "helper" && (record?.status !== "active" || record.kind !== "work"))
    // i18n-exempt: a refusal served only to the author's model
    return "puts_off goes only on a card of a task that is still open.";
  if (
    card.author === "host" ||
    record?.delivery?.personAction ||
    card.actions.some((action) => action.effect?.kind === "host")
  )
    // i18n-exempt: a refusal served only to the author's model
    return "this card is the app's own step, whose Not now is the user's to press; answer in the thread without puts_off.";
  if (
    card.actions.some((action) => mergeEffectOf(action) !== undefined) &&
    standingAuthorization(record?.delivery) !== undefined
  )
    // i18n-exempt: a refusal served only to the author's model
    return "the app is merging this change on the user's approval, so the card stays while it runs; answer in the thread without puts_off.";
  if (facts.waitingOn !== facts.answersMessage) {
    // i18n-exempt: a refusal served only to the author's model
    return facts.waitingOn === undefined
      ? "no message of the user's waits on this card, so nothing asks to put it off."
      : `puts_off answers only the user's message this card waits on (${facts.waitingOn}).`;
  }
  return undefined;
}
