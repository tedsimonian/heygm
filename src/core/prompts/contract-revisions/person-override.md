# The person's override

An earlier task builds an earlier task's saved plan as the person answered it: one registry of holds with levels, one recorded override that his words pass, and five fixed limits.
`update_task` takes `override` (`holds`, `until`): in a turn that carries the person's own words, the GM declares which soft holds those words pass, for this version or the task's life, and empty `holds` takes it back.
The host keeps his words from the turn as the override's reason and refuses one in any other turn; only the GM records, so a helper's refusal tells it to report his words.
Every soft refusal now ends with its hold's sentence, which names the override to the GM, or names its own way for the stronger-model limit and a start's waits; every fixed limit's refusal says no one's word passes it.
Those sentences are the hold's one home, written by `src/shared/holds.ts` beside each refusal, so the prompt says nothing new about holds.
The repair, re-review and rerun limits are soft: an override that names one reopens it at once.
The GM's own cards no longer hold its own merge (the person's answer to the plan's question 9).
The fixed context grows by about 103 tokens, from 19,644 to 19,747, all of it the new parameter.
