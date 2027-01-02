# A drop names the task that does its work

Rule 1 of the plan the person approved on an earlier task ("Make a task's Activity complete: record for every task concerned, and fold instead of hiding"; Approve and build).
GM dropped an earlier task for an earlier task, which merged the fix, but that fact lived only in the drop's reason, so an earlier task was linked to nothing and an earlier task, which filed an earlier task, never heard of the merge.
A task's events now name the other tasks they concern, read from the typed links, and a replacement is one of those links.
`update_task` gains a top-level `replaced_by` beside `drop`: the task (key or id) doing the dropped one's work, linked `replaced-by` before the close, so the drop and that task's milestones reach whatever the dropped one concerned.
Its description says "If another task does its work, also pass replaced_by."
`link_tasks` takes type `replaced-by` too ("`from` was dropped for `to`, which does its work") for work dropped some other way, such as a discard.
The new words cost the fixed part about 57 tokens by the app's count: it measures 19,578, up from 19,521, under the 19,600 ceiling.

The ledger entry that comes with it:

An earlier task (an earlier task's rule 1, the person's Approve and build). update_task takes replaced_by with drop, and link_tasks takes the replaced-by type, so a replacement is a typed link that carries the dropped task's news to its replacement and back.
