# Luck

## Before or after the choice
- **Before**: the cards in hand, the map, the shop. The player sees it and plans. It suits thinking games.
- **After**: "80% to hit". It gives excitement, and it can feel unfair.

Designers disagree on whether luck after the choice belongs in a strategy game ([both sides](https://arxiv.org/pdf/2107.08437), [when each kind fits](https://gdcvault.com/play/1024920)). Start with luck before the choice, and add the other kind where a surprise is the fun (**Ours**).

## True dice feel broken
Testers of Civilization Revolution expected to win every 3 to 1 fight, and Sid Meier changed the math in their favor. World of Warcraft raised a quest item's chance after each kill without it until it was certain, then reset it ([both](https://www.shacknews.com/article/62807/sid-meier-and-rob-pardo), [Blizzard](https://www.shacknews.com/article/57886/blizzard-details-secret-world-of)).

| | Player gets | Sketch | Use for |
|---|---|---|---|
| **Plain dice** | Real streaks, good and bad | `luck-dice` | Things that happen very often, or do not matter much |
| **Bag**: shuffle a fixed set, deal it out, shuffle again | An even share. Careful players can count it | `luck-bag` | Falling pieces, enemy types, music, room kinds |
| **Rising chance** after each miss | Surprise, without long waits | `luck-rising` | Critical hits, quest items, rare drops |
| **Promise**: sure by try N | A known worst case | | The rarest rewards. Show the number |

For one in five, a rising chance starts at 5.57% and adds 5.57% after each miss. It still averages 20% (**Ours**).

Show the real odds when the player decides on them. If real money buys the chance, tell the person that stores and countries have rules for it and that they need to check them. Apple, for one, asks for the odds ([3.1.1](https://developer.apple.com/app-store/review/guidelines/)).

## Seeds
1. **One stream for each job** (map, drops, fights), each started from the run's seed mixed with the job's name. With one shared stream, one new drop changes every map.
2. **Hash the run's seed and the name together, and seed a generator whose first results do not follow its seed.** Do not use seed, seed + 1, seed + 2, or seed + hash of the name. Slay the Spire 2 gave each stream its own seed, and one result still gave away another until its makers changed the system in June 2026 ([PC Gamer](https://www.pcgamer.com/au/games/roguelike/slay-the-spire-2-patch-fixes-rng-bug-after-a-fans-8-hour-descent-into-madness-proves-it-exists-alongside-heaps-of-other-updates-and-a-new-act-3-boss/)). With C#'s own `System.Random`, seeds a fixed step apart always give first rolls a fixed step apart (**Ours**, worked out from its method).
3. **Seeds must survive an update?** Write the small generator yourself. Godot says its method may change and should not be relied on ([Godot](https://docs.godotengine.org/en/stable/classes/class_randomnumbergenerator.html)).
4. Sparkles and other looks use their own stream, never the rules' one. Online play depends on it.
5. Save each stream's state, or reloading rolls the dice again. That can also be a choice: some games allow it.

## Proof
Simulate 10,000 players with the game's own function. Give the average, the longest wait of the unluckiest one in a hundred, and the share who got nothing. The same seed gives the same run twice. Add one roll to drops: the map stays the same.
