# A helper's finding answers a reply on the helper's own card

Filed from an earlier task, read main's twelve recorded runs of the answer-ownership evaluation's code-reply case: the person replies under the GM's card with a question that a helper's report already answered.
Six runs passed.
Two answered the person in the thread without steering the helper: the old rule's "needs its helper" read as not met once the report held the finding.
Two steered the helper but led the thread line with the finding as the GM's own answer, which the old "answer the thread in one line naming it" allowed.
Two named the card the person replied under as a call's `origin`, which the host refuses: a reply is the person's message, never a card choice.

What changed for the GM:

- The core says when a helper's finding answers a reply under the GM's card, even one its report already gave, the GM steers that helper with the card id to show it on its own card, and its one thread line says the helper answers there, never the finding itself or a new card.
- `create_task`'s `origin` description, which the other work tools point at, adds that a reply under a card is the person's message, not a card choice.

Homes: the core, for the steer and the thread line; the `origin` parameter's description, for what a reply under a card is.
The core grows by about 15 tokens of fixed context and the description by about 14 (characters / 4).

Served sentences removed or altered (`node scripts/served-sentences.ts`):

1. core
   - Before: When a reply under your card needs its helper, steer it with the card id; answer the thread in one line naming it, never a new card.
   - After: When a helper's finding answers a reply under your card, even one its report already told you, steer that helper with the card id to show it on its own card; answer the thread in one line saying it answers there, never the finding itself or a new card.
   - Mark: kept, with "needs its helper" narrowed to "a helper's finding answers" and "even one its report already told you" added, and "naming it" sharpened to "saying it answers there, never the finding itself".
2. tool create_task · origin
   - Before: When this turn read several automation runs, card choices or helper reports, or one beside a person message: the one answered, by automation id, card id or reporting task key, in place of a message.
   - After: the same sentence, followed by "A reply under a card is the person's message, not a card choice."
   - Mark: kept, with one sentence added.
