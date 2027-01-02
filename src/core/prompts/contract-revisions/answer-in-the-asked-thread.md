# Answer in the thread that asked

The person's "Approve and build": answers to thread questions arrived on other cards, one 22 minutes after it was written, because a helper card waits for its turn to end.
The existing `reply` already accepts any card on the helper's task, including a GM card, and paints the line at once, so the fix is instructions only.
The GM is now told that when the answer under a card of its own on a task needs that task's helper, it steers the helper with the card's id to reply there, instead of having it show the answer on a card of its own.
`CARD_REPLY` no longer says the person sees answers when the author's turn ends: a thread answer shows as soon as it is sent, so the author answers once the research it needs is done, before unrelated work.
The helper's thread steer preamble says the same, and the `reply` description names a GM card on the helper's task as one it may answer.
No tool, parameter, wake or runtime rule is added; the GM's and the helper's fixed contexts stay inside their budgets (`tests/gm-fixed-context.test.ts`, `tests/helper-fixed-context.test.ts`).
