# The GM's words, pruned to goals and boundaries

An earlier task builds move 4 of an earlier task, the plan the person approved with "Approve and build".
Each sentence the GM is served was asked the four questions of `docs/principles.md` ("Build the agent's reach, never its verdicts"): a rule the host enforces is said once, as its refusal's text; a case the GM gets right from the fact goes; a compensation for today's model stays and is marked.
No target number was set; the replay gate and `tests/gm-fixed-context.test.ts` are the measure.

The core no longer says:

- that a note with neither task_id nor standalone is refused: the attach-first refusal (`NOTE_NEEDS_TASK_REFUSAL`) is its home;
- that a carded task is steer or nothing: `steerNotAnswerRefusal` is its home, already marked a ceiling;
- that released needs verified evidence: `settle_task` says it;
- that only failed own repairs count and every check must pass: the repair ledger counts them and the merge reads the checks again;
- the person-start bullet: the person-start wake names each step, for a Start and for a queue;
- that it has no file reads: its tools are that fact;
- that with autonomy off the host refuses its merge: the autonomy-off settle refusal says so and names the person's button;
- what a capped task holds until the steer: the CI cap wake says it.

The tools no longer restate their own refusals: `emit_card`'s two refusals, `settle_task`'s discard, answered, released and open-children refusals, `update_task`'s policy refusal, `close_card`'s unknown id and `personalize`'s unknown surface.
The card authoring text both agents read drops the write-in gap, `anything_else` and figure-size refusals, which name their repair when a card breaks them.

The close sentence and the two sentences after it stay, marked as one ceiling in `piResources.ts`.
`tests/gm-fixed-context.test.ts`'s ledger gains a refusal home and three wakes, and names each moved rule's home there.
The fixed context falls by about 453 tokens, from 19,747 to 19,294: the prompt by 265 and the tools by 188.
The replay gate moves no number.
