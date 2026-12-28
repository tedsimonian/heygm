# Other choices on a card with several choices

The person asked for a way, on every question, to say that none of the choices fit and to get new ones.

A decision with two choices or more, none of which runs a step, now carries Other choices where it carried Decline.
Its press reaches the card's author as a wake that says the person wants none of the choices, passes on their words, and asks for the same question again with different choices, unless it was settled elsewhere or no longer applies.
A card with one choice, or with a choice that runs a step, keeps Decline and its words.

Home: `NEW_CHOICES_WORDS` in `src/core/orchestrator/captainWakes.ts`; the rule that picks the button is `src/shared/cardDecline.ts`.
The fixed prompt does not grow; the wake's sentence is about 45 tokens in place of Decline's 75.
