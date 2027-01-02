# The person types an address in the task browser, so a helper never asks for a link

An earlier task designed an address bar for a task's browser, and the person approved it.
A sign-in that emails a link sent the person into a card's reply to pass the link on: three moves between the person and the helper, and the link kept in the card's thread, the helper's conversation and the model service that reads it.
The task browser's row now has an address field that takes what the person types or pastes while holding the page, and Enter opens it without recording it anywhere.

What a helper is now told:

- `emit_card`'s `browser_handoff`: while the person holds the browser they can type or paste an address there, so never ask for a link in a reply.

Home: `browser_handoff`'s description, beside the rule that only the person's Return control resumes the helper.
A helper's fixed context grows by about twenty tokens; the GM's is unchanged, since it does not carry `browser_handoff`.
