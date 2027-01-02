# A cut file tells the GM to start a helper for the rest

An earlier task planned it and the person chose to build it: when a pasted or attached text file is cut, the GM's copy should hint that a helper reads the whole file.
The GM has no file reads, so a cut file left it with a 2,000-character preview and a pointer it cannot open, and it could ask the person to send the text again.

What the GM is now told:

- Under a cut file's pointer, in its own copy only, one line: "[GM: only the part above reached you. If the ask needs the rest, start a helper from this message; it gets the whole file. Do not ask for the text again.]"
- The line comes only when characters were cut, so a short paste of many lines, which is written to a file whole, gets none.
- Its copy is a message from the main box, a reply on a card it answers, and the files any choice carries to it, including a choice on a helper's card that the app carries out or that closes an answer task. A helper's copy gets no line, since a helper can open the file; the vocative keeps the line harmless when the GM passes its words on into a builder's brief.

Home: the line under the pointer (`CUT_FILE_GM_HINT`, `src/core/overflow.ts`), a context block the host adds to the person's message. No other home says this rule.
The GM's fixed context does not grow; each cut file costs about 41 tokens in the turn that carries it.
