import type { GameGenre } from "@shared/game/answers";

/**
 * What makers of a kind of game learned, given to the first version's
 * crewmate with its page. A card is here only once it won its own race
 * (scripts/bench/race/README.md), word for word as it was raced.
 */

// i18n-exempt: served to a crewmate model, not shown to a person
const RACING = `# Racing

**Promise.** I am going fast, and I am just in control.

**Build first.** One car, one looping track and no rivals. It must be fun alone. (Ours)

## What makers learned
- Choose realistic physics or arcade control on purpose. Realistic takes much more tuning; arcade gives more control over feel ([approaches compared](https://gamedeveloper.com/design/implementing-racing-games-an-intro-to-different-approaches-and-their-game-design-trade-offs)).
- One track study suggests lanes about 1.6 cars wide, room to slow before a tight corner, and road marks that show speed ([track study](https://gamedeveloper.com/design/a-rational-approach-to-racing-game-track-design)).
- Feeling hard and being hard differ. Make it look daring while staying fair (same source).

## Traps
- Rivals that visibly cheat to keep up. (Ours)
- A camera that hides the next corner. (Ours)

## Speed and memory (ours)
Speed means loading fast. Test the whole track at top speed. Keep the frame rate steady before adding detail.

## Test (ours)
Give a tester ten laps. Do their times improve and do they want lap eleven?`;

// i18n-exempt: served to a crewmate model, not shown to a person
const ROGUELIKE = `# Roguelike and deckbuilder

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
After a loss, does the tester name what they would do differently and press "again"?`;

const CARDS: Partial<Record<GameGenre, string>> = {
  racing: RACING,
  roguelike_survival2d: ROGUELIKE,
};

/** The card for a kind of game with the line that says how to use it; empty for a kind with none. */
export function genreCard(genre: GameGenre | undefined): string {
  const card = genre && CARDS[genre];
  // i18n-exempt: served to a crewmate model, not shown to a person
  return card
    ? `\n\nWhat makers of this kind of game learned. Use it for better questions and a better game:\n${card}`
    : "";
}
