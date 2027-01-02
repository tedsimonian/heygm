# Correction-review Keep wakes cite the offer card as `from`

Grounded in an earlier task's reproduction of issue #612: the three `correction-review` wake texts served around Keep on a correction offer (flagged, selected and retry) told the GM to save with the offer's stable identifier, wording, scope and expected revision without mentioning `from`, so a save following them landed unheard.

Each of those three wake texts in `src/core/orchestrator/noticeWakes.ts` now tells the GM to set `from` to the offer's `cardId` so the saved revision is heard from the person.

- Home: `correction-review` wake (`src/core/orchestrator/noticeWakes.ts`).
- Fixed context cost: 0 tokens (conditional wake text only).
