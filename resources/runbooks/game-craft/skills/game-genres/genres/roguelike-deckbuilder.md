# Roguelike and deckbuilder

**Promise.** Every run tells a new story, and I get smarter.

**Build first.** One character, one short run and about 20 cards or items, as plain text if needed. (Ours)

## What makers learned
- Track two things for each card: how often it is picked when offered, and how often it is in winning decks. Slay the Spire used both ([Mega Crit](https://gamedeveloper.com/design/how-i-slay-the-spire-i-s-devs-use-data-to-balance-their-roguelike-deck-builder)).
- Numbers do not show how play feels, so read player comments too (same source).
- Throw away whole sets that do not work (same source).
- Ask the data one clear question at a time (same source).

## Traps
- One build that always wins ([Water finds a crack](https://www.designer-notes.com/game-developer-column-17-water-finds-a-crack/)).
- Permanent upgrades that replace learning. (Ours)

## Speed and memory (ours)
Light. Save the random seed so any run can be replayed to find a bug.

## Test (ours)
After a loss, does the tester name what they would do differently and press "again"?
