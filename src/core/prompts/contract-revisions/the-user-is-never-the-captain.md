The settings and words cleanup, on the person's rule that no old name reaches anything they read, text written by a model included.
A small model wrote "the captain asked for it" on a merge card, though the card contract says to write "you".

- Served sentences that still said captain-origin, captain-attached, captain-approved, captain-owned, captain-only, captain-requested, captain-named, captain-set or captain-stated say user- instead; field names and saved values keep their names.
  - Mark: kept, one word altered in each; no rule moved or dropped.
- New refusal (`src/core/pi/personWords.ts`), served by `emit_card` from either seat and by `prepare_change`: a card or story that says "the captain", "the first mate" or "the crewmate" beside a word only the app's own people do, such as asked or approved, is sent back with the word to write.
  - A game's own captain passes, and the refusal says to use a character's own name.
  - Nothing is added to the fixed context: the rule itself stays in the card contract.
