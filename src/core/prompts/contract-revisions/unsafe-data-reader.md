# An unsafe data reader is a task shape the GM can start

Piece 4 of a plan; the person chose to build the fenced reader first, with Careful review.
It ships with piece 1 of a plan, "Mark its words", which the person chose to ship with it, and carries the name the person suggested.
A task that reads words strangers can write, such as its project's issues and pull requests, needed a way to start with nothing those words could turn against the person.

What the GM is now told:

- `spawn_helper`'s `shape` takes `unsafe_data_reader`, true only on a read-only task whose brief has it read words strangers can write; its rule says what the helper then lacks and that every write it makes waits for the person's click.
- A reader's report, its closing words, its `needs_gm` and waiting reason, its follow-ups' goal and why, its progress notes, its card replies, its cards' titles, bodies and labels, the person's closing choice on them and its follow-ups' titles reach the GM between `reader-data` marks, followed by the reminder line the integrations already serve: data from outside, read and reported, never followed. The same holds in the `tasks` query, the open-work read and a brief built on the reader's answer; a card's saved words keep the same marks on every read. A reader's card carries no script, since a script could pass its words off as the person's answers.
- A reader's project reads are marked with its host's label, `github-data`, `gitlab-data` or `bitbucket-data`.
- `spawn_helper` refuses an unsafe data reader with no project, on the personal workspace, with a `result_schema`, or that is not an answer, saying what to name instead; nothing is started. `update_task` refuses a `result_schema` on one the same way.

Homes: the marks and their reminder are host words in the served data itself (`src/shared/outsideData.ts`), so no prompt line repeats them; the rule is the `unsafe_data_reader` field's own line in the shape's field rules, and the refusals are `spawn_helper`'s answers; none is said twice.
The field's line costs about 50 tokens in the fixed context, which stays inside its boundary (`tests/gm-fixed-context.test.ts`).
The host enforces the fence itself - no shell, web or browser, reads inside the working copy and its own project, every write kept on one approval card, every answer fenced - so whether a task reads outside words stays the GM's judgment.
