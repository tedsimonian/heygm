# A start names its automation when a turn read several runs

From an earlier task, as the person started it: at 3:00 AM one GM turn read two automation runs due at the same time and started a task for each without naming either run.
The host accepted both starts, so neither task was tied to its automation: neither run's history listed its task, and the helper got no notes from its rule's earlier runs and could not keep new ones.

`create_task` and `spawn_helper` now refuse a call that names no `origin` when the turn read more than one automation run and the call answers no person message.
The refusal names each run's automation id and name, so the retry names one.
`create_task`'s `origin` description, which `spawn_helper`'s points at, adds that it is required in that case.

Home: the `origin` parameter's description and its refusal.
The added sentence costs about 8 tokens of fixed context.
