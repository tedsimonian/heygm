# Thanks or an acknowledgement alone ends no waiting task

An outside request (#1386): a person left a task waiting for their review, wrote a short acknowledgement in its side conversation, and the task was marked Done before they made any decision.
Its reproduction found the host doing what its recorded design says: a helper's `signs_off` under an answer card, and the GM's done close with `person_words`, each end the task on the person's words.
What ended it was the served words, which told both agents that an acknowledgement is an ending.

What the studio is now told:

- The helper thread steer's preamble signs an answer off when the person's words say they are finished with it, where it said they need nothing more from it, and adds that thanks or an acknowledgement that they read it, alone, ends nothing: the helper answers it with no mark, leaves the card and its choices up, and relays it to no one as an ending.
- The helper `report` tool's `finished` parameter is true after the person's click (Got it, Done, a choice or a merge) or words saying the work is over end the outcome, where it said after the person acknowledges the outcome, and adds that their thanks or acknowledgement in a reply alone ends nothing.

What the GM is now told:

- `settle_task`'s `person_words` is for done on the person's own words asking the close or saying the work is over, never thanks or an acknowledgement alone, where it said on their words asking it.

Homes: the sign-off judgment stays the thread steer's alone, the finished declaration the `report` tool's, and the close on the person's words the `person_words` parameter's.
No word names a list of phrases; the agents still judge what the person's words mean.
The soft-hold sentence a refused close ends with is unchanged.

Marked list (`node scripts/served-sentences.ts`):

1. Helper, tool `report` · `finished`, and its command's `--finished`: kept, with its meaning narrowed as above; the added sentence says what an acknowledgement does.
2. GM, tool `settle_task` · `person_words`: kept, with its meaning narrowed as above.

The fixed contexts grow by about twenty tokens for the helper and about ten for the GM; the preamble is served only with a reply under a card and grows by about thirty.
