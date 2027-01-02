# Editors

An editor is a screen for one system of a person's game, such as its powers, its passive tree, its drops or a level.
The person clicks, drags and types on it, and the game's own files change when they press **Save**.
HeyGM ships no editor: each is made for one person's game, from the parts below.
A helper makes an editor by putting ready parts together in one file; it writes no code for the screen, only a small test where one helps.
The person opens editors from the top bar or by the command `editors.open`.
The page starts on **All editors**: a card for each, with a small drawing of its own data (`EditorPicture.tsx`), its changes that wait, or that it will not open.

## Two ways to use the parts

| | An editor | A panel made of code |
| --- | --- | --- |
| What it is | `.heygm/editors/<id>.json` in the game | A personal panel or plugin (`docs/personal-panels.md`) |
| Holds code | None that draws; a test runs in a closed frame, so opening one asks for no consent | Yes, with the consent a panel has |
| Draws with | Google's parts and ours, by name | Our parts, imported from `@heygm/ui` |
| Writes the game's files | Yes | No, not yet |

Our own parts live once, in `src/renderer/src/design/game/`, and both ways draw them from there.

## The file

`src/shared/editors/editor.ts` reads it and names everything wrong with it.
`data` gives each of the game's data files a name.
A data file is JSON, or a script named `.data.js` that sets one global to plain JSON, `globalThis.powers = { ... };` (`dataIn` in `jsonText.ts`).
A browser lets a page opened from the disk load a script but read no JSON, and a small web game opens that way, by **Play** and by a double-click.
A test gets the numbers on the screen in that global too.
`components` is a flat list; the one with the id `root` is the whole editor, and `{"@path": "/powers/0/damage"}` is a value of the game.
Nothing else works yet: a CSV, a database or an engine's own resource file.

A dash in an id is read as `_`, because Google's library takes no dash and helpers write them.

## Google's library

An editor is written in A2UI 1.0 and drawn by Google's library for it (`@a2ui/react`, `@a2ui/web_core` and `@a2ui/markdown-it`, https://github.com/google/A2UI, Apache 2.0).
`src/renderer/src/editors/EditorSurface.tsx` is the only file that touches it, and it loads with the first editor, not with the window.
It gives the library one catalog: the parts of Google's basic catalog that an editor may name, and our own for games.

The game's data stays with `useEditor.ts`.
The library's own copy follows it, and what one of Google's parts writes there becomes an edit, so undo, the draft and the check against the game's file are the same for every part.
Google's `ChoicePicker` writes a list even for one choice; `kept()` puts the one text back.

These parts of Google's are left out:

- `Slider` has no box to type in and no unit; `Stat` is ours.
- `TextField` with the variant `number` would write a number as text.
- `Button` and `Modal` call an agent or need one that does.
- `Image`, `Video` and `AudioPlayer` load an address from the web; our `picture` reads a file of the game.
- `Icon`, `List` and `DateTimeInput` wait for a game that needs them.

The look comes from the `--a2ui-` names in `editors.css`, each set to one of the app's tokens.
The library is built on zod 3 and the app on zod 4, so two casts in `EditorSurface.tsx` join their types; each runs on its own copy.
When the library refuses an editor or fails, the editor says so like any other problem, and the window stays up.

## The parts

`src/shared/editors/parts.ts` describes each part once, as a schema.
The schema checks a file, and `partsPage()` turns it into the page in the `game-editors` skill, so a helper never reads of a part that is not there; `gameEditors.test.ts` compares the two.
`EditorSurface.test.tsx` holds the schemas of Google's parts to Google's own.

| Part | Whose | For |
| --- | --- | --- |
| `Column`, `Row`, `Tabs`, `Card`, `Divider`, `Text` | Google's | Laying an editor out |
| `TextField`, `CheckBox`, `ChoicePicker` | Google's | One text, yes or no, or choice |
| `Stat` | Ours | One number |
| `Collection` | Ours | Many of one kind: the picked one big, the rest in a row |
| `Record` | Ours | One thing that is in no list: the player, the rules |
| `Table` | Ours | Many of one kind as a sheet |
| `SkillTree` | Ours | Points joined by lines, and trying a build |
| `Curve` | Ours | A number for each step |
| `Chances` | Ours | A drop table, with its real chances |
| `MapGrid` | Ours | A grid to paint |
| `Try` | Ours | Trying a change before it is saved |

A new part of ours needs its schema, its component, a case in `EditorSurface.tsx`, its words in every language, the keyboard, a place in `UiKitGallery` and the skill's page.
Add one when a game's system cannot be shown with those here, not before.

## Links and rows

HeyGM knows no item, set, effect or rule: which lists a game has and what its rows can be are written in that game's editor.
Two kinds of field make editors work together for any game (`src/shared/editors/rows.ts`).

A `pick` holds the id of a record in another list, or a word of a plain list.
Its choices are read from the game's data each time it is drawn, so a new record is offered as soon as it is saved, and in the same editor at once.
**Open** beside it goes to that record: here when this editor shows its list, else in the first editor of the game that does.
Two editors mean the same list when they name the same place in the same file (`sourceOf` in `editor.ts`), so nobody declares which editors belong together.
**Back to** returns to the record the person came from, and what they changed waits as a draft in each editor.
A record may be removed while others still point at it:
the save goes through,
the field says the record is no longer in the game,
and the editor names each such link at once,
before a save too,
with a way to open it (`lostLinks` in `links.ts`).

A `list` holds rows inside a record: effects, loot, waves, a deck, a recipe.
With `kinds` each row is one of the game's own kinds, with fields of its own; a rule of when, if and then is three such lists.
Changing a row's kind keeps what both kinds have.
`weight` shows each row's real chance, and the key `/` is the row itself, for a list of plain ids.
A row moves up and down, because the order counts in a deck, a wave or a rule.
A list may hold one more list and no deeper.

## How it connects

Under a game's editors stands **How it connects**: every thing its editors show, list by list, and a line from each to all it uses.
Nobody makes this page and no model runs for it.
`src/shared/editors/connections.ts` works it out from the lists the editors name and the picks their fields hold,
at any depth,
so each game gets the picture of its own systems,
in its own words,
and a new editor joins it by itself.
A game where nothing picks from anything has no such page.

- **Its lists:** a list is called after the editor that shows only that list, else after its tab, else by its own key.
  One that fields only pick from, such as kinds of tires, is called after that field.
  What uses stands left of what is used, and a circle is cut where it closes.
- **A press** on a thing lights what uses it and what it uses, with the field that says so, and says how many things a change touches.
  **Open** goes to it in the editor that shows it, and **Back to** returns.
  The page starts on the thing that was open last in an editor.
- **Things to look at** stand above it and are counted in the list of editors:
  a link to something that is no longer in the game (`lostLinks`),
  and a record nothing leads to where the list says what that means for a player (`unreached` on a `Collection` or `Table`).
  HeyGM never guesses that a thing standing alone is a mistake.
- **Many things:** a list shows eight, those that matter to the pressed one first, and the rest wait behind a press; more than 24 in all brings a box to find one.

It counts what the person changed and has not saved, in every editor of the game, and changes nothing itself.
For the keyboard the picture is one stop: the arrows move through it, Enter presses.

## Edits

A part keeps nothing itself: it draws the game's value and tells its owner each edit.
An edit is a place, what the person saw there and what they left.
The window keeps up to 200 steps to undo.
Trying a build changes nothing.

A `Collection` and a `Chances` show the picked record big, on a stage, with a row of all records under it and its fields beside it (`Showcase.tsx`).
The picture is the game's own, from the path the record names; a record without one shows its name there instead, so any game's list works.
`Chances` looks for that path itself (`pictureKey` in `parts.ts`), because its part has no `picture` to say where it is.
A switch over the stage changes it to the running game or, in a `Collection`, to a table; the search and the group hold for all of them.
A number with a least and a most has a slider under it, and a value that is not saved yet says what it was, in words and by a mark on the slider.
A map's rows and columns are added and removed where the pointer is: the row and the column under it show + − +, and a right-click or Shift+F10 opens the same as a menu.
A tree's points are joined by dragging a dot from one point's edge to another; let go on empty ground, the line makes a new point there.
**Join to another** beside a point's fields does the same by a press or by the keyboard.
The × on a line, or **Remove** beside the point's own fields, removes it.
A tree whose file names no `picture` and no `size` is drawn as cards with a name and a cost, any other as circles.

## Trying a change

A `Try` shows what the numbers do before they are saved: a button does one thing once, such as defeating an enemy, and bars compare one number, **Before** and **With your change**.
HeyGM knows no kind of test.
What the button does and what the bars measure come from that game, in a small file beside the editor, `.heygm/editors/<name>.js` or `.ts`, that exports `once` and `many`.
It imports the game's own rule, so there is no second copy that could go wrong.
A game in another engine has its rule copied; the part sees that its file imports nothing and says so under the bars.
A file that imports the game's data gets the numbers on the screen in its place.

`src/core/game/editorTries.ts` puts the file and what it imports together as one script, with TypeScript's own compiler, and never runs it.
It takes only files inside the game: a package, a hidden folder or a path out of the game is refused in words the helper can act on.
The window runs the script in the frame a card's own script runs in (`docs/live-prototype-security.md`): sandboxed, with no network, no storage and a process of its own.
One that runs for 3 seconds is thrown away with its frame, and the same numbers are not sent again.
The two bars get the same luck, so a difference comes from the change and not from chance; the button gets new luck each time.

With a `pick` the person chooses what to try from a list of the game, and a record they open is chosen for them.
A result is taken away when a number changes, because it would be read as the result of the new one.
A test that fails with the person's numbers alone says so in its own box; one that fails with the game's own numbers is a problem of the editor, with **Ask your GM to fix it**.
Trying writes nothing.

A `Try` that picks from the same list as a `Collection` beside it stands under that collection's fields, and tries the record that is open (`triedIn` in `EditorSurface.tsx`).

## The running game

Where the game is a page that opens by itself, the game itself stands on the stage in place of the picture, with the numbers on the screen in it, saved or not.
Nobody sets this up: the page is the one **Play** opens (`pageIn` in `gamePlay.ts`), and the editor's files must stand beside it, or in `public` for a page that a build made.
A build that took its numbers in would run without the person's changes, and an engine's game has no page, so both keep the picture.

- **One at a time.**
  The first `Collection` or `Chances` of a tab runs it, and it is taken away when that part is.
- **With the person's changes.**
  A run holds the numbers from when it started.
  After a change **Play with your changes** starts it again; it never restarts by itself, because the person may be in the middle of playing.
- **When it does not start,** the stage shows the picture and says that the game did not start here.
- **Its size.**
  The game gets a page at least 960 wide, drawn smaller to fit the stage.

`GameRuns` in `src/main/frames/gameRuns.ts` answers the page's files at an address of its own for each run, and reads them through the core, so a window on another computer runs it too.
The changed data files are replaced in those answers alone: a run writes nothing in the game.
What the page may reach is in `docs/live-prototype-security.md`, "A game in its editor".

## Properties

The person adds, renames and removes the properties of a `Collection`, `Table` or `SkillTree` themselves, for every record at once.
The `fields` in the editor's own file change with the records, in one step to undo; nothing else of that file can be changed from the window (`mayEdit` in `editor.ts`).
**Add property** asks its name, its kind and whether it is on for the one that is open or for all; **Edit properties** renames them, says how many use each and removes one from all.
A field with `optional` may be missing from a record: a switch beside it, or **Turn on** in a table's cell, says whether this one uses it, and off takes the key out.
A new property is always optional, so it stands under **Your properties**, apart from what the game came with.
A yes or no is its own switch: turned on for one, the others hold `false`.
The game does not read a new property until somebody builds it in, so the form says so and the helpers' line does too.
A key the part itself draws with, such as a tree's `x`, cannot be removed.

## Saving

Nothing reaches the game until the person presses **Save** or Ctrl+S, on any editor.
Ctrl+S is the app's own command for saving what is open (`viewer.save-picture`), which an open editor hears as an event.
So one evening of tuning is one write, one entry in the history and one message to a helper, not one for each number.
Until then the change is a draft on this computer (`src/renderer/src/editors/drafts.ts`): it outlives closing the window, and the list says beside its editor how many changes wait.
**Discard** goes back to what the game holds, as a step that Undo brings back.

`src/core/game/gameEditors.ts` is the one writer.
It takes all edits of a save or none.
What a helper changed meanwhile in another place joins the draft by itself.
Each edit names the list record it is inside (`namedEdits` in `data.ts`), so a record a helper put in front never makes it land in a neighbor.
When both changed the same place,
nothing is written,
and a question shows both values by name (`clashesOf` in `changes.ts`):
**Keep my changes**,
**Use the game's version**,
or **Back** with everything still waiting.
The same holds for what a helper changes while a save is still finishing: the next save asks.
It refuses an edit that leaves a value of a kind its field cannot be.

## The game's files

Only the changed values are rewritten; the rest of the file keeps its lines and spaces (`src/shared/editors/jsonText.ts`).
A path stays inside the game: no link, no hidden folder and no `..` is followed.
A save commits its files alone, with nothing else that waits, so the next helper starts with them and they never stand in the way of adding a helper's work to the game.
In a folder the person brought, the commit carries the person's own Git name, and their hooks run.
While the game is on no branch, as in a rebase, the files are only written.

## Who hears of a change

At a save, the helpers at work on its changed files are told, and no others, with one short line for each change, as `Fire Ball (fire): damage 10 → 14`.
The game's notebook says who they are: one who read a notebook page on that file, or whose working copy changed it (`docs/game-notebook.md`, "Who hears of a change").
A helper that is not in a turn hears it with its next one, several saves of one editor as one notice.
A new property is one line for the whole list, not one for each record.
The GM is not woken, because a person who tunes numbers for an hour would pay for a turn each time; it reads the game's files when it next needs them.
**Ask your GM** opens a box over the page, typed or spoken, and sends the words with the editor's and the game's name; the person stays where they are, and the answer comes in the chat.

An editor that does not match the game's files still opens as far as it can, or says that it will not open and that the game is fine.
What went wrong is a press away, and **Ask your GM to fix it** sends it once.

## Tests

`src/shared/editors/*.test.ts`,
`src/core/game/gameEditors.test.ts`,
`src/main/frames/gameRuns.test.ts` and the journey `tests/e2e/game-editors.spec.ts`;
`tests/e2e/game-editors-controls.spec.ts` presses every control of every part,
`tests/e2e/game-editors-links.spec.ts` follows links and edits rows in games of different kinds,
`tests/e2e/game-editors-connects.spec.ts` presses the picture of how a game connects in games of different kinds,
`tests/e2e/game-editors-play.spec.ts` runs a game in its editor, changes it, and breaks it,
`tests/e2e/game-editors-try.spec.ts` tries changes in three games, with tests that throw, never end or reach out,
in the dark and the light look.
The token races are `scripts/bench/race/jobs/editor/`, `linked/` and `try/`, with their results in `scripts/bench/race/README.md`.
