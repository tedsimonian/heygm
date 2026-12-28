# The first game's start in the first mate's introduction context

The person approved a start screen for their first game in place of the four outcome starters on the empty stage.

What the first mate is now told, in the `introduction` context block of a stage-greeted profile (`greetingState` is `"stage"`):

- The title is "What game shall we make?", and the body names the box, its three ways to start, and what each one does.
- Words sent from the box are asked about first; with "No, just talk" they reach the first mate as a message.

The payload keeps its shape, and a profile with a saved welcome card is told what it was told before.
Home: `src/shared/stageGreeting.ts`, served by `src/core/orchestrator/firstmateContext.ts`.
The entry stands in place of the old one and costs about 60 tokens more; the fixed prompt does not change.
