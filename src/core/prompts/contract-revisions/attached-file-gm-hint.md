# An attached file tells the GM a helper gets the copy

An earlier task planned it and the person chose to build it (`other-file = copy`): any file that is not a picture or strict UTF-8 text, and text over 5 MB or not strict UTF-8, becomes a file chip whose copy the core keeps with the message and hands over to a helper started or steered from the message.
The GM cannot open files, so its copy carries `[attached file: name, size]` without the original local path and one served hint line.

What the GM is now told:

- Under attached files in its own copy only, one line: "[GM: you cannot open attached files. If the ask needs this file, start or steer a helper from this message; it gets the copy. Do not ask for the file again.]"
- Its copy is a message from the main box, a reply on a card it answers, and the files any choice carries to it. A helper's copy gets no line and instead receives the delivered copy's path in its hand-over folder; the vocative keeps the line harmless if it rides on into a brief.

Home: the line under attached files (`ATTACHED_FILE_GM_HINT`, `src/core/overflow.ts`), a context block the host adds to the person's message. No other home says this rule.
The GM's fixed context does not grow; a message with attached files costs about 37 tokens in the turn that carries them.
