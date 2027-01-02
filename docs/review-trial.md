# The silent trial of a stricter review rule

Today a second AI reads a change when its helper rated any risk high (`docs/delivery-rigor.md`, "A high-risk change is reviewed first").
The helper that did the work gives that rating.
A stricter rule goes by plain facts instead, and this trial finds out whether it can take over.
It only takes notes: today's rule still starts every review, no model is asked, and nothing of the trial reaches a card, a helper or the GM.

`ReviewTrial` (`src/core/factory/reviewTrial.ts`) owns it.
`HelperCards` hands it each merge card at the moment today's rule answers, and waits for nothing.
It runs only in a copy of HeyGM started from its source, never in an installed one, because its notes serve whoever works on HeyGM.

## The rule

`strictReasons` (`src/core/factory/reviewRule.ts`) names every reason for a review, and a change with none may skip it.

1. **Always**: the change touches saved games, sign-ins or keys, payments, a release, an outside website, a package or the game's own checks, or it deletes a file.
2. **Also**: the entries of a list changed places, the change has 300 lines or 8 files, the game check failed, could not tell or did not play, or the helper rated Undo, Sensitivity or Behavior high.
   A rating can add a review and never cancel one.
3. **Unsure means review**: a change or an old save nobody could read is a reason too.

The facts come from the changed lines, not only from file names, since a small game is often one file.
Comments and pages of prose are not read for words, and a canvas's own `save()` is no saved game.
A game's first version keeps its reasons in the note and asks for no review, as today.

## The old save test

`oldSaveCheck` (`src/core/factory/oldSave.ts`) runs when the old version's files name a place games save in.
It copies both versions to a throwaway folder, opens the old one in the playtester's hidden page until it has saved, and opens that save in the new one (`Playtests.visitSaves`).

- **Lost**: a saved name is gone, a value fell back to nothing, or a new game of the new version no longer knows the name.
- **Kept**: every name came through and the new version saved again.
- **Unsure**: anything else, such as a game with no page to open, a database, or a version that saved nothing.

The page has no sound and no window, and reaches only the game's own files.
A play plan's keys are pressed only in a game the person always allows; any other game is only watched, for 5 seconds a visit.
It starts only while no other test runs, and stops when one begins.

## The notes

Each version of a merge card is one line in `logs/review-trial.jsonl` in the data folder: both answers, the reasons, the first file behind each, the size, the check's answer and the old save's.
A note holds file names and the names inside a save, never their content, and stays on this computer.

`node scripts/review-trial.ts <data folder>` reads the notes beside the reviews the task records hold.
It counts both rules, and lists each review that found something by whether the trial rule had flagged that version, missed it, or never saw it because it had no merge card.

Switching over is the maintainer's decision, once the rule has flagged every change in which a review found a real fault.

## What it does not see

- A number that makes the game worse while the check passes, such as a jump made too weak.
- A fault in a small change that touches none of the above.
- How a saved value is used: a save that comes through whole can still mean something else.
