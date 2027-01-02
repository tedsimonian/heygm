# A refused card for a typed message leads with answering true

Filed from an earlier task's reading of the GM's session of Dec 22.
The person typed a question in the main message box about a task whose helper had a plan card up.
The GM's card was refused beside that card: the refusal's first sentence said to write on that card, and its last said to send the card again with `answering` true.
The GM joined the two and wrote its answer as a reply alone on the helper's card with `answering` true.
A line there ignores that mark, and its receipt said only "a comment; it ends no question", so the GM ended its turn on that comment, the message got its one retry, and the helper's thread kept a stray comment beside the later answer card.

What the GM is now told:

- The steer-not-answer refusal, in a turn that read a message typed in the main message box: "task <id> already has its helper's card "<title>" (<card id>) on screen. When this card answers the message the person typed to you, send it again with answering true: a line on that card does not answer that message. Otherwise write on that card instead of a second one beside it: read it with tasks card, then emit_card with id <card id>, with its expected_revision to revise it or with reply alone to write in its thread. Steer the helper with steer_helper when the work is its to do."
  In any other turn the refusal reads as before.
- The receipt of a GM's line on someone else's card that ends no question and passed `answering` true, after the host's words: "Your answering true did nothing: a line on someone else's card marks no answer." and, for each message typed to the GM in the main message box with no answering card up and no work running: "Your line does not answer the person's message <ask id> ("<excerpt>"), typed to you in the main message box, which is still open: send your own card with answering true to answer it."
  A line that passed no `answering` keeps its receipt as before.

Served sentences this alters, in that refusal only (`node scripts/served-sentences.ts` reads the prompt and the tools, which this change leaves as they were, so the list is written here):

- "task <id> already has its helper's card "<title>" (<card id>) on screen: write on that card instead of a second one beside it." becomes, in a typed turn, the refusal's first three sentences above: "send it again with answering true" moved from the last sentence to the second, and "a line on that card does not answer that message" added.
- "Read it with tasks card, then emit_card with id <card id>: with its expected_revision to revise it, or with reply alone to answer in its thread." becomes, in a typed turn, "read it with tasks card, then emit_card with id <card id>, with its expected_revision to revise it or with reply alone to write in its thread.": "answer" became "write", since a line there answers no typed message.
- "When this card answers the message the person typed to you, send it again with answering true instead." is dropped: it is now the refusal's second sentence.

Homes: the refusal (`steerNotAnswerRefusal` in `src/core/pi/cardLint.ts`) and the shared-card receipt (`answeringOnCommentWords` in `src/core/orchestrator/cardMutationText.ts`).
No prompt text or tool description changes, so the fixed context is unchanged.
