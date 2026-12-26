---
name: game-systems
description: "Keep a game's systems working together: write its systems map, .heygm/systems.json, find what a change can break, spot two systems that fight each other or are not fun together, and offer fixes. Use before adding a system, when changing one others lean on, or when parts of the game clash."
---

# Make the systems fit each other

A system is one part of the game with its own rules: fishing, the shop, the day clock, saving. Lines marked **Ours** are HeyGM's judgment.

The map holds only what code cannot say for itself: what each system is for, who owns what, and what the person decided. Do not describe the code in it. In tests on real projects, written overviews did not help AI helpers find files, and context files raised cost by about a fifth ([study](https://arxiv.org/abs/2602.11988)). A script compares this map with the code, so it cannot quietly go out of date.

## The map

One committed file, `.heygm/systems.json`:

```json
{
  "version": 1,
  "shared": [
    { "id": "gold", "name": "Gold", "kind": "resource", "owner": "wallet", "code": ["state.gold", "earn", "spend"], "saved": true },
    { "id": "paused", "name": "Pause", "kind": "state", "code": ["state.paused"], "saved": false }
  ],
  "systems": [
    { "id": "wallet", "name": "Wallet", "does": "Holds the player's gold, 50 at most", "files": ["src/wallet.js"], "reads": ["gold"] },
    { "id": "shop", "name": "Shop", "does": "Sell crops, buy a better sword", "files": ["src/shop/"], "adds": ["gold"], "sets": ["paused"] },
    { "id": "fishing", "name": "Fishing", "does": "Wait by the lake for a fish", "planned": true,
      "pace": "calm", "when": ["day", "night"], "adds": ["gold"],
      "built": { "how": "A timer and one key.", "why": "The smallest version that shows if waiting is fun." } }
  ],
  "decisions": [
    { "clash": "two-sources:gold:fishing+shop", "why": "Fishing is the slow, safe way.", "on": "2026-12-26" }
  ],
  "ignore": ["test/", "tools/"]
}
```

- `shared` lists what more than one system uses. A `resource` is an amount: gold, health, time, ammo. A `state` is a fact: paused, night, which quest is open. Leave out what only one system uses.
- `code` gives the exact words the code uses for it, functions too. Prefer `state.gold` to `gold`. The search needs whole words and knows no more than that.
- `owner` is the one system whose code may change it. Others call that system. Give one to anything with a rule, such as a limit.
- `saved` says if it is in the save file. Every shared thing must answer.
- Each system `adds` and `takes` resources, `sets` states and `reads` either. `files` takes folders and `*`.
- `pace` is `calm` or `tense`, for systems the player feels. `when` names the moments it runs, in your own words, the same words each time.
- `built` holds the chosen technique, one short sentence each for how and why.
- `planned` marks a system nobody has built.

Start with the five to ten parts a player would name, plus saving. Ten rows that are true beat forty that are guessed (**Ours**).

## The check

Run this skill's script from the game's folder. It uses no AI, and needs Node 20 or newer and nothing else.

```sh
node check-systems.mjs                         # the whole map
node check-systems.mjs --touch fishing         # what one system reaches
node check-systems.mjs --changed main          # what your change reaches
node check-systems.mjs --touch fishing --picture fishing.svg
```

- **FIX**: the code and the map disagree, or code changes what another system owns. Repair it. This fails the check.
- **ASK**: a design question. This never fails, since a clash can be on purpose.
- **NOTE**: something for you.

Copy the script to `.heygm/check-systems.mjs` and add it to the game map as a `rules` check, `node .heygm/check-systems.mjs`. HeyGM then runs it on every version offered, and other developers have it too.

It reads code as text. It cannot read Unreal Blueprints or other binary files, follow a name built while the game runs, or see something shared that nobody listed. Two systems can still clash in ways it does not see.

## Before a new system is built

1. Add it as `planned`, with what it would share. Run `--touch` on it.
2. Read the older systems it can change. Open their code only where they meet.
3. Ask the questions below for each older system it meets, and for any that runs at the same moment.
4. Report the one to three clashes that matter most, with fixes and the picture. Most pairs are fine. Say so in one line.

Look at pairs first: in many kinds of software, most failures came from one or two conditions together, and fewer from three or more ([NIST](https://csrc.nist.gov/projects/automated-combinatorial-testing-for-software/combinatorial-methods-in-testing/interactions-involved-in-software-failures)).

## Are these two fun together?

| Ask | A real case | Fixes to offer |
|---|---|---|
| Does one give the reward the other is built on, but easier? | Diablo III's auction house gave loot without the monsters. Blizzard removed it, because it undermined "kill monsters to get cool loot" ([Blizzard](https://news.blizzard.com/en-us/article/10974978/diablo-iii-auction-house-update)) | Give each its own reward; make the easy one slower or limited; let one feed the other |
| Does a dull way pay best? | In Civilization III, chopping and replanting forests paid without end, and was tedious. "Players will optimize the fun out of a game" ([Johnson](https://www.designer-notes.com/game-developer-column-17-water-finds-a-crack/)) | Pay less each time; cap it; pay for the fun way |
| Do both want the player's whole mind? | Sid Meier called Covert Action "two games competing with each other": after an action scene, players forgot the mystery ([Johnson](https://www.designer-notes.com/?p=119)) | Put them at different moments; shrink one; pick one |
| Does one break the other's mood? | A calm wait beside a monster (**Ours**) | Separate them; or make the risk the point and give the player the choice |
| Do they do the same job? | "If a given skill chain is too similar to another skill chain, then there is no need for it" ([Game Developer](https://www.gamedeveloper.com/design/curating-your-game-s-system-design)) | Join them; give one a new job; cut one |
| Does winning make winning easier? | Money buys what earns more money ([Machinations](https://www.gamedeveloper.com/design/the-designer-s-notebook-machinations-a-new-way-to-design-game-mechanics)) | Rising prices; a limit; help for the one behind |
| Does it touch nothing? | A part the player can skip without noticing (**Ours**) | Connect it to one thing they already care about; or leave it out |

Some mixes also break in ways a player sees at once:
- **Saving and anything new:** old saves must load, and a new thing must say what it saves.
- **Pause, slow motion, menus and cut scenes:** two of them at once. Count who asked for the pause; do not flip one switch.
- **The same gift twice at once.** Code that keeps the old value and puts it back later breaks when two overlap. Keep a list of what is active, and work the value out from it.
- **A random world with online play or shared seeds:** the same seed must give the same world.
- **A made-up level with a new move, door or key:** every level must still be finishable.

## Make it deep without making it big

- Connect before you add. Letting two parts you already have affect each other is a cheap way to more depth ([Game Developer](https://www.gamedeveloper.com/design/curating-your-game-s-system-design)). Astroneer deepened its crafting by giving existing machines their own outputs, with no new machines ([Game Developer](https://www.gamedeveloper.com/design/how-system-era-overcame-creative-paralysis-to-fix-i-astroneer-s-i-crafting-system)).
- Prefer one rule that many things follow to a special case for each pair. Special cases become "a large cobweb" ([Polack](https://www.gamedeveloper.com/design/a-guide-to-systems-based-game-development)).
- Get each system good alone, then join it to the others one at a time (same source). Teach the player in that order too.
- The same action gives the same result everywhere. Players stop trying things when it does not (same source).
- Finish the connection before starting another system: what the player sees, hears and can undo when the two meet (**Ours**).

## Offer the fix

Say what the player would feel, then two or three fixes and "leave it as it is". Mark one pick and name the pillar it serves. Show the picture the script draws: the new system in the middle, dashed red lines where there is a question. For a change in play, draw two example turns side by side, marked as a sketch.

> Fishing pays 20 gold for waiting. Monsters pay 3 for a fight. I think players will fish all night and skip the monsters. That is a guess. You could:
> A. Fish heal you instead of paying gold. *(my pick: monsters stay worth fighting, and fishing helps you fight)*
> B. The lake empties after two fish a day.
> C. Leave it, if you want a fishing game with monsters on the side.

When they choose, write it under `decisions` with the clash's whole name as the script printed it. If a third system joins that clash later, its name changes and the question comes back once. Never write a decision the person did not make.

Then build it, play both systems in the same run, and let the person judge the fun. Never say two systems are fun together because the check is quiet.
