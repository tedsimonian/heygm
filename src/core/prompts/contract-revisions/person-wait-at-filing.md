# Filing for later records the person's wait, and a GM question names its work

The person's pick to start it: the next-move check treated work the person chose to hold as standing still.
Work the person filed for later was flagged ten minutes on, because filing could not record their wait and only a later `update_task` could.
And three tasks a GM card asked about each got the app's own standing-still card, because that card belonged to no task.

What the GM is now told:

- `create_task` takes `person_stop`, served bare, as `update_task` does.
  The sentence that says when to add it moves from `update_task`'s `start_policy` to `create_task`'s, which `update_task`'s refers to, and names filing for later as one such wait.
  On filed on-request work it records the person's stop at filing; on work that does not wait for a start the filing stands and the answer carries the refusal.
- The `next-move` wake names how a card counts as the work's question: a card naming it in `task_id` or `related`.
  An open GM decision of its own whose `related` names the work now holds it as a card of the task's would, so neither the wake nor the app's card follows.

Homes: when to add `person_stop` is `create_task`'s `start_policy` sentence; how a card names the work is the wake's own.
The fixed context grows by a few words and one bare parameter, about 15 tokens (`tests/gm-fixed-context.test.ts`).
