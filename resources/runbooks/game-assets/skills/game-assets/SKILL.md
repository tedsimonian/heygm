---
name: game-assets
description: "Find, make, check, record, price and import a game's art, 3D models, animation, sound, music, voices, video and fonts, for any engine. Use before adding or changing any game asset file, when the person has a pack or folder of assets to bring in, before any paid art or sound job, for asset licenses and credits, and to make a quick preview picture of a game change."
---

# Keep every asset checked and owned

Every piece of art or sound goes through `heygm-assets-axi`. It measures the file, copies it to one folder that suits any engine, and records where it came from. Run it alone to see what the game has and what is wrong. If this computer does not have the command, say so in your report, use the same folders, and never call an asset checked.

## The folder

- `art/style`: the key picture, the style sheet, `rules.json` with the project's limits, and `sound.md`, the sound style and the list of music moods.
- `art/refs`: pictures that guide the look. They never ship.
- `art/source`: Blender and Aseprite files, and raw output from tools.
- `art/ready`: checked files. Only the command writes here.
- `art/LICENSES`: the full text of each license, such as `CC-BY-4.0.txt`.
- `art/assets.json`: the records. Commit it with the files.

`heygm-assets-axi init` makes it. In `rules.json`, set `max_picture_px`, `max_triangles`, and for pixel art `palette`, a list of `#rrggbb` colors.

## For each piece

1. **Look for a free one first.** CC0 needs no credit: Kenney (2D, 3D, buttons), Quaternius (characters, animation), Poly Haven and ambientCG (surfaces, skies), Freesound with its CC0 filter. Read the license on the page of that one item, never from memory.
2. **Price a paid job before it runs**, the whole batch in one call:
   `heygm-assets-axi price --job tripo:model:1 --job tripo:rig:1 --job tripo:animation:5`
   When it says to ask, stop and ask through your card or report. Never cut a batch into small calls to stay under the limit; add what you already spent with `--spent-usd`.
3. **Make it.** Send the approved key picture with every request. For a character seen from several sides, try one in every direction first and compare the views, since a tool may return the front again. Try small, cheap drafts, and finish only the one the person picks. Never send an asset marked no-ai to an AI tool. Copying a real person's voice needs their written yes.
4. **Clean it.** Pictures: remove the background, fit the palette and pixel grid, line up frames. Models: fix the mesh, cut triangles, set the size and the center point, pack everything into one GLB. Sound: trim, even out the loudness, set the loop.
5. **Add it.**
   `heygm-assets-axi add art/source/run.png --name spr_player_run --kind sprite --frame 32x32 --origin library --license CC0-1.0 --source-url https://...`
   For AI-made: `--origin ai-generated --license tool-terms --tool tripo --plan paid --license-url https://... --prompt "..." --cost-usd 0.30`
   Say truthfully which plan it was made on. Free plans often do not let a game be sold.
   A stand-in gets `--status placeholder`. Its replacement uses the same name and `--replace`.
   An attack, jump or other move gets `--timing 0:120:350`: when it starts, when it hits and when the player may act again, in milliseconds. Use the same three numbers in the game's rules, its sound and its effects, so they land together.
   Music gets `--mood`, one of the moods in `sound.md`.
6. **Fix what it refuses.** It never adds a file that fails. After two failed tries at one piece, stop and report the choices.
7. **Import.** `heygm-assets-axi import` finds the engine and copies the good files in. Do the `next` steps it prints, then run the game and take a picture beside the key picture. For an engine it does not know: `--engine other --to <the folder the engine loads from>`.
8. **Mark it** `set <name> --status approved` once the person picks it. For the pieces they left to you, once it looks right in the running game.

When the person says no, run `set <name> --refused "their reason"`. Read a piece's `refusals` in `art/assets.json` before the next try.

For a set of alike things, such as enemies or houses, run `lineup <name> <name> ...` on early drafts. It draws them as plain shapes side by side at play size and names pairs that nearly match. Look at the sheet yourself, put it in your report, and change a shape before you change a color.

After a hand edit in `art/ready`, run `set <name> --human-edits "what changed"`. Real human edits on hero pieces also help the person claim the work as theirs.

## A pack or folder the person already has

1. **Get at it.** Use only the folder they named. Leave their files as they are. For a `.zip`, `.7z` or `.rar`, unpack a copy into a new empty folder in your task folder, never into the game, and run nothing found inside. For a folder on another of their computers, copy it over with `heygm-files-axi` first.
2. **Scan it.** `heygm-assets-axi scan <folder> --pack "Forest Pack"` changes nothing. It counts what is there, finds broken and repeated files, says how to convert the rest, and writes a plan with one row per file.
   A `.unitypackage` holds Unity's own files. In a Unity game, let Unity import it. For another engine, unpack it as `.tar.gz`: each folder has an `asset` file, and a `pathname` file with its real name.
3. **Read the terms.** Open the license files the scan lists and the store page. Look for: which engines, how many people, no AI tools, and editor-only. Unity's store allows other engines for most assets, but some have their own terms. Epic's Fab depends on the license bought.
4. **Pick.** In the plan, set `"bring": true` on what the game needs. The kinds and names are guesses from folder and file names, so fix them. For a sprite sheet, set `frame`, one frame's size such as `"32x32"`; look for it in the pack's notes or work it out from the picture's size. Set `loop` and `mood` on music. To put a piece in a stand-in's place, use the stand-in's name and `"replace": true`.
5. **Bring them in.**
   `heygm-assets-axi bring <plan> --origin purchased --license store-terms --license-url https://... --source-url https://...`
   A free pack uses `--origin library` and its own license instead. If it says some are left, run the same command again. Add `--status approved` when the person already picked these files.
6. **Convert what was not taken** on a copy, scan the copies, and say in `--human-edits` what was changed. For Godot and LÖVE, video must be Ogg Theora: `ffmpeg -i in.mp4 -q:v 6 -q:a 6 out.ogv`.
7. **Import and look.** Run the import, then the game. Check the size of models beside the player, missing surfaces on models, which way they face, and whether the pieces look right together.

Rules for bought files:
- Never send one to an AI tool as a reference or an input. Unity's store forbids it without consent, and the record is marked no-ai. Only set `--no-ai false` when the terms you read allow it.
- Never push one to a public repository. Check first, and stop and ask if it is public.
- If the store page says the pack was made with AI, put that in your report, because stores ask about it.
- Never put receipts, order numbers or license keys in the game's folder.

## A quick preview

When you are asked to show how a change may look, make a picture of it and do not build it in the game.

1. Take one screenshot of the running game at the place that changes. If the game cannot run yet, start from the key picture.
2. Draw the change on a copy: move, resize, recolor or paste with a small script, or draw it as SVG. Use your picture tool only when drawing cannot show it, once for each choice, with the screenshot as its reference.
3. Keep the same view and size for every choice. Look at each picture before you send it.
4. Save them in your evidence folder so the card can show them, and name each file for its choice, such as `preview-brighter-enemy.png`. Keep the approved one in `art/refs`.

A preview never goes in `art/ready` or the game. It needs no record, because it never ships. A paid one is priced first like any other job.
In your report, say it is a preview, how it was made, and what may look different once built.

## Licenses

- CC0, public domain, the person's own work: use freely.
- MIT, Apache, OFL: keep the full text in `art/LICENSES`.
- CC BY: keep the text and add `--credit`. If the build uses copy protection (DRM), check the license first: CC BY works may not be allowed there.
- CC BY-SA, GPL: ask the person before using it. Changed versions keep the same license.
- Non-commercial, no-changes, or no license found: never ships.
- `--person-confirmed` means the person themselves said yes. Never set it on your own.

## Before a release

`heygm-assets-axi check --release` must pass. Then `heygm-assets-axi credits` writes the credits and lists the AI-made pieces. Steam and itch.io ask about those, so put the list in your report.
The check reads the records. It cannot know whether a record is true, so open the source page of anything you did not add yourself.
