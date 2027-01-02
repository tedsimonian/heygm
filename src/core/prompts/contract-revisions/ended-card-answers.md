# An ended card's author answers a reply under it

Outside issue #364, reproduced by an earlier task: a card its author ended while the person had seen it stays on their screen, marked ended, with its reply field, and a reply under it goes to its author as under an open card (`docs/card-authoring.md`, "A card its author ended while the person had seen it").
The author could not answer that reply: the GM's turn named no card, its closing words never reached the thread, a line naming the person's message was refused as written on a closed card, and the answer check's retry named the card by its id.

What the GM is now told:

- The about line of a turn that carries the person's reply under an ended card names that card as it names an open one, with how to answer it (`answers_message`), and ends with `; its author ended it, and it stays on the person's screen marked ended`.
  It offers no `signs_off`, since the card has already ended.
- The thread activity line of such a card ends `awaiting your answer` or `awaiting the author` while the person's newest line under it, written after it ended, has no answer, and `card closed, no answer owed` otherwise.
- `emit_card` with a reply and `answers_message` on its own ended card, and a helper's `reply` with `answers_message` on its own ended card, answer that message instead of being refused; the card stays ended.

The fixed part of the contract is unchanged; a context block for such a reply grows by about 15 tokens for the about line's ending.
