# What reaches the person leaves only the person's part

The person's question of why a review card offered the person a step the studio could do, and the person's choice of the shorter, outcome-stated version over four case-by-case rules.
A reviewer wrote a way forward as a person-only step without checking it, and the GM quoted it as an option; the shared rule said "never ask" and "check first if it is done", which neither read as covering an option or a step they wrote.

What the GM and every helper are now told, in `FLEET_WORK` (`src/core/prompts/fleetWork.ts`), its one home:

- Whatever reaches the person - a question, an option, a step - leaves them only what the fleet cannot do.
- Everything else is done or checked first, by the agent or through a helper, and the agent looks for a way that needs nothing from the person.

The person-only list is unchanged word for word, so consent, sign-in and signing boundaries do not move.
No recipe, tool description or wake changes; the review card recipe keeps quoting the reviewer, and the outcome now governs what the quoted option may hand the person.
The fixed context grows by about 10 tokens.
