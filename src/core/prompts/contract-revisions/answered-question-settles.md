# An answered question is settled

A plan, built by its follow-on task: a reviewer raised a question the person had already answered on its earlier Review finding card, under a new card id.
Its round's decisions dated from the round's start, the person's answer went to the builder only, and its read of the earlier card said only that the card was closed.
The person chose to keep a refusal at `emit_card` as a backstop and to give it a careful review.

- The `tasks` card read of a closed card carries `ended`: how it ended, by whom, when, the choice and the answers.
- The helper's card rules gain one sentence: a question the person answered on a card is settled, so read that card before asking it again and act on its answer.
- The reviewer's Review finding round (`REVIEW_CARD_RULES`) says to read an earlier round's card before asking its question again, that the round's decisions date from its start, and that an answer settles the question.
- A builder's report wake names its reviewer's open Review finding cards, so the GM asks nobody for a card already up.
- `emit_card` gains `asks_again` `{ card, why }` in the shared parameters, with one sentence naming its two fields, since a nested field carries no description of its own; its refusal of a repeated question says when to pass it and what the card then opens with.
