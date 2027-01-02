# Short cards and Advanced information

A card and a job's page say only what a person needs to choose or to follow the work, in words a five-year-old follows.
Everything else stands in one side panel, Advanced information, which is closed until someone opens it.
Nothing is lost: each fact a card or page leaves out has one place in the panel.

## What a card shows

`cutBody` (`src/renderer/src/cards/bodyFold.ts`) reads a card's body and keeps its picture, its questions and its first words, up to 30 words, and says whether it held anything back.
The card's body is told which part to draw (`part` on `HtmlCardBody`), so the card and the panel draw one document and no word is ever changed or dropped.
Whatever a yes lets through stays on the card too: the exact call, the steps after a merge, and a demo to play.
A line that ends in a colon keeps the part it points at, so "The tool refused:" never stands without its reason.
Text the person takes out of the app (`data-gm-copy`) stays, with its Copy button and the words that say what it is.
A card that hands over a web page to sign in or pay on stays whole, and so does a short one.
A long body with something to try, or with several questions, has tabs instead ([Card body authoring contract](card-authoring.md), "Tabs in a long card").
The model, the reasoning, the checks, the cost, the branch and the files never stand on the card.

The AI is asked for short words where it writes them (`CARD_AUTHORING_PARTS`, `src/core/prompts/cardContract.ts`): a title of at most 8 everyday words and open sentences of at most 12.
No check refuses a longer one, because a refused card is written again and costs more than its long title.

## The panel

`AdvancedPanel` (`src/renderer/src/cards/AdvancedPanel.tsx`) stands beside the card or the job's page, and `AdvancedButton` opens and closes it from the card's footer or the page's last row.
Whether it is open is one choice for every card and another for every job,
so someone who studies a job keeps short cards;
the window's own storage keeps both (`src/renderer/src/app/advancedOpen.ts`),
and the tab last read stays chosen for the next card.
Its tabs show only where they hold something:

- The long version: the part of the body the card held back.
  Its pictures and words take notes as the card's own do, and a press on such a note opens the panel there (`revealNote`, `src/renderer/src/cards/annotationBridge.ts`).
- What it did: the job's latest lines, each with its time.
- What you asked: the job's goal, the person's own words, its game, its tags and its pull requests (`RecordAsked`).
- What can go wrong: every risk rating with its reason.
- AI and cost, with the checks and settings: `RecordDetails`.
- Copy: the branch drawing (below), with the copy's name.
- Files: every file and picture its cards hold.

Find reaches what the panel holds: "Switch the AI" and "Edit tags" open it on the right tab first (`src/renderer/src/app/shellCommands.ts`).
Find in a card (Ctrl+F) reads the card's own words, not the rest the panel holds.
In a narrow window the panel takes the place of Tasks, and showing Tasks again closes it.

While the panel is open on a job, the page also shows the tabs to its Timeline, Cards, Files, Activity and helper ([The task card's tabs](task-card-tabs.md)).

## The branch drawing

The Copy tab draws the job's copy the way Git holds it, so a person sees what the copy came from (`BranchDrawing`, `src/renderer/src/cards/BranchDrawing.tsx`).
`readTaskBranches` (`src/core/tasks/taskBranches.ts`) reads the game's line,
the job's copy,
a branch of its own that its work goes into,
and up to three open copies in all beside it,
from the project's folder,
with no AI.
Each line has its own color, one column and its name at its newest point, and the game's points are square where a copy's are round, so no line leans on its color alone.
The save a copy started from says so in words, such as "Art guy's copy starts here", and the copy's line leaves from that point.
A copy made from another copy leaves from that one's line.
A copy that was added to the game runs back into the save that took it in.
A copy with no save yet ends in an open point.
Only the newest saves of each line, its first one and every point where lines meet are drawn;
a dashed piece counts the saves between them that are left out.
The tab reads while it is open and again when the job's record gains a line.
Where the GM's computer does not hold the copy, as when another computer does the work, the tab says so instead of guessing.

## A risky change

`riskReading` (`src/renderer/src/cards/RiskBand.tsx`) reads the change's seven ratings ([Card body authoring contract](card-authoring.md), "The risk chart").
One high rating makes the warning red with stripes; a medium rating makes it yellow where the change is hard to undo or touches saved data.
A small change that nobody rated gets no warning.
The warning stands at the top of the card's body and scrolls with it, so it never leaves the words a strip too thin to read.
The warning has a sign, a word, a meter and at most two reasons, so it never leans on its color alone, and it says that a second look can help while the card has a `Review first` button.
`Add it to the game` on such a card asks once more before it acts, with the safe choice beside it.

## The quest list

A job's Info page is a list of steps beside its newest picture (`JobQuest`, `src/renderer/src/cards/JobQuest.tsx`).
Where a card shows a pair, before and after, the page shows the after.
`questOf` (`src/shared/jobQuest.ts`) makes the steps from the plan the helper reports, or from three plain ones, start, work and look, when it reports none.
Pressing a step shows what happened in it, at most six lines from the job's own record, with the app's bookkeeping left out.
A step with nothing to tell says that it is being worked on only while it is (`emptyStepOf`), and that nobody works on it when the job began and stopped.
Above the steps stands the helper's newest word, or the result of its checks where that came later.
Its button opens the helper's page, to tell the helper something.
A job with a web page open has a row that says who uses it, such as a helper waiting for the person there, and opens it.
A job whose parts do the work shows its parts instead.

## When something is in the way

A card the app writes itself,
such as a stopped helper or a reached cost limit,
is told by a speaker:
the job's own helper beside a speech bubble,
or the GM when the card is about no job (`HelperTeller`,
`src/renderer/src/cards/HelperTeller.tsx`).
A choice and finished work show their picture instead.

## Tests

`src/renderer/src/cards/bodyFold.test.ts` holds what a card keeps, `RiskBand.test.ts` the warning, and `src/shared/jobQuest.test.ts` the steps.
`src/core/tasks/taskBranches.integration.test.ts` reads the branches from real Git, and `branchLayout.test.ts` holds how they are drawn.
`tests/e2e/short-cards.spec.ts` and `tests/e2e/branch-drawing.spec.ts` press them in the real window.
