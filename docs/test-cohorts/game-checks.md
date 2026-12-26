# HeyGM's own checks of a game

`src/core/factory/gameChecks.integration.test.ts` keeps vitest's 5 s default, except the case that plays a real web game three times, which has 40 s and skips without Chrome.
It runs real Git and the system's shell over a small game's own checks, one of them stopped at its time limit (`docs/game-map.md`).
