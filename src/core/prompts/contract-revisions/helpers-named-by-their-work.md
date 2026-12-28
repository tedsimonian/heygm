# Helpers named by their work

Ted chose on 2026-12-27 that a helper is called by its kind of work plus "guy", such as art guy or test guy, and saw "first mate" still written on cards.
A run of the app had already shown a step named "Read the captain's answers" while the rule said to call the captain you, because the rule spoke only of what the captain reads.

The card rules the first mate and every crewmate share now name step names, task titles, reports and replies beside cards, give the ten names from `src/shared/helperNames.ts`, and say never to write the old words there.
A game that has a first mate or a captain of its own keeps the word.

The rule's home is the shared card rules.
The fixed context grows by about 90 tokens.

The rest of what the agents are told changed with it: prompts, tool descriptions, wakes, command help and the bundled skills now say user, GM and helper where they said captain, first mate and crewmate.
A model repeats the words it reads, so one rule against them in the middle of thousands of uses did not hold.
Names a program reads stayed as they were: tool parameters such as `captain_words`, values such as scope `captain` and owner `firstmate`, saved record columns and the `crewmates/` folder.
Sessions saved with the old words are still read (`src/core/orchestrator/oldWords.test.ts`).

Ted added on 2026-12-28 that work of no named kind goes to the "random guy", where the rule and the app had said helper.
The card rules, the refusal of old names and the window all read that name from the same list.
