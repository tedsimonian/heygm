# A move between computers that does not finish is the GM's to hear

From finding 4 of the earlier task audit, which the person chose to build.
A move the person asked for could end unfinished, most often with "The task's conversation there is still held here.", and the host wrote why only to the task's timeline and the feed.
Nobody answered the card or message that asked for the move.

What the GM is now told: a new wake, `computer-move-unfinished`.
It names the task, the computer it stays on and the one it was going to, the reason in the host's words, and that the task stays where it was with its work and conversation.
When the move was asked on a card (`move_task`'s `from_card`, kept as `ComputerMove.card`), it says to answer once in that card's thread with `emit_card` and `reply`.
When the GM asked it on the person's words with no card, it says to tell the person where they asked; when the person asked from the task's record, to tell them in the conversation.
It ends by saying to explain in plain words that the task did not move and why, and to ask again with `move_task` only on the person's word.

`move_task` now keeps `from_card` on the move from the moment it is asked, so a move that fails before it starts crossing still names its card.

The prompt and the tools are unchanged, so the fixed context does not grow.

Home: the wake.
