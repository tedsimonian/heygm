---
name: game-updates
description: "Plan, check and write up an update to a released game: version numbers, old saves, a way back, going out in small steps, and patch notes that fit each store. Use for a patch, a hotfix, a content update, patch notes, or an update that went wrong."
---

# Update a game people already play

A new game can only disappoint. An update can break something people love. So every update needs a way back **before** it goes out.

HeyGM never uploads, publishes or posts. It gets the files and words ready, gives the steps, and the person presses the button.

## 1. Pick the size

| Size | What goes in | How fast |
|---|---|---|
| **Urgent fix** | Only this: the game does not start, saves are lost, players cannot go on, private details leak, something paid for is missing, or a small and safe fix for a crash many players meet | As soon as it is checked |
| **Patch** | Several fixes and small changes | When enough is ready |
| **Content update** | New things to do | Planned and told ahead |

Expect to need an urgent fix. In [a study of 50 popular Steam games](https://doi.org/10.1007/s10664-016-9480-2) ([its author's summary](https://sail.cs.queensu.ca/data/pdfs/PhD_Thesis_Defense_Dayi.pdf)), 80% had needed one. So right after any release, plan some days with nothing new, and do not send an update just before going away.

Start an urgent fix from the exact version players have, not from unfinished work.

## 2. Number it

Every build that leaves the computer gets a new number, and a number is never used twice. Show it in the menu, and use the same one in crash reports, the store, the notes and the Git tag. `1.4.2` can mean: big change, new things, fixes.

## 3. Check it like a player

Play the packaged build, not the editor:
- **Update over the old version.** Do not only install fresh, because players do not.
- **Load old saves**, one from each version ever released, always on a copy. Then play on and save again.
- See that the fault is gone, and that the things near it still work.
- Start it on each system it is sold for. Say which were **not tested**. On a new kind of device, check first that the game can be played at all: a game that knows only a keyboard cannot be played on a phone.
- For an online game, players on two versions must not quietly end up together. Open game-multiplayer if it is available.
- Keep the build and its debug files, as game-crash-reports says.

## 4. Have a way back

Write three lines before it goes out:
1. **Which version to go back to, and how.** The last one may be the broken one. If that build is lost, fetch it from the store before sending the new one. Stores differ a lot: open [stores](references/stores.md) and read only the stores in use.
2. **What happens to saves** made in the new version if you go back. If the old version cannot read them, going back loses progress, and only a new fix is safe. Better: make the game copy a save before changing it.
3. **When to go back**, such as "the game does not start for some players" or "saves are lost". Agree now, while everyone is calm.

## 5. Send it in small steps

Use every step the store has: first a few testers on a hidden test version, then a small share of players, then everyone. Not every store has all of them.

Then watch. Look at crash reports and at "What players said" on the Roadmap after about an hour, the next day and at the end of the week. Compare with the version before. A new crash that hits many players means stop, and use the way back.

## 6. Write patch notes

Write for a player, in the game's own voice. For each thing, say what is different **for them**:

- Say: "The gate in Level 2 now opens after you retry." Not: "Fixed null reference in GateController."
- Put the biggest thing first. Group the rest as **New**, **Changed** and **Fixed**, and leave out empty groups.
- **If something got harder or weaker, say so and say why.** Players find out anyway.
- List **known problems** you are still working on, and any way around them.
- Say if players must do something, such as update the game to play together.
- Thank players who reported a fault, and name them only if they said yes.
- Write only what is truly in this build and was checked. Promise no dates.
- Do not say only "Bug fixes and improvements". It tells nobody if their trouble is gone.
- Do not explain a security hole or a cheat until the fix has reached players.

Write the way back and the store's steps in `game/live/release-<version>.md`.

Keep one file per language in `game/live/notes/<version>/`, named by its language, such as `en-US.md`. Write the main one first. Translate it as a draft with game-languages. Then run:

```sh
node scripts/check-notes.mjs --main en-US --stores steam,google-play game/live/notes/1.4.2
```

Run it from this skill's folder, with the full path of the notes in quotes. It needs Node 20 or newer and nothing else. It checks each store's length limit, missing languages, left-over marks such as TODO, and words only a programmer knows. It cannot tell if the notes are **true**. Read them against the list of changes yourself.
`--play game/live/notes/1.4.2-google-play.txt` also writes them in the form Google Play wants to be pasted.
For the first release on a store, do not list fixes: nobody there met the faults. Say what the game is.

Give the person the finished text and the store's steps. After it is out, add each fixed crash to `game/live/fixed.json`, as game-crash-reports says.

## If an update went wrong

1. Stop it from reaching more people, with the store's step.
2. Tell players in one or two plain sentences: what is wrong, what to do now, and that you are on it. If saves are at risk, say "please do not play until we update" first.
3. Go back, or send one small fix. Check saves before choosing.
4. When it is calm, add a check that would have caught it.
