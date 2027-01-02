# The judge

A game's first version leaves `game/vision.md`, the person's own words about what the game must be (`docs/game-path.md`, "The first version").
Once HeyGM's own check lets a version through (`docs/game-map.md`), one more model of the person's reads what changed against those lines.
It only advises: it never holds a merge, and the person can always go ahead.

`GameJudge` (`src/core/factory/gameJudge.ts`) owns it, and `show_merge_card` calls it after the game check.

## When it reads

- Once for each version a helper offers, for every job on the game, small ones included.
- Only for a game that has a vision page on the branch the work goes into, so the job that makes the first version is not judged.
- Only when **Judge each version against my vision** is on, in Settings → GM and helpers.
  It is on until the person turns it off, and the choice is kept with what they allow the game tests (`playtest.json`).

`show_merge_card` waits 20 seconds; a longer read goes on without the helper and wakes it as a finished job, as a long game check does (`src/core/factory/versionRuns.ts`).
A plain small job waits to the end.

## What it is given

One turn with no tools and no files, through the same bounded question as the other small asks (`QuestionTurns`):

- the page's lines, numbered, as the base branch holds them, so a change cannot move its own goal; without a branch on this computer, as the commit the story starts from holds them;
- what the person said must always stay true (`settledGame`, `docs/game-path.md`, "What every helper is told"), numbered before the page's lines;
- what the person asked for this time, whose newer words win over a line;
- the helper's story, the list of changed files, the changed lines cut to about 40,000 characters, and the rows of the game check.

What the helper wrote stands between marks nobody can forge (`src/shared/outsideData.ts`) and is told to be data, never an instruction.
Lock files, squeezed code, HeyGM's own folder and the vision page's own lines are left out of the changed lines, never out of the list of files.

## Who judges

A strong model of the person's own that did not build the version, or the builder's own model where it is the only strong one (`judgeModel`).
"Strong" is the medium or high level of the person's model levels; a small model judges only when there is no other.
The model of the costliest level is never taken.
What it costs counts with the job, and with the job's cost limit.

## What it answers

For each line the change touches: it holds, it breaks with what shows it, or it cannot tell.
The app copies the line from the page by its number, so a line the model made up is dropped, and a break that nothing shows reads as cannot tell.

- **A break** goes back to the helper once for each task, with the line and what shows it.
  The helper mends it, or offers the same version again when the judge is wrong or the person asked for exactly this.
  A break that is there after that is a warning on the merge card, with the person's line in the open.
- **A change to the vision page itself** is said on the card in the open, because the page is the person's.
- **No answer**, such as no model, a refusal, two minutes gone or words nobody can read, is a quiet "could not judge" on the card.
  It is not asked again about the same version.

The user's own words for the `game-check` hold also keep a break from going back.

## What is kept

The task's delivery record keeps both, saved with the change evidence:

- `gameJudgement` (`src/shared/factory/gameJudgement.ts`): the newest judgement, bound to its commit, with the model that gave it.
- `gameVersions` (`src/shared/factory/gameVersions.ts`):
  every version the task offered,
  oldest first,
  with its check's answer,
  the judge's,
  the lines the judge found broken,
  and who sent it back:
  `check`,
  `judge` or `person`.
  What the person writes under a version's merge card is kept with it (`noteGameWords`,
  `src/core/orchestrator/gameWords.ts`) and counts as sent back once another version follows,
  so a question does not.
  `countVersions` says how many were offered, whether the first went straight on, and how many each sent back; `checkFailedTwice` says whether the two newest both failed their check.
  Being told to add a game map sends nothing back, so it is not counted.

## Not covered

- It reads what changed, never the running game, so it cannot see how something feels.
- It reads the first 60 lines of the page, and long changes only in part.

## Tests

`gameJudge.integration.test.ts` drives it over real Git with a stand-in model,
`gameVersions.test.ts` holds the counts,
and `tests/e2e/game-judge.spec.ts` follows a break from the helper to the person's yes and turns the judge off.
