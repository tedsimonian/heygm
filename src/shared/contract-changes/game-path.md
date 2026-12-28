# The path from an idea to a released game

`inf:game:list`, `inf:game:open`, `inf:game:start`, `inf:game:change` and `inf:game:add-picture` read and write a game's path, a file in that game's own project (docs/game-path.md).
A home without them refuses each, and the window says that the game could not be opened.
Only the first mate's own window asks `inf:game:add-picture`, since the picture's path is on that computer.
`inf:game:start` may carry the person's idea and the kind of game it already says; a home that knows only the name and the way refuses such a start, and the window says that the game could not be started.
`inf:game:add-picture` takes any kind of file up to 50 MB.
