# Game boards

A board is a screen for one system of a person's game, such as its powers, its passive tree, its drops or a level.
The person clicks, drags and types on it, and the game's own files change with it.
A crewmate makes a board by putting ready parts together in one file; it writes no code for the screen.
The person opens boards from the joined points button in the top bar or by the command `boards.open`.

## Two ways to use the parts

| | A board | A panel made of code |
| --- | --- | --- |
| What it is | `.heygm/boards/<id>.json` in the game | A personal panel or plugin (`docs/personal-panels.md`) |
| Holds code | No, so opening one asks for no consent | Yes, with the consent a panel has |
| Draws with | Google's parts and ours, by name | Our parts, imported from `@heygm/ui` |
| Writes the game's files | Yes | No, not yet |

Our own parts live once, in `src/renderer/src/design/game/`, and both ways draw them from there.

## The file

`src/shared/boards/board.ts` reads it and names everything wrong with it.
`data` gives each of the game's JSON files a name.
`components` is a flat list; the one with the id `root` is the whole board, and `{"@path": "/powers/0/damage"}` is a value of the game.
A board shows JSON alone: a CSV, a database or an engine's own resource file does not work yet.

A dash in an id is read as `_`, because Google's library takes no dash and helpers write them.

## Google's library

A board is written in A2UI 1.0 and drawn by Google's library for it (`@a2ui/react`, `@a2ui/web_core` and `@a2ui/markdown-it`, https://github.com/google/A2UI, Apache 2.0).
`src/renderer/src/boards/BoardSurface.tsx` is the only file that touches it, and it loads with the first board, not with the window.
It gives the library one catalog: the parts of Google's basic catalog that a board may name, and our own for games.

The game's data stays with `useBoard.ts`.
The library's own copy follows it, and what one of Google's parts writes there becomes an edit, so undo, saving and the check against the game's file are the same for every part.
Google's `ChoicePicker` writes a list even for one choice; `kept()` puts the one text back.

These parts of Google's are left out:

- `Slider` has no box to type in and no unit; `Stat` is ours.
- `TextField` with the variant `number` would write a number as text.
- `Button` and `Modal` call an agent or need one that does.
- `Image`, `Video` and `AudioPlayer` load an address from the web; our `picture` reads a file of the game.
- `Icon`, `List` and `DateTimeInput` wait for a game that needs them.

The look comes from the `--a2ui-` names in `boards.css`, each set to one of the app's tokens.
The library is built on zod 3 and the app on zod 4, so two casts in `BoardSurface.tsx` join their types; each runs on its own copy.
When the library refuses a board or fails, the board says so like any other problem, and the window stays up.

## The parts

`src/shared/boards/parts.ts` describes each part once, as a schema.
The schema checks a file, and `partsPage()` turns it into the page in the `game-boards` skill, so a helper never reads of a part that is not there; `gameBoards.test.ts` compares the two.
`BoardSurface.test.tsx` holds the schemas of Google's parts to Google's own.

| Part | Whose | For |
| --- | --- | --- |
| `Column`, `Row`, `Tabs`, `Card`, `Divider`, `Text` | Google's | Laying a board out |
| `TextField`, `CheckBox`, `ChoicePicker` | Google's | One text, yes or no, or choice |
| `Stat` | Ours | One number |
| `Collection` | Ours | Many of one kind as cards |
| `Table` | Ours | Many of one kind as a sheet |
| `SkillTree` | Ours | Points joined by lines, and trying a build |
| `Curve` | Ours | A number for each step |
| `Chances` | Ours | A drop table, with its real chances |
| `MapGrid` | Ours | A grid to paint |

A new part of ours needs its schema, its component, a case in `BoardSurface.tsx`, its words in every language, the keyboard, a place in `UiKitGallery` and the skill's page.
Add one when a game's system cannot be shown with those here, not before.

## Edits

A part keeps nothing itself: it draws the game's value and tells its owner each edit.
An edit is a place, what the person saw there and what they left.
The window saves 400 ms after the hand rests, and keeps up to 200 steps to undo.
Trying a build changes nothing.

`src/core/game/gameBoards.ts` is the one writer.
It takes all edits of a save or none.
When the game's file no longer holds what the person saw, it writes nothing, and the window shows the file as it is now and says so.
It refuses an edit that leaves a value of a kind its field cannot be.

## The game's files

Only the changed values are rewritten; the rest of the file keeps its lines and spaces (`src/shared/boards/jsonText.ts`).
A path stays inside the game: no link, no hidden folder and no `..` is followed.
When a board has rested for 20 seconds, or the person leaves it, its files are committed alone in a project the app made.
In a folder the person brought, the files are written and their history is left to them.

## Who hears of a change

Once a board rests, the crewmates at work on its changed files are told, and no others, with one short line for each change, as `Fire Ball (fire): damage 10 → 14`.
The game's notebook says who they are: one who read a notebook page on that file, or whose working copy changed it (`docs/game-notebook.md`, "Who hears of a change").
A change that was undone is told to nobody.
The GM is not woken, because a person who tunes numbers for an hour would pay for a turn each time; it reads the game's files when it next needs them.
**Ask the GM about this** puts the board's name in the message box, for the person to finish and send.

A board that does not match the game's files still opens as far as it can, says what is wrong and offers **Ask the GM to fix it**.

## Tests

`src/shared/boards/*.test.ts`, `src/core/game/gameBoards.test.ts` and the journey `tests/e2e/game-boards.spec.ts`.
The token race is `scripts/bench/race/jobs/board/`, with its results in `scripts/bench/race/README.md`.
