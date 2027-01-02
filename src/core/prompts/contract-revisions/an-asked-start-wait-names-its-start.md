# A start that ends in a wait names the start it is about

An earlier task found it while making every failed start reach the GM, and filed it as an earlier task.
`update_task start_now` answers at once and says the GM hears an `[gm-op]` if the start waits for something its tile does not name.
That `asked-start-waits` wake named only the task and the wait's words, so a second start that ended in the same wait within five minutes repeated the last wake's facts, and the inbox dropped it.
The GM then believed the task had started while it sat with nothing running.

Each `asked-start-waits` wake now carries `attempt`, a new one for each start the GM asks for, so every such start that waits is told.
The wake's words are unchanged.

Its home: the wake (`StartsBehind.startBehind` in `src/core/orchestrator/startsBehind.ts`, its facts in `startWakes.ts`).
The fixed context does not change.
