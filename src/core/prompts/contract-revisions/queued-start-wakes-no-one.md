# A queued task whose wait ended starts without waking the GM

An earlier task's session audit, finding 4, which the person chose to build: in one day the app told the GM 40 times that a queued task "started - its wait ended", and 24 of its turns held nothing else.
Each such turn read the whole conversation again and ended with a short line to the person about the start.

The `queued-started` wake for work whose wait ended now follows the rule an earlier task set for a start the GM asked for: it goes out only when the task started on another model than the one named, or with no model recorded to confirm it.
Any other start raises no wake; the next context block's studio rows show the task running and the model it runs on.
The wake's words are unchanged, as are `queued-start-failed`, `asked-start-waits` and `queued-started` with `asked`.

Its home: the wake (`src/core/orchestrator/starts.ts`, `namedModelDiffers` in `namedModel.ts`).
The fixed context does not change.
