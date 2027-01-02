# Start applies standing directions

Task earlier task, from the plan of an earlier task and the person's choice "Plan making Start apply directions".
A task started from the person's Start, a drag to Working or a drag to Queued never met his standing directions, because the host started it without the GM ever hearing of it.

- New wake `person-start`: the person pressed Start (move `start`) or queued a task (move `queue`).
  The GM applies every standing direction that bears on the task with `update_task`, passing `direction` with the direction's id, then `start_now` for a Start.
  It never declines his Start and starts it when no direction applies.
- `update_task` gains an optional top-level `direction`: the id behind the model, Runs on and policy edits of the call, shown on the history line ("Merging: Merges on its own, from d:...").
- A task that merges on its own is merged by the GM without a merge card: the helper reports `needs_gm` at green, and the GM runs `settle_task merge-pr`.
  When a direction's exception covers the final change, the usual completion decision comes to the person and the GM sets the task to ask first.
  The completion rule in `HELPER_CARD_ADDENDUM` and the `needs_gm` description say so.
- Cost: about 150 tokens in the GM's fixed instructions, plus the wake text when it is served.
