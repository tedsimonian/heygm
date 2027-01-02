# The GM can sign off its own card

From the person's ask to "figure out why it didn't count the earlier card interactions as answer to my message".
The GM showed an answering decision for a cut-off message.
The person never pressed its buttons; they wrote under it, and later wrote that it could close.
The GM answered in the thread and called `close_card`, which records its own withdrawal and answers nothing, so the message the card was shown for read as missing and the app raised its "has not answered your message" notice.
A helper already had `signs_off` for this case; the GM had no such mark on its own cards.

What the GM is now told:

- `emit_card` has a top-level `signs_off` parameter for the GM alone, which says only what the mark does: with a reply alone and `answers_message` on its own card it ends the card as read, as Done does, so the message it answers counts it; `close_card` withdraws a card and answers nothing.
  The host refuses the mark, with its reason and writing nothing, on anyone else's card, a card no longer on the stack, a card still asking or continuing, one carrying a merge, a settle, a write request, a host action such as a required action's Confirm and Not now, or a browser hand-off, or a line not naming the person message the card waits on.
  A mark beside a body is refused: it goes on a reply alone.
- The `about:` line of a turn the person wrote under the GM's own card adds when to mark the answer: when their words, however put, say they need nothing more from the card and ask, correct or approve nothing, it passes `signs_off` true with that reply instead of `close_card`.
- `close_card`'s answer about a message left with no answering card adds what follows: unless it gets an answer this turn, the app asks the GM once more when the turn ends, or shows the person its notice if it already asked.

Homes: the judgment is the `about:` line's alone, served only on a turn about the GM's own card that the mark could end; the effect is the parameter's; the consequence is `close_card`'s answer, served only when a close leaves a message without an answer.
No word, test or rule names a phrase: the GM judges what the person's words mean.

The parameter adds about forty tokens to the GM's fixed context; the other words are served only on the turns they apply to.
