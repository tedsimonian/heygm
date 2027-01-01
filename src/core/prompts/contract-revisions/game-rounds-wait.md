# A game's rounds wait for the person's yes

In a full run through one game, the second build round was set to start by itself when the first one merged, though the plan said to stop and play first.
Each round is paid work.

In a game, the app now files a plan part that is built on another part's change for later, so no merge starts it (`src/core/game/gameRounds.ts`).
What the first mate is now told, in `start_plan`'s answer for such a part: what it waits for, then that it waits for the captain's yes and starts only on their word.

Home: `start_plan`'s answer, `src/core/orchestrator/firstmateTaskTools.ts`.
The fixed prompt and the tool descriptions do not change; the answer grows by about 30 tokens for each waiting part.
