# A Not now with no words is no pause

An outside request (#1466, case 1), reproduced by an earlier task on v0.8.19-alpha.189, v0.8.18 and main: the person pressed Not now on a GM card with no words, the GM took it as the person asking the work to wait, and on its next-move wake it recorded `update_task` `person_stop` citing that click.
The host trusts that record, so the begun work got no wake and no card again.
The recorded design reads such an answer as one that changed nothing about the work (`docs/report-sort.md`, "The next-move check"), and nothing the GM was told said so: every text naming the stop said only "if the person asked for it to wait".
No host gate is added, since the designed stop is recorded on the GM's own wake turn, after it reads the history; what counts as the person's ask stays a judgment in served words.

What the GM is now told:

- Only the person's words, or a card choice that says to keep it waiting, ask work to wait: a Not now or other declines choice with no words of theirs is no pause (`PERSON_WAIT_WORDS`, `src/core/prompts/personWait.ts`).

Homes: the rule's home is `create_task`'s `start_policy`, where when to add `person_stop` already lives, and `update_task`'s `start_policy` refers to it for a person-requested pause.
A GM served commands, as every alpha's is, reads a field's description only through help, and the reported GM recorded its stop on a wake without one.
So each wake that tells the GM to record `person_stop` ends that instruction with the same sentence, one constant: the `next-move` wake for begun work, for a helper's filing and for a task its studio stopped, and the `person-hold-ended` wake.
No served sentence is removed or altered; the sentence is added after each one that names the stop.
The GM's fixed context grows by that sentence on `start_policy`, about 41 tokens (`tests/gm-fixed-context.test.ts`, which also protects it as deciding what reaches the person); a wake is served only when it comes.
