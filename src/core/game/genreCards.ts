import type { GameGenre } from "@shared/game/answers";

/**
 * What makers of a kind of game learned, given to the first version's
 * crewmate with its page. A card is here only once it won its own race
 * (scripts/bench/race/README.md). What it teaches comes from people who made
 * games of that kind, or is marked as ours.
 */

// i18n-exempt: served to a crewmate model, not shown to a person
const RACING = `# Racing

**Promise.** I am going fast, and I am just in control.

**Build first.** One car, one looping track and no rivals. It must be fun alone. (Ours)

## What makers learned
- Choose realistic physics or arcade control on purpose. The makers of Burnout start from solid physics and add layers on top: the camera and help with the handling ([Criterion](https://www.gdcvault.com/play/1025383/Vehicle-Feel-Masterclass-Balancing-Arcade)).
- Make corners and straights both fun. With too many bends, players lose sight of where they are going ([Mario Kart World](https://www.nintendo.com/en-gb/News/2025/May/Ask-the-Developer-Vol-18-Mario-Kart-World-Chapter-2-2832717.html)).
- Narrow the road at a few places on purpose, so drivers have to fight to get through ([Burnout Revenge](https://www.gamespot.com/articles/burnout-revenge-designer-diary-2/1100-6132331/)).
- Leave room to slow before a tight corner, and put marks on the road that show speed. (Ours)
- Make it look daring while staying fair. (Ours)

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

// i18n-exempt: served to a crewmate model, not shown to a person
const STORY = `# Story and visual novel

**Promise.** I care what happens, and my words mattered.

**Build first.** One scene with three choices, in plain text. (Ours)

## What makers learned
- Let the player accept, reject or dodge the topic ([Jon Ingold of inkle, the studio of 80 Days](https://www.youtube.com/watch?v=_vRfNtvFVRo)).
- The shape of the choices shows who a character is (same source).
- Let actions reveal the story ([Thomas Grip of Frictional Games, the studio of SOMA](https://gamedeveloper.com/design/4-layers-a-narrative-design-approach)).
- If players cannot recall the story, it is not working ([Portal](https://cdn.fastly.steamstatic.com/apps/valve/2008/GDC2008_PortalPostMortem.pdf)).

## Traps
- Characters telling each other what they already know. (Ours)
- Branches that multiply beyond what can be written. Let paths meet again. (Ours)

## Speed and memory (ours)
Light. Voice and large pictures fill memory, so load one scene ahead and free the last.

## Test (ours)
Ask a tester to retell the scene and what each person wanted. A script can check that no branch is a dead end.`;

const CARDS: Partial<Record<GameGenre, string>> = {
  racing: RACING,
  roguelike_survival2d: ROGUELIKE,
  story: STORY,
};

/** The card for a kind of game with the line that says how to use it; empty for a kind with none. */
export function genreCard(genre: GameGenre | undefined): string {
  const card = genre && CARDS[genre];
  // i18n-exempt: served to a crewmate model, not shown to a person
  return card
    ? `\n\nWhat makers of this kind of game learned. Use it for better questions and a better game:\n${card}`
    : "";
}
