# Game assets

How HeyGM keeps a game's art,
3D models,
animation,
sound,
music,
voices, video and fonts:
one folder that suits any engine,
a record of where each file came from,
checks that need no model,
a question before costly jobs,
and a copy step into the engine.
The approved plan is Ted's of 2026-12-26.

## Who does what

- The Game art and sound runbook (`resources/runbooks/game-assets/`) holds the judgment: which source to try first, what to ask the person, and when to stop trying.
- `heygm-assets-axi` (`src/core/axi/assetCommands.ts`) holds the facts: sizes, checksums, records, listed prices and file copies.
  It never says whether a picture looks good.
- The person decides the look, the hero pieces, the spending and any license that needs a yes.

The command's file work runs in the command's own process (`src/core/gameAssets/work.ts`), so a large model never holds up the app.
The app answers one thing: where the game's folder is, and the person's limit.

## Where it works

- Every helper whose task runs on the GM's computer has the command, in a project's working copy or in its task folder.
- A reader that takes in untrusted data does not, like every other command that writes.
- A task on another of the person's computers does not have it yet, because the command's app half is answered only by the GM's computer.
  The skill tells a helper without the command to say so and never to call an asset checked.
- The phone apps show nothing of it: the limit is set on the computer, beside the cost limit of a task.

## The asset folder

`heygm-assets-axi init` makes it, and never changes a file that is there.

| Path | Holds |
| --- | --- |
| `art/style/` | The key picture, the style sheet, `rules.json` with the project's limits, and `sound.md` with the sound style and the music moods. |
| `art/refs/` | Pictures that guide the look and never ship. |
| `art/source/` | Working files and raw output from tools. |
| `art/ready/` | Checked files, one folder for each kind. Only the command writes here. |
| `art/LICENSES/` | The full text of each license that asks for it. |
| `art/assets.json` | One record for each asset. |
| `art/.gdignore` | Nothing. It keeps Godot from loading the art folder a second time. |
| `art/imports.json` | What the last import wrote in each engine folder. |

The layout names no engine, so a game can change engines and keep its art.
Records are sorted by name, so two branches that each add an asset rarely clash.
A record this build cannot read is named and never dropped, and the command writes nothing until it is repaired.
A record also keeps fields it does not know, so a newer build's fields survive an older build.

An animated move's record can hold `timing`: when it starts, when it hits and when the player may act again, in milliseconds.
A record keeps `refusals`, each reason the person said no to a try at that piece, and a new file under the same name keeps them.
A music track's record can hold `mood`, one of the moods in `sound.md`.

## The lineup

`lineup <name> <name> ...` draws sprites as plain shapes in one flat color, side by side at play size, so two things that differ only in color look the same.
It writes a picture to the task's evidence folder, where a card can show it, and names pairs whose shapes nearly match, mirrored ones included.
The match ignores size and small detail, so it is advice for the eye and refuses nothing.
It reads the first frame of a sprite sheet, and it does not read 3D models.

## Bringing in a pack

A person can hand over files they already have, such as a folder of packs they bought.

1. `scan <folder> --pack <name>` measures every file and writes a plan in the task's folder, outside the game, because it holds the folder's full path.
   Each row has a suggested kind and name, read from the words in the file's path, and none is marked.
2. The helper marks and corrects the rows the game needs.
3. `bring <plan>` adds the marked rows, or with `--all` every file that passed, through the same check as `add`, and each record says which `pack` it came from.

- The pack is only read, and so is the game until `bring`.
- Both work on any folder the person named, on the computer the task runs on.
  They refuse a whole home folder or drive, pass over links and hidden files, and stop past 20,000 files.
- Packed files such as `.zip` are not opened; the answer says to unpack them into a new folder outside the game.
- Formats `art/ready` does not take, such as `.psd`, `.blend` and `.gltf`, are counted with what to convert each to.
- Files with the same content are counted once, and files the game already has are left out.
- Each command stops after 40 seconds and says what is left, and running `bring` again goes on from there.
- A bought file (`--origin purchased`) is recorded as not for AI tools unless `--no-ai false` is given, because Unity's Asset Store terms forbid its assets as AI input without consent.
  The answer also says to keep bought files out of a public repository: Fab's license summary names a private one for sharing with collaborators.
- Assets that an engine's own store window already put in the project have no record here, so `check --release` does not cover them.

## The checks

`add` refuses a file that fails, and `check` reads every asset again.

| Kind | What is measured |
| --- | --- |
| Pictures | Whether the file is whole, its size against `max_picture_px`, whether frames divide it evenly, and for pixel art whether every solid pixel is in the palette. |
| 3D models | Whether a GLB is whole and holds everything it needs, and its triangles against `max_triangles`. An FBX is only recognized, not measured. |
| Sound | Whether the file is what its name says, and for WAV its length, loudest point and silence. |
| Video | Whether the file is the MP4, WebM or Ogg Theora its name says. Its pictures and length are not measured. |
| Fonts | Whether the file is a font. |
| Every asset | Its name, its folder, its record, and whether it changed since it was recorded. |

`check --release` also fails on a stand-in, a draft, a license that stops a game from shipping, a missing credit and a missing license text.
Without `--release` those are warnings, so a game can be built with stand-ins from the first day.
The checks read the record and cannot know whether what it says is true.

## License rules

The table is `src/core/gameAssets/licenses.ts`.
It is a checklist and not legal advice.

| License | What it needs |
| --- | --- |
| CC0, public domain, the person's own work | Nothing. |
| MIT, Apache, OFL | The full text. |
| CC BY | The full text and a credit. |
| CC BY-SA, GPL | The full text and the person's yes, and for CC BY-SA a credit. |
| A tool's or a store's own terms | A link to the terms. For a tool also its name and the plan it was made on, and the person's yes when that plan was not a paid one. |
| Non-commercial, no-changes, unknown | It never ships. |

`credits` writes `art/CREDITS.md` from the same records and lists the AI-made pieces, which some stores ask about.

## Paid jobs

Two settings under Settings, Intelligence say when a paid job stops and asks: an amount, which starts at $1, and whether every new 3D model asks, which starts on.
The $1 is a starting guess.
`paidJobAsks` in `src/shared/paidJobs.ts` is the one rule, for the command and for a paid tool reached through a connection.

- A job with no known price always asks.
- What a task already spent since the person's last yes counts toward the amount, so a large batch cut into small ones still asks.
- A helper's `generate_image` picture paid from an OpenRouter balance counts toward the same amount, and the host stops it there (`docs/image-generation.md`).
- One yes covers one batch.
- Prices are each service's listed ones on the date in `PAID_JOB_PRICES_CHECKED`, at the higher end of a range.
- `SettingsStore.setPaidJobLimit` is the one writer, and only the person's own click reaches it: a model cannot raise the limit.

`price` only answers whether to ask.
It cannot stop a helper that reaches a paid service some other way; that stop belongs to the connection the job goes through.

## Previews

Before the person approves a change they would see, they are shown a picture of it.
The runbook's guide gives the order,
cheapest first:
a figure drawn on the card,
a changed copy of a screenshot,
one picture from the person's own plan,
and a small try-out in the game only when a still cannot answer the question.
A preview says that it is one, never enters `art/ready`, and so needs no record.
How to make one is this runbook's; when the GM offers one belongs to its own guidance.

## Import

`import` finds the engine by the files that mark its project and copies every asset that passed its checks into the folder that engine loads from.
Each engine is one row in `src/core/gameAssets/engines.ts`, so a new engine is one new row.
For an engine with no row, `--engine other --to <folder>` copies to the folder named.

- Godot, Unity, RPG Maker MZ, Ren'Py, Defold, LÖVE, Bevy, MonoGame and web games receive the files in place.
- Unreal Engine, GameMaker, Construct 3 and GDevelop keep assets in project files of their own, so the files are laid ready and the answer says what the editor must do.
- A web game also gets `assets.json`, a list with each asset's frame size, loop, mood and timing.

A copy the person or the engine changed since is left alone and named, unless `--force` is given.
A copy whose asset is gone is named and never deleted.
The answer ends with what is left to do in that engine.
