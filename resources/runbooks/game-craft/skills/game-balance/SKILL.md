---
name: game-balance
description: "Check and fix fairness in any game with choices: characters, weapons, decks, map sides, who goes first, difficulty. Use when something seems too strong or useless, everyone picks the same thing, before ranked play, when reading win rates, or when planning a balance change."
---

# Make every choice worth making

Balanced does not mean equal. It means many choices are worth picking, and the better player usually wins. Lines marked **Ours** are HeyGM's judgment.

## 1. Say what fair means here

Write one line in the game's plan before changing any number.

| Game | Fair means (**Ours**) |
|---|---|
| Against people | No choice wins before play starts. Losing teaches you something |
| With friends | Everyone matters. Nobody waits or carries the rest |
| Alone | Many ways to win. Hard, but the player sees why they lost |
| Party | The last player can still laugh and still win |

## 2. Look at the rules before the numbers

These cost nothing, so do them first. The ideas are from designer David Sirlin ([options](https://www.sirlin.net/articles/balancing-multiplayer-games-part-2-viable-options), [fairness](https://sirlin.net/articles/balancing-multiplayer-games-part-3-fairness)).

1. **Is one choice better than another in every way?** Then the weaker one is not a choice. Give it a job of its own.
2. **Does each strong thing have an answer?** Then an answer to the answer? A small circle such as attack, block, throw keeps people guessing.
3. **Is the match over long before it ends?** End it sooner, or give a real way back.
4. **Is there a safety net** for strong things you have not found yet?
5. **Are there too many choices to check?** Ten picks make 45 pairs. Twenty make 190. Start small.

First empty the "breaks the game" group, then the "nobody uses it" group. Then bring the rest closer together. Prefer lifting weak picks over cutting loved ones, but cut a game-breaking one quickly (**Ours**).

## 3. Collect results

Save one row per player per match. The checker needs `match`, `won` and `pick`; the rest help you find the reason.

```csv
match,side,pick,won,start,skill,map,build
101,A,axe,1,first,new,cave,0.4.2
101,B,bow,0,second,new,cave,0.4.2
```

- Write a new build number after every change, and never mix builds in one answer.
- Use a made-up player number, not names or addresses. If the game sends results over the internet, tell players and let them say no.
- Too few players? Let bots play each other, thousands of times. Google moved two card decks from 59 against 41 to nearly 50 against 50 this way ([Google](https://research.google/blog/leveraging-machine-learning-for-game-development/)). Bots find broken rules. They do not find what is fun, and they may miss tricks people find.
- To learn how much one move matters, let a bot play *without* it and see how often it still wins. This is called restricted play ([Jaffe](https://digital.lib.washington.edu/bitstreams/9817c1be-4389-4a4d-8f6f-8a5077d78330/download)).

A simple bot needs no AI model and no tokens. Ask before a job that runs for hours.

## 4. Read the results without fooling yourself

Seven wins in ten looks huge. It can easily be luck. The checker says when there is proof and when there is not:

```sh
node scripts/match-results.mjs results.csv
node scripts/match-results.mjs --what start results.csv
node scripts/match-results.mjs --by skill --against results.csv
```

It needs Node 20 or newer. It works out the fair share for two sides or many, leaves out matches where a pick meets itself, and asks for stronger proof when there are many picks. `--band 5` means "within 5 points of fair is fine". That number is **Ours**: agree on it with the person.

It answers **TOO STRONG**, **TOO WEAK**, **fair enough** or **cannot tell yet**. "Cannot tell yet" is an answer. Never turn it into "fine", and never rank picks by win rate alone. It counts matches as if each stood alone, so results from a few people playing all night prove less than they seem to.

Before you blame a pick, look for another reason:
- **Who uses it?** Experts win with anything. Compare inside one skill group.
- **New and old players differ.** Riot judges average, skilled, elite and professional play apart. One group is enough to call a champion too strong; it must be weak in all of them to be too weak ([Riot, 2019](https://www.leagueoflegends.com/en-us/news/dev/dev-champion-balance-framework/)).
- **How often is it used?** In Slay the Spire a card almost nobody picked was "basically not a card", whatever its win rate. The makers read pick rate and win rate together, and valued one well-argued post over many saying "nerf this" ([Slay the Spire](https://www.gamedeveloper.com/design/how-i-slay-the-spire-i-s-devs-use-data-to-balance-their-roguelike-deck-builder)).
- **Does it only feel unfair?** That still matters. Show the player what beat them and what answers it, before changing its power.

## 5. Change it

1. Say the cause in one sentence, with its proof.
2. Offer two or three fixes, your pick first. Show old and new numbers side by side, or a sketch.
3. Change one thing. Keep all such numbers in one data file, so a change needs no new code and can be undone.
4. Collect results again on the new build. Players need time to adapt, so wait before judging again.
5. Write why in one plain line for the patch notes: "Axe swings a little slower, because it won 60 of 100 matches at every skill level."

Never change balance during a ranked match. Players on different numbers must not meet: game-multiplayer says how to compare versions.

## Report

Give the build, how many matches, people or bots, what the checker said and what nobody knows yet.
