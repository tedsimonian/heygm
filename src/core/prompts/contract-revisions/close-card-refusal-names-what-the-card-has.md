# The close_card refusal names only what the card has

An earlier task reproduced issue #526: a program that closed itself left its cost-limit card up, and the GM's `close_card` refusal told it to tell the person that Decline ends the card, which has no Decline (the app's own cards never take one).

What the GM is now told, in the `close_card` refusal on another author's card (`CardService.close`, `src/core/orchestrator/cardService.ts`):

- On a card that shows a Decline, the refusal is unchanged.
- On a card with no Decline, the refusal says the person ends it with its own buttons and that it has no Decline, and drops "once its task has closed, tell the person that Decline ends it".
- On the app's cost-limit card, the refusal says it goes once the person chooses on it or its hold lifts, and names `update_task` `cost_limit`, or `update_task` `override` with the cost-limit hold, as the way to answer it from the person's words.

The rule's one home is the `close_card` tool refusal; the prompt and tool descriptions are unchanged, so the fixed context does not grow.
