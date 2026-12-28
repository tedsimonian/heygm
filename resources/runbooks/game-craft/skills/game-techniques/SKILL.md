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

## 4. Show only what words cannot
Showing costs time and tokens. Take the first line that fits:

| The choice | Show |
|---|---|
| Small: one number, a balance change, easy to undo | Nothing. Pick it, or ask in one sentence |
| A new system or feature where the options **look** different, such as kinds of levels | Two or three pictures |
| A new system or feature where the options **feel** different over time, such as loot, luck, jumps or the price of failing | One playable demo |
| The person asks to see or try it | What they asked for |
| They still do not understand after your words | Offer in one line to draw it or make it playable. Make it after a yes |

Never both pictures and a demo for one choice.

**Pictures.** `node scripts/sketch.mjs --list` names every picture. `node scripts/sketch.mjs --out <your evidence folder> room-kit caves handmade` draws them. It costs no tokens and works for any engine. Look at every picture yourself first. For a system the script cannot draw, make the cheapest sketch that shows the difference.

**A demo.** The smallest thing that lets the person feel the rule. It is a toy with one button, not a small game.
- Cut everything that is not the rule: no hero, no enemy, no scene, no score, no goal, no sound. Loot needs no monster: a button "Drop loot" and what falls out of it.
- On screen, from top to bottom: the two or three choices as buttons, at most three sliders, **one** big button named for what happens, and the result. Picking a choice sets the sliders. A slider earns its place only if its name and unit make sense to someone who never made a game, such as "Drop chance 60%". "Line 5" does not: leave it out.
- The result is the biggest thing there, at least 110 px high: a few plain shapes and one short line, such as "3 common, 1 rare". What matters more looks it: a rare item is larger, brighter and pops in, and a common one just lands. Name only what dropped. When the feel comes from many tries, add one small button, "Drop 100", and show one shape of each kind with its total in that same place. No table, no log, no explanations.
- For something held or timed, such as a jump or pulling in a fish, the one button is held and one shape or bar answers it. Nothing moves before the person presses.
- At most 40 words are visible, labels included, and all of it fits 320 px high without scrolling. If it needs instructions, it is too big: cut again.
- Every choice gets the same luck: one seeded number maker, restarted for each. Tell rarity apart by shape or name too, not only by color.
- It is the body of the decision card: `<style>`, markup and one inline `<script>`. In there `onclick="..."` attributes, storage and the internet do nothing, so use `addEventListener`. Leave the controls without a `name`, or the card counts them as questions.
- The app draws the controls: use plain `<button>`, `<input type="range">` and `<details>`, and style only where things stand. The choices, the sliders and the big button each fill the row. Put the choices in one `<div role="group">` and mark the one that is playing with `aria-pressed="true"`, which the app fills. Give the one big button `class="inf-go"`. Write the fill on the drawing itself, `<path fill="var(--button-main)" stroke="var(--control-edge)">`, because the app shows a path without its own `fill` as empty. Colors for your shapes: `var(--fg-1)`, `var(--fg-3)`, `var(--button-main)` with that stroke for the special one, gold in both themes, `var(--danger)` for a loss.
- The choices show once, in the demo. So the card has two options: "Use this one", the default, and "Something else" with `declines: true`, or the app adds a second button that means the same. Call `inf.stage("demo", {choice, numbers}, apply)` once at the start and on every change, with the choice's name, so the pick and the person's numbers come back together. The demo starts on your pick.
- Try every choice yourself, then build the pick in the real game with those numbers.

**The card**:
- With pictures: two or three options, your pick marked as the default, and under each, one short sentence on what the player gets and what it costs.
- With a demo: nothing but the demo and one line with your pick and why, tied to **their** idea.
- Everything else, "Sketch, not the game" excepted, goes in a closed `<details>` called "How it works": the method's name, games that use it, sources, risks, and what you picked quietly.
- Mixing two options or something else is a fine answer. Never press.

Example, for "a spooky mine that is different every time":
> **Rough caves** (my pick). Every trip digs a new natural mine. It can feel samey after many trips, so I would add a few special rooms by hand.
> **Handmade rooms, new order.** Each room is a planned scare. Players start to know the rooms.

## 5. Build the smallest real one and prove it
Each page ends with a proof. Add it to the game's checks. A drawing proves nothing about fun: let the person play a rough version before anyone makes art for it.

## 6. Write it down once
Write the choice in the game's notebook with `game_notebook`, on the area it belongs to: `says` is how it works in one sentence, with the numbers the person picked, and `why` names what it was picked over. Without that tool, put both sentences in your report.
