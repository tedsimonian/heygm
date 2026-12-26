# Fighting and competitive

**Promise.** I lost, I know why, and I want another go.

**Build first.** Two identical characters with three moves, on one computer. (Ours)

## What makers learned
- Plan online play first. Rollback guesses the other player's input and corrects itself ([rollback explained](https://words.infil.net/w02-netcode-p4.html)). Added late, it took one studio about 8 person-years ([cost](https://words.infil.net/w02-netcode-p5.html)).
- Make each choice feel strong, with an answer to it ([Blizzard on multiplayer](https://www.gamedeveloper.com/game-platforms/gdc-the-blizzard-approach-to-multiplayer-design)).
- If players think it is unfair, that matters even when the numbers are fine (same source).
- Short matches make losing easier to accept (same source).
- Offer fewer maps and queues so people find a match (same source).

## Traps
- Depending on a crowd at launch. Add bots or local play. (Ours)
- Too many characters before two are fair. (Ours)

## Speed and memory (ours)
Game rules must give the same result on every machine. They must also run several times in one frame.

## Test (ours)
After a loss, ask what happened. "I got caught by the low kick" is good. "I don't know" is not.
