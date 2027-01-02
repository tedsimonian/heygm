# An answer to a reply under an ended card lands in its thread

An earlier task's nightly product audit found three answers refused because their card closed seconds after the person replied under it: the person's own click, a returned browser, and the GM's own close of a move card, after which the GM put up a second card to answer.
The person chose to build its finding 3 ("Start a task now to build it"), and an earlier task carries it out.

An ended card still on the person's screen already takes an answer as an open card does.
The host now also takes, on any other closed card, a line naming the person's newest message on the card's latest showing: a dated line that answers that message and leaves the card closed.
An older message, or one from an earlier showing, is still refused, in words that say the line without `answers_message` passes.

A helper's thread-reply wake for a card that had already ended adds one sentence saying so: answer with `reply` naming `answers_message`, since `emit_card` under that id would show the card again, and anything new to decide goes on a new card.

Both words reach a turn only for such a reply, so the fixed context does not grow, and no prompt or tool description changes.
