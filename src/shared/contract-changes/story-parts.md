# The parts of a story, and where it is in the game

A story's outline can name its `parts`, and a chapter can be marked as the `end`.
A page can hold `want`, `block` and `rule`, and a scene `leadsTo`, each empty when it is missing.
A story book carries `placed`, where tasks put its pages in the game, and `asked`, the pages the person asked the GM to put there, both empty when they are missing.
`gm:story:pages:build` approves the pages it names at the revisions the person saw, or none of them, and notes which ones to ask the GM for.
An older window shows none of this and its story still reads; an older home refuses `gm:story:pages:build`, so nothing is approved and nothing is asked for.
