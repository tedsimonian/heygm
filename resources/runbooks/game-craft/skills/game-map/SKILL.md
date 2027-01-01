---
name: game-map
description: "Write or change .heygm/game-map.json, the commands HeyGM runs to build, test and play a game before a version is offered. Use to make a map, add a check, or repair one that is slow or proves nothing."
---

# Teach HeyGM how to check this game

The map is one committed file. HeyGM runs its commands from the game's folder, one at a time, on the exact version you offer. Any engine fits, because each step is a plain command.

```json
{
  "version": 1,
  "start": "npm start",
  "checks": [
    { "id": "build", "kind": "build", "what": "The game builds", "run": "npm run build" },
    {
      "id": "score",
      "kind": "rules",
      "what": "Clearing a row gives points",
      "run": "node --test test/score.test.js",
      "mustFail": "node --test test/score.broken.test.js"
    },
    { "id": "first-round", "kind": "play", "what": "A player can walk and jump", "plan": "play/first-round.json" }
  ],
  "actions": [
    { "id": "clear-row", "does": "Fill a row to clear it", "checks": ["score", "first-round"] }
  ]
}
```

## The parts
- `kind` is `build`, `rules`, `play` or `look`. HeyGM runs them in that order, cheapest first, and stops at the first failure.
- `what` is one short sentence the person will read on the card. Say what the player gets, not the name of the test.
- Each check has a `run` command or a `plan`, never both.
- `run` passes with exit code 0. Any other exit code is a failure. Print why, since the last lines come back to you.
- `mustFail` runs the same check on a game broken on purpose. It must fail. If it passes too, HeyGM answers "could not tell".
- `seconds` is the time limit: 120 if you say nothing, 900 at most.
- `os` lists `windows`, `linux` or `macos` when a check runs on only some of them.
- `actions` has one entry for each thing a player can do, and the checks that cover it. An empty list is an honest "nobody checks this yet".

## Write it
1. Find how the project already builds and tests. Use those commands. Add nothing new when one is there.
2. Run each command yourself from the game's folder, on a clean checkout. A command that needs a window you opened by hand will not work.
3. Write only to files Git ignores. If a check changes the game's own files, HeyGM throws the result away.
4. Use a fixed random seed and wait for a thing to happen, not for a number of seconds. A check that fails and then passes on the same version counts as "could not tell".
5. Break one rule on purpose and see the check fail. Keep that as `mustFail` when it is cheap to keep.
6. Commands run in the computer's own shell: `sh` on Linux, `cmd.exe` on Windows. Put anything longer than one step in a script.

## Playing the game
A `play` check does what a player does: press keys, wait for the game to answer, and read what happened. Reading the score from the code is a `rules` check.

For a web page, a Linux or Windows program on a computer of that kind, or an Android APK in the person's own emulator, write a `plan` and let HeyGM play it, a web page in the app's own browser. A script of your own needs a tool such as Playwright, which the person's computer often lacks, even when yours has it. Write one only for what a plan cannot see, with tools the project already names. HeyGM asks the person, presses the keys, looks at the pictures and also catches a freeze, a blank picture, errors in the log and slow drawing. It then plays once more with no keys, and that play must fail, so a plan that would pass with nobody playing proves nothing.

```json
{
  "name": "First round",
  "target": "web",
  "start": { "folder": "dist" },
  "seed": 7,
  "steps": [
    { "waitFor": { "id": "loaded", "color": [0, 255, 0] }, "picture": "start" },
    { "key": "ArrowLeft", "forMs": 700, "picture": "left" },
    { "forMs": 4000 }
  ],
  "checks": [
    { "kind": "moves", "id": "hero-left", "before": "start", "after": "left", "color": [0, 255, 0], "direction": "left", "atLeastPx": 40 }
  ]
}
```

- `start` is a built page's folder, or `{ "program": "build/game" }` with `"target": "linux"` or `"windows"`, or `{ "apk": "build/game.apk", "package": "com.studio.game" }` with `"target": "android"`. Commit the build, or have a `build` check make it.
- `color` is one the hero alone has. `moves` follows it between two pictures; `{ "kind": "changes", "id", "before", "after", "atLeast": 0.05 }` asks that part of the picture to differ.
- Keys are names such as `Space`, `Enter`, `ArrowUp`, or one letter or digit. `"press": { "x": 0.5, "y": 0.5 }` clicks. Play at least 5 seconds in all.
- A web game that takes a seed reads `?seed=`; `Math.random` is seeded for it. A program reads `HEYGM_SEED`; an Android game reads the text extra of that name from its launch intent.
- A game that stands still between moves needs `"animated": false`.

A map takes the place of the basic look HeyGM gives a game without one, so have at least one check that opens the game.
With no `play` check, the card says nobody has played this version. That is better than a check that pretends.
The person's feeling is never a check. Fun, taste and comfort need them to play.
