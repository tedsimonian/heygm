# The path from an idea to a released game

`gm:game:list`, `gm:game:open`, `gm:game:start`, `gm:game:change` and `gm:game:add-picture` read and write a game's path, a file in that game's own project (docs/game-path.md).
A home without them refuses each, and the window says that the game could not be opened.
Only the GM's own window asks `gm:game:add-picture`, since the picture's path is on that computer.
`gm:game:start` may carry the person's idea and the kind of game it already says; a home that knows only the name and the way refuses such a start, and the window says that the game could not be started.
`gm:game:add-picture` takes any kind of file up to 50 MB.
