---
name: game-techniques
description: "Pick how a game system should work and show the person what they would get: saving, cloud saves, databases and data files, handmade or generated levels, which generation method, randomness and drops, big worlds, enemy brains and pathfinding. Use before building one of these for the first time, when the idea names one, or when the current way hurts."
---

# Pick the technique, show the result

The person picks what the player gets. You pick what is under it. Lines marked **Ours** are this project's judgment; the rest links its source.

## 1. Sort the choice
- **The player would notice it:** handmade or generated levels, where a failed player comes back, how luck feels. Offer it.
- **Nobody would notice it:** file format, database, seeds, pathfinding method. Pick it yourself, plainest first. Say it in one sentence in the report.
- **Costly to change later** (online play, player accounts, a world too big to load at once): treat it as noticed, even if it is hidden.

Choose only for the system this job builds. A game with no enemies needs no enemy brain. What the game or the person has already chosen stays, unless it now causes a problem you can show.

## 2. Open one page
| The system | Page |
|---|---|
| Levels, maps, worlds, placing things | [worlds.md](worlds.md) |
| Saving, retrying, cloud saves | [saving.md](saving.md) |
| Item lists, databases, online records | [storage.md](storage.md) |
| Drops, dice, seeds, shuffles | [luck.md](luck.md) |
| Enemy choices, finding a way | [minds.md](minds.md) |

A system without a page works the same way. Look for how two released games and the engine's maker do it, link them, and say when you found nothing solid.

## 3. First guess by idea
All **Ours**. The person's own words beat this table.

| The idea sounds like | Levels | Saving | Luck |
|---|---|---|---|
| Story, puzzle, platformer, horror, rhythm | Handmade | Checkpoints that save by themselves | None, or fixed |
| Run, die, try again | Handmade rooms in a new order | One save for the run, removed at its end | Fixed seed for each run, softened drops |
| Card game with runs | Map of choices | After every fight | Shuffled deck, softened rewards |
| Digging, crafting, survival | Generated land | Seed plus what the player changed, autosave | Resources placed by rule, not by dice |
| Story in a big open world | Handmade places on generated or sculpted land | Autosave plus manual | Softened drops |
| City, farm, factory, sports manager | One generated or handmade map | Manual plus rotating autosaves | Small, shown before it matters |
| Loot hunt | Generated halls with handmade set pieces | Character saved at once, level made again | Growing chance for the best items |
| Match against others | Handmade and equal for both | Results on the server | Little, the same for both |
| Online world that never stops | Handmade | On the server, all the time | Rolled on the server |
| Quick phone or web game | Handmade, or endless pieces in a row | By itself, after every round | Shuffled pieces |

## 4. Show two or three results
When the choice is the player's to notice, show it before building. Draw with the script here: it costs no tokens, needs only Node, and works for any engine.

`node scripts/sketch.mjs --list` names every picture. `node scripts/sketch.mjs --out <your evidence folder> room-kit caves handmade` draws them.

Each world or luck picture holds three plays side by side, so the person sees what changes. Look at every picture yourself first. For a system the script cannot draw, make the cheapest sketch that shows the difference.

Put them on one decision card:
- Two or three options, your pick marked as the default with one plain reason tied to **their** idea.
- Under each picture, one sentence on what the player gets and one on what it costs them. No method names here.
- One line: "Sketch, not the game." Say the real art will look different.
- Everything else goes in a closed `<details>` called "How it works": the method's name, games that use it, sources, risks, and what you picked quietly.
- Mixing two options or something else is a fine answer. Never press.

Example, for "a spooky mine that is different every time":
> **Rough caves** (my pick). Every trip digs a new natural mine. It can feel samey after many trips, so I would add a few special rooms by hand.
> **Handmade rooms, new order.** Each room is a planned scare. Players start to know the rooms.
> **One handmade mine.** The best planned scares. It is the same on every visit.

## 5. Build the smallest real one and prove it
Each page ends with a proof. Add it to the game's checks. A drawing proves nothing about fun: let the person play a rough version before anyone makes art for it.

## 6. Write it down once
Put the choice on that system in `.heygm/systems.json`, in its `built` field: `how` in one sentence, `why` in one sentence naming what it was picked over. Use `"planned": true` while nobody has built it. The game-systems skill holds that file. A game without one gets both sentences in your report.
