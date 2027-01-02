Two screens where the person changes the game by hand: Editors (`docs/game-editors.md`; `src/renderer/src/editors/`) and Story (`docs/story.md`; `src/renderer/src/story/`).
Both open from the top bar under its 48px, use `--font-title` for their headings, and frame what can be opened with a 2px line; each reads the app's tokens alone, so it follows the theme.
The parts inside an editor are `GameParts.prompt.md`'s.

## Editors

**The list.**
A 224px column at the left: "All editors", then each editor by name, under its game's name when there is more than one game, then "How it connects".
An item is at least 40 high; the open one has `--bg-2` and a 3px `--accent` line at its start, and unsaved work reads "3 changes not saved" in `--warn` with a 12px lamp.
In a screen under 900 wide the list is one row on top that scrolls sideways.

**All editors.**
Cards at least 230 wide on `--bg-1` at `--radius-m`: a 130px drawing of that editor's own data over its name and at most two lines about it.
One that cannot open says "Will not open" with a `--danger` lamp; "Ask your GM for an editor" ends the head.

**An editor's screen** (`EditorsScreen.tsx`).
At most 1,200 wide, its head sticks to the top on `--bg-0` over a 2px line, so Save is always in reach.
The head has the editor's name over one line with a lamp, `--ok` "Same as your game" or `--warn` "3 changes not in your game yet", then ghost "Ask your GM", Undo, Redo and Discard, and the one primary button, "Save 3 changes".
"Back to {name}" stands over the name after following a link.
What was just done is said in a `--fg-1` pill at the foot, where it covers no button.
A part of the editor that no longer fits the game says so in a framed box with "What went wrong" folded and "Ask your GM to fix it"; the rest still works.
When a helper changed the same place, a `QuestionSheet` shows both values side by side at `--text-xl`.

**The running game** (`RunningGame.tsx`).
The person's own game on the stage, drawn smaller to fit, with the numbers on the screen in it.
After a change the yellow "Play with your changes" stands in its upper corner and nothing restarts by itself.
A game that does not start leaves the picture there with one line of words.

**Try it** (`TryIt.tsx`).
Under the fields of the thing it tries, or a `--bg-1` box at `--radius-l` where it stands alone: a pick when there is something to choose, one large secondary button that does one thing once, and what happened in `--text-lg` words with room kept for them, so nothing jumps.
Two 20px bars compare many tries: "Before" in `--control-edge` and "With your change" in `--accent`, each with its number and unit; with no change there is one bar, "Your game now".
From 700 wide the bars stand beside the button, and a result goes away when a number changes.

**How it connects** (`ConnectsScreen.tsx`).
Columns of names, what uses at the left of what is used, each a 38px button with its picture or a 10px square; soft 2px `--control-line` curves join them and run through gaps, never behind a name.
A press puts an `--accent` ring on that name, draws its lines in `--accent` at 4px, keeps its neighbours clear and dims the rest; the line above says how many things a change touches.
The first three things to look at stand over the picture, each with a `--warn` lamp and an Open button.
A list shows eight names and a dashed "{count} more", and the whole picture is one Tab stop: the arrows move, Enter presses.

## Story

**The bar** (`StoryScreen.tsx`).
At most 1,080 wide: "Story", the game when there are several, grouped pills for Plan, Write, Read and In your game, and a ghost "Change parts".
Write and Read show only for a game with chapters or quests, and no bar shows before the first choice.
Escape and the ghost back button go back one place, and focus returns to what was opened.

**Colors** (`Kind.tsx`).
Each kind of thing has one color and one 14px pixel mark on every view, through `data-story-kind`: what happens `--hot` with a bolt, people and lines `--person` with a person, places `--ok` and `--hot` mixed with a house, lore `--slot-premium` with a page, items `--warn` and `--slot-premium` mixed with a gem.
The color goes on the mark, on edges at 60% and on fills at 14%, never on a big area at full strength; words stay `--fg-1`.
Secondary buttons that make or pick a piece wear its kind; the one yellow button, mint for chosen and the lamps keep their meaning, and an action that belongs to no kind stays plain.

**The first choice** (`Start.tsx`).
Large cards on `--bg-1` with a line drawing in the way's color, a title in `--font-title` and one sentence; then a switch for each part, with an example game beside it.
Nothing is ever switched on for good: a part put away says how many pages it keeps.

**One question at a time** (`Ask.tsx`).
The question stands large on the left with examples to press and "Skip this", and the sheet on the right fills as the person answers.

**The line** (`StoryLine.tsx`).
Chapters stand in order from "Chapter 1" to "The end", each a knob on one line; the line is `--ok` as far as the story holds together and `--bg-3` after that.
It grows over `--dur-page` when a new stretch holds, and stands still with reduced motion.
The words between two chapters say what the first leads to.

**Cards and shelves** (`Pieces.tsx`).
A piece is a card with its name, one line of its words, who and where it is about, and its stage.
A person, place or item shows a picture only when the game has one; until then a tile with its first letter, never a drawn character.
A card opens its short form at the side of the plan.

**In your game** (`InGame.tsx`).
A piece in the game shows the game's own picture and the place in the helper's words; a piece that is not there yet shows its one next step.

**A page.**
Reading comes first: words at `--text-md`, at most 64 characters wide, then Approve (primary) and "Edit the words", which stick to the lower edge of a long form, and ghost "Help me write" and "More", which open a panel below.
A lamp and its words say how a page stands: `--ok` "Approved", `--warn` "Waits for you", and none on a private note.
What must stay true and what the page is connected to stand beside it, and under it when the window is under 860 wide.

**Story words** (`StoryNames.tsx`).
Names are marked by their line alone: `--accent` dots have a page, two `--warn` lines may be a typo, `--hot` dashes have no page yet, never a wavy line, which is the computer's own.
Pointing at one, or Enter on it, opens a small card about it.

**What AI wrote.**
A suggestion has an `--accent` border, names who wrote it, shows the words of now and the new ones apart, and waits for "Use it" or "No thanks"; only the person approves.
