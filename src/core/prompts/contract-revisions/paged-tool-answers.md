# The GM reads a long tool answer in pages, with read_more

An earlier task's audit found that a GM on Antigravity read only the two ends of 78 of 594 tool answers: the program cuts any tool answer over about 10,000 bytes and saves the whole in a file the GM has no tool to open.
The person chose to start finding 1: each model client states the tool-answer size it takes whole, and the GM's tools page inside it.

Each client's control profile now says how long a GM tool answer it takes whole (`toolAnswerWhole`): 200,000 characters on Claude, the seat's raised band, and 9,000 bytes on Antigravity; Pi takes any answer whole.
A GM tool answer longer than that arrives as its first page, which opens with "This answer does not fit one read. Read the rest with read_more before acting: one call for each offset in pageOffsets, all at once.", a `pageOffsets` line listing every later page's offset, and a page line naming the answer, the offset, nextOffset and the length.
The list lets the GM read the rest in one round of calls, since Antigravity counts each round against the turn's 40 model requests; an answer whose list would fill more than half a page leaves it out and says "nextOffset continues." instead.
The new `read_more` tool reads a page of that answer from the copy the host keeps, so a page never runs the tool again; its home is its own description.
The tool list is one longer (`GM_TOOLS`), and the fixed context grows by about 60 tokens, the tool's description and two parameters.

The ledger entry that comes with it:

An earlier task's build. A GM answer past what its client takes whole arrives as a first page listing every later page's offset; read_more reads them in one round.
