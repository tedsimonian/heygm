# The conversation's paged read

The new request `gm:conversation:thread` reads one page of the conversation, newest first: the person's messages with the GM's reply lines, the person's presses of a card's own buttons, and the lines the person typed under cards with the author's answer (`conversationPageSchema`, `src/shared/conversation.ts`).
It takes an optional cursor, the oldest round of the page before, and a page size of at most 100.
A home from before refuses the request, and a desktop window's conversation card then shows the two rounds the last turn holds.
