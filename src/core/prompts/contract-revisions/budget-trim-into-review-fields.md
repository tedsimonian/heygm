# A branch the person names and a review's fields move to the delivery guide

The prompt-budget check on main failed with the GM's core 40 tokens over its budget (19,812 against 19,772), after `merge_from` added three bare parameters.
This trim leaves it at 19,651, 121 under; no helper reading changes.

- `spawn_helper`'s `into` keeps what it is and when it is set, and points to the delivery guide, which now carries its three former rules word for word: where the branch must live, that such a change opens its own pull request and merges alone at the person's click, and that a branch for all of a project's work is the project's working branch.
- `spawn_helper`'s `shape.review_of` keeps what it is and points to the delivery guide, which now carries its former fields word for word: pass the user's original words and the same repo_id, and omit runs_on_ask.
- The core's GUIDES line names the new moment for the delivery guide: a branch the person names for work. It costs about 9 tokens.
- `spawn_helper`'s `shape.skipped_plan_because` no longer lists the sequences guide's tests, which that guide says whole and which the GM reads before it starts project work.
- `create_task`'s and `steer_helper`'s `ask_id` say "As spawn_helper's ask_id.", whose words they repeated.

Each moved rule has one home, held by the fixed-context ledger: the delivery guide (`into` and `review_of` rules) and the sequences guide (when the plan is skipped).

## Growth over the preceding fourteen days

The same reading, the prompt plus its tools by the app's count, was taken at both ends of the fourteen days before the base, from main's prompt-budget runs and a local measurement that matches them.

- Start: 20,217, against the budget of 29,658 the GM then had. With the runbook text served after its prompt, 24,642.
- Base: 19,812. With the runbook guide index served after its prompt, 20,131.
- Net growth: -405, or -4,511 with the runbook text. Two moves account for the fall: situational rules moving into guides read on demand, which also set the budget to 19,772, and the previous trim (-476).
- Additions alone: +2,668 from the start to the reading just before the guide move (22,885), about 195 tokens a day, and +42 since.
- Restored room: 121 tokens, under a day at that rate.
- Chosen growth horizon: none beyond the budget itself. The largest conditional text left on the GM's tools is nine rarely used or person-only field texts (`update_task`'s `studio_speed`, `decision_cards`, `repository`, `from`, `unstick`, `correct_required_action`, `runs_on`, `cost_limit` and `create_task`'s `doer`), about 480 tokens. Each would keep a pointer and its consent sentence, and a new guide moment would cost about 30 tokens, so moving them nets about 290 tokens, a day and a half more. The 90% target (17,794) needs 1,857 more tokens, more than a fifth of every field and tool text the GM is served. So a trim at this budget buys hours or days whatever its size, and lasting room is a budget or structure question for the person.
- The forecast's limits: the additions were made while the GM had over 6,000 tokens of room, before the budget fell to 19,772; three readings cannot say whether that rate holds under the lower budget; it covers the GM only, since no helper reading changes.

## The marked list from node scripts/served-sentences.ts

Helper: 0 sentences removed or altered. GM: 9.

1. Prompt, the GUIDES line: kept. It says all it did and adds "a branch the person names for work" to the delivery moment.
2. `shape.skipped_plan_because`: dropped as a repeat, "one nameable place, no changed rule, state or meaning, and a result checkable by looking". The copy that stays is the sequences guide's "Skip the plan only when you can name one place the change touches, no rule, state transition, or meaning changes, and the result is checkable by looking."
3. `shape.review_of`, "pass the user's original words and same repo_id": moved to the delivery guide, "review_of: pass the user's original words and same repo_id."
4. `shape.review_of`, "It runs on its builder's computer: omit runs_on_ask.": moved to the delivery guide, word for word.
5. `into`, "It must be a branch where the project lives, never heygm-batch/ or the task's own branch, and never on the personal workspace.": moved to the delivery guide, "into, when the person names a branch for one piece of work (spawn_helper, create_task or update_task): it must be a branch where the project lives, ...".
6. `into`, "A change going into a branch other than the project's own opens its own pull request and merges alone at the person's click, even on a batched project.": moved to the delivery guide, word for word.
7. `into`, "When the person names a branch for all of a project's work, offer the project's workingBranch instead.": moved to the delivery guide, word for word.
8. `steer_helper`'s `ask_id`: kept. "As spawn_helper's ask_id." points to the same words, still served on `spawn_helper`.
9. `create_task`'s `ask_id`: kept, as 8.

Dropped instructions: none. Item 2 removes only a copy of words the sequences guide still serves.
