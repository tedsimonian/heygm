/**
 * Card ids and who minted them, kept apart from the card emitter so a
 * reader of saved cards can tell them apart without loading it.
 */

/** Gm-agent cards are id-prefixed so `CardActions.act` can route their answers. */
export const GM_CARD_PREFIX = "card-gm-";

/**
 * One card per automation rule (docs/automation.md, "A
 * run's card"): the decision cards of the studio's own work an automation's
 * runs led to stay in the record, each on its own task, and the stack
 * shows one host card per rule in their place, a row for each. A row is
 * answered through its own card's click (`CardActions.answerRunCard`), so
 * a write, a Build row, a consent and a question each reach the task that
 * asked exactly as a click on its own card would.
 */
export const RUN_CARD_PREFIX = "card-run-";

/**
 * Who put a task's card on the stack, read off its id: the GM mints
 * `card-gm-…`, a helper `card-<taskId>-…`; anything else (the auth cards)
 * is the host's own.
 */
export function cardEmitter(cardId: string, taskId: string): "gm" | "helper" | "host" {
  if (cardId.startsWith(GM_CARD_PREFIX)) return "gm";
  if (cardId.startsWith(`card-${taskId}-`)) return "helper";
  return "host";
}
