# Begun work with no next move is told once, then shown to the person

The person's ask to find why a workstream paused half way and broke continuity, and to fix it by design rather than with a patch.
Its second piece widens the idle ladder's pass to the parts of begun work it never read: open work waiting on request, and started work back in the backlog.
Each such part is moving, waiting on the person with a card up, or stopped by the person; a part that is none of these gets one typed wake, and if it still stands once that news is handled, the person gets one host card.

What the GM is now told:

- A `next-move` wake names the task, why it counts as begun work (a part of work that started, waited on by started work, or started itself), how it waits and for how long, and the four ways to answer it: a start, a card to the person, a drop, or the person's own stop.
  It goes once per stay in that state and says that the person gets one card if the state still stands after the turn.
- `update_task` takes `person_stop`, served bare, and its `start_policy` description says to add it when the person asked for the wait.
  It records one timeline line, and until the task starts again the check counts it as stopped by the person; a part under a stopped parent is stopped too.

Homes: the rule and the ways out are the wake's own; what `person_stop` records is `start_policy`'s one added sentence.
The fixed context grows by that sentence and the bare parameter, about 30 tokens (`tests/gm-fixed-context.test.ts`).
