# A step whose card is held on its waits reads as asking nothing

An earlier task found that a step only the person can do, whose card still waits for other work or a tag, read as waiting on them everywhere: in Tasks, in its record and to the GM.
The person asked that such work read as queued ("this is clearly NOT waiting on me until a condition is met"), and that a merge card whose Merge waits for its helper's newer card stop counting too, covering every source of waiting on them.

What the GM is now served:

- The context block's task index gives such a step the status `open` instead of `waiting on you`, and ranks it with other open rows instead of first.
- A task read's `waiting` for such a step names what brings its card up, in the words its Tasks row uses, such as "Its card comes up once a tag matching ^v[0-9] holds its work", instead of "waiting on you".
- A step whose card is up, or that the person put off, still reads `waiting on you` in both.

Homes: `askingDecision` (`src/core/tasks/taskHolds.ts`) decides it from the step's state (`stepAsksPerson`, `src/shared/requiredActions.ts`); the index is `indexStatus` and `indexRank` (`src/core/orchestrator/gmContext.ts`), and the read is `decisionGateWords` (`src/core/tasks/taskQuery.ts`).
The prompt, every tool's name, description and parameters, and every wake's words are unchanged; the fixed context does not grow.

Served sentences removed or altered (`node scripts/served-sentences.ts`): helper 0, GM 0.
