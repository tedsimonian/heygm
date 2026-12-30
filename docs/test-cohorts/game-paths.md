# A game's saved plan

`src/core/game/gamePaths.test.ts` is on the integration list, because it drives real git: a game's plan is saved in the history of a scratch project.
It keeps the 5 s default.

`src/core/game/gameHistory.integration.test.ts` is there for the same reason: it saves whole scratch games.

`src/core/game/gamePlayers.test.ts` is there too: a player's note must be in the saved game before its work starts.
