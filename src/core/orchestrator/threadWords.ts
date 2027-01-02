/**
 * The feed's words around a card's thread (`cardActions.ts`), in a plain
 * module so an e2e spec reads them from their owner (docs/e2e-contracts.md,
 * "Words come from their owner").
 */

/**
 * The feed's one line for a reply the person sent under a helper's card;
 * the card stays shown with its thread while that helper answers.
 */
export function askedUnderCardLine(helper: string, title: string): string {
  return `You asked ${helper} under "${title}"`;
}

/**
 * The one line the feed shows for a line the person typed in a task's
 * Helper tab (docs/task-card-tabs.md, "Typing"); his words stay on the
 * task's own record.
 */
export function toldInHelperTabLine(helper: string, title: string): string {
  return `You told ${helper} on "${title}"`;
}
