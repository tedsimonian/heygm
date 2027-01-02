# A game's notebook

Each game keeps what was decided about it in its own folder, so no helper forgets it and none works from an old version.
It holds decisions and their reasons, such as "the sword does 14 damage, because fights felt slow", and never what the code or a data file already says.

## Where it is kept

The notebook is `.heygm/notebook/` in the project's own folder, one JSON file for each area, and an area is a part of this very game in its own words: `combat`, `saving`.
`gameNotebookPageSchema` (`src/shared/game/notebook.ts`) is the one definition of a page:

```json
{
  "version": 1,
  "revision": 3,
  "files": ["data/weapons.json", "src/combat/"],
  "facts": [
    {
      "id": "sword-damage",
      "says": "The sword does 14 damage.",
      "why": "Fights felt slow.",
      "from": "person",
      "task": "MOTH-4",
      "at": "2026-12-27T08:00:00.000Z"
    }
  ]
}
```

`files` names the game's files the area covers; one ending in `/` is a whole folder.
`from` says who decided: the person, or a helper while building.
A `README.md` beside the pages says the folder belongs to HeyGM.

In a project the app made, each change is a commit of that folder alone, so the notebook has a history and goes wherever the project is pushed.
In a folder the person brought, the files are only written, since that history is theirs.

## Reading and writing

`GameNotebook` (`src/core/game/gameNotebook.ts`) is the one writer.
A helper reaches it through the `game_notebook` tool, which it holds only when its project is a game: one with a path, a `game/vision.md` or a notebook.
Its brief names the areas there are.
The tool reads the project's own folder and never the helper's working copy, so everyone gets the newest page.

A write names the revision it was made from.
When the page moved on, nothing is written and the answer is the newest page.
What the person decided is changed or removed only by a write that says the person decided it.
The app cannot check that claim; the page keeps which task made it.
A page that cannot be read is never written over.

The GM holds no such tool, which keeps its fixed text short: it reads the files in the project's folder and has a helper write.

## What changed and where

A builder's brief also says what changed in the game last and where:
the newest three commits of the default branch with their files and the functions each touched,
and the other jobs at work in the same game with the files they have changed so far (`src/core/game/newestChanges.ts`).
A function is named only when it holds the changed line; anywhere else the line number says the place.
The app reads it from git when the brief is written, so it costs no model call, is never out of date and is kept nowhere.
It is cut to a few lines, since a longer list would cost more than the search it saves.
A small job with nothing added, a review and a job that only answers do not get it.
A game git cannot read, or one on another computer, gets no such lines.

## Until the work is in the game

A helper builds in a copy of its own, and the person may still say no to that work.
So what it writes, its own words and the person's told to it, waits with the job in the home's record (`game_notebook_waiting`, written only by `GameNotebookWaiting`), and the page stays as it is.
Its answer says the words are kept with its work.

- The job itself reads its words as its own, and another helper that opens the page reads them as written by a job whose work is not in the game yet and may never be.
- The page gets them when the job closes with its work in the game, however it got there (`homeGameNotebook`), and those working on that area hear of it then.
- A job that is discarded, or closed with its work left out, changes no page.
  Its words stay with it, so they still arrive if the job is opened again and its work joins the game later.
- What the person changed or removed on their page after the job saw it stays the person's.
- Of two jobs' words for one fact, the ones that came into the game last stand.
- A job that works in the project's own folder writes the page at once, since its work is there already.

## The person's page

**Show the decisions** in a game's step bar shows the whole notebook in place of the question (`Decisions.tsx`), one group for each area, and **Hide the decisions** goes back.
Each decision says who made it and why.
**Change** opens it in place: the person rewords it, gives another reason or removes it, and it becomes the person's own, which no helper changes.
The change goes through `GameNotebook.decide` (`gm:game:decide`), with the same one writer, commit and notices as a helper's.
It names the revision the person saw: when the page moved on, nothing is written, the newest words show above the person's own, and saving again is their answer.

## Who hears of a change

`tellThoseWorkingOn` tells a started task when one of these recorded facts holds, and no other task:

- its helper read the page that changed, or a page that covers the changed file (`game_notebook_reads`);
- its working copy changed a file the page covers.

The one who wrote the change is not told.
When a job's work comes into the game, the same notice says which files and functions it changed and that the helper's copy does not have them yet (`GameNotebook.cameIn`).
A running helper whose copy changed one of those files hears of it even where no page changed; one that waits for the person does not, since each notice costs an answer.
Git tells the place, so a merge on a pull request, whose versions this computer may not hold, brings the page's words alone.
The notice is one line for each changed fact, with what it said before, and rides the durable inbox like any other wake.
A helper in a turn reads it in that turn.
One that is not in a turn gets no turn for it: the notice waits on its lane for its next turn, whatever starts that (`isStandingNotice`).
One exception keeps the game true to what was decided:
while the task's merge card is open or its merge is approved,
its work could go in before its next turn,
so the notice starts one at once,
and a notice that waited goes with it (`StudioFacts.hearsGameNow`).

## What it points at

Values stay where the game reads them, so the notebook names a data file and never copies it.
The story keeps its own pages and approvals (`docs/story.md`), the game map its checks (`docs/game-map.md`) and `game/vision.md` the person's first answers (`docs/game-path.md`).

## Not covered

- The person's page shows what is in the game, and never what a job still keeps with its work.
- When one job replaces another, the first one's words do not pass to the second, which writes its own.
- A helper on another computer holds no such tool yet.
- A page changed by hand or by another program is read at once, but nobody is told.
- The person's page rewords and removes decisions; a new one comes from asking the GM.
- The person's page shows what was there when it was opened, until it is opened again or a change is made.
