# The card's lifecycle in a steer's response context

An earlier task's session audit found that passing the person's card reply to a helper was refused on the first try every time: steer_helper's `response_context` asked for the card's lifecycle, which the GM is never shown, so it guessed and was refused.
The person chose to start the fix.

- steer_helper's `response_context` now carries only `card_id` and `person_message_id`; the `lifecycle` field is gone, and its description no longer asks for one.
- The host fills in the card's current lifecycle and still refuses a message that is not the person's in it. The refusal names the card's current person messages and says to name one of them or leave `response_context` out.
- The fixed context shrinks by a few tokens.
