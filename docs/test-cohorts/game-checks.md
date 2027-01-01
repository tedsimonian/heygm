# HeyGM's own checks of a game, and its judge

`src/core/factory/gameChecks.integration.test.ts` keeps vitest's 5 s default,
except two that skip without Chrome:
one plays a real web game three times and has 90 s,
and one watches it five times,
good and broken,
and has 120 s.
It runs real Git and the system's shell over a small game's own checks, one of them stopped at its time limit (`docs/game-map.md`).

`src/core/factory/gameJudge.integration.test.ts` keeps vitest's 5 s default.
It runs real Git over a small game with a vision page, with a stand-in for the model (`docs/game-judge.md`).
