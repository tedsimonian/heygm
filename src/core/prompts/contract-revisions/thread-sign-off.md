# A helper's line can sign an answer off

The person's direction A: "the helper marks a reply that says you are done, in any words, as closing, and a seen answer is never asked for again".
On an earlier task the person wrote under a helper's answering decision that they would take it from there and closed the card.
A decision closed without a choice answered nothing, so the helper's finished report was refused, its card came back, and once the task ended the GM was asked for the missing answer and wrote a note of its own.

What the studio is now told:

- The helper thread steer's preamble says when to mark a line: when the person's words, however put, say they need nothing more from the answer and ask, correct or approve nothing, the helper answers naming `answers_message` with `signs_off` true.
- The helper `reply` tool has a top-level `signs_off` parameter that says only what the mark does: it closes the answer as Done does.
  The host refuses the mark, with its reason and writing nothing, on a merge, a write, a card still asking, an interim line, or anything but the helper's own answering card of an answer task.
- `CARD_REPLY`'s "Replies resolve nothing" sentence, read by every persona, now names the `signs_off` exception.
- The `reply` tool's description no longer repeats how to revise a card with the answer as its reply, which `CARD_REPLY` already says to every persona; it keeps only that a line is never a card or actions.

What the host now does without a new word: once a message's work has ended, an answering helper card the person saw since the message is its answer, so the helper's finished report is not refused, the GM's answer-missing wake does not go out and no closing note goes up.

Homes: the judgment is the thread steer's alone, the effect the parameter's, and `CARD_REPLY` only names the exception.
No word, test or rule names a phrase: the helper judges what the person's words mean.

The trim pays for the parameter: the helper's fixed context shrinks by about nine tokens net, and the GM's grows by about three.
