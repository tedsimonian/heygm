# Work the GM started on its own closes without a note

Built on the plan of an earlier task, which the person approved with direction A ("your GM's mark at the start keeps the note off").
The person's words: "tasks the fleet decided to start that the person didn't ask for should not report to the person."
The note that prompted it was "HGM-1461 dropped", the closing note of a step the GM had opened itself for an earlier task's helper.

`internal_step` now means any work the person did not ask for: a step of a sequence the GM runs, a helper another task needs, a helper's request, or work it starts unasked.
Its description (`INTERNAL_STEP_DESCRIPTION`, said once on `spawn_helper` and pointed to from `create_task` and `update_task`) tells the GM that such work's drop or finish puts no note up while a merge or release still does, and that work started by the person's message, card choice or schedule stays theirs.
`update_task` takes `internal_step` on open work before it starts, so a helper's filing the GM starts unasked can carry the mark.
The host honours the mark in `SettleService.leaveClosingNote`: a drop, cancel or finish of marked work leaves its sentence on the record and in Activity only.
The builder's brief for a marked change tells its helper to show the person a card only for what only they can give, or a note for something it found that they should see (the person's answer "Also a note when it finds something you should see").
The new words cost the fixed part about 87 tokens by the app's count (characters / 4), inside its boundary (`tests/gm-fixed-context.test.ts`).

The ledger entry that comes with it:

An earlier task (the person's direction A). internal_step covers any work the person did not ask for; its drop or finish posts no closing note, a merge or release still does; update_task can set the mark before a filing starts.
