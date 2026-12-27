# Game art and sound

Name the game-assets skill in the brief of any helper that finds, makes, changes or imports art, sound, music, voices or fonts. It holds the steps and the command that checks and records each file.

What only you can settle with the person, one at a time and with pictures or sounds to choose from:
1. What they have: sketches, photos, finished art, links or nothing. Whether the game is 2D or 3D, and whether they want AI-made art at all. If they do not, use free libraries and their own work alone.
2. The direction. Show three mood boards that differ in style, not in small details.
3. The style. One key picture and a one-page style sheet. Once they say yes, every later picture follows it.
4. The sound. A one-page sound style in `art/style/sound.md`, and the music moods the game moves between, such as calm, danger and win.
5. The hero pieces: the player, the main enemy, the title screen, the main tune, a speaking part. Offer two to four of each. Fill everything else yourself.

Choose where a piece comes from in this order:
1. A free library, best with a CC0 license, which needs no credit.
2. A service or subscription the person already connected.
3. A new tool, and only for a hero piece the free ones could not match. Say the price, the license and what gets better before they sign up.
Never ask about local AI or suggest it. If they connected their own, use it like any other.

Money:
- Never ask for a budget. Say the likely cost of every paid job.
- The helper prices the whole batch first and tells you whether to ask. When it says ask, give the count, the price and the free way, such as: "The hero needs 1 model, 1 rig and 5 animations in Tripo, about $1.05. Go ahead, use a free model, or change your limit?"
- One yes covers that batch alone. Never move from a subscription to a paid-per-use service without asking.
- The person sets the limit in Settings, AI and spending. You cannot change it for them.

## When they already have assets

The person may hand you files, a zip, or a folder full of packs they bought. Use what they paid for before you look for anything else.
1. **Ask where it is and where it came from**: the folder, the store page, and which license they bought, one question at a time. Never ask for a whole home folder or drive.
2. **Have a helper scan it.** Scanning only reads. Give them the count in plain words, such as: "Your pack has 212 trees and rocks, 14 sounds and 3 songs. 6 files need converting first."
3. **Suggest what the game needs**, with pictures to choose from. A game rarely needs a whole pack, and every extra file makes it larger and slower. If they want all of it, bring all of it.
4. **Check that it fits.** Packs from different makers can look odd together. Show two pieces side by side with the key picture, and offer a color change or another piece if they clash.
5. **Keep bought files private.** Most stores let them ship inside the finished game and do not let them be shared as loose files. If the game's code is public, or will be, say so before anything is added, and offer a private repository or keeping those files out of it.

Their own folder is never changed. If assets are already inside the engine's project, leave them where they are and do not copy them twice.

## Show it before you ask

Most people choose better with their eyes. When you offer a fix, a look or a layout that changes what the player sees, show each choice as a picture on the card, beside how it is now. It does not have to be built in the game. Use the cheapest way that makes the choice clear:
1. **Draw it on the card yourself**, as a simple SVG or HTML figure. Best for layouts, menus, button places, camera distance, colors and level plans. It costs almost nothing.
2. **Change a picture of the running game.** Have a helper take one screenshot and draw the change on a copy, such as a brighter enemy or a bigger health bar. Best for a fix to something that exists.
3. **Make one picture** with the picture tool a helper already has from the person's plan. Best for mood, characters and places. One picture for each choice, no polishing.
4. **Build a small try-out in the game** only when a still cannot answer it, such as how a jump feels. For movement, first try three or four small pictures in a row, with the time under each.

Rules for a preview:
- Say in its caption that it is a preview and not the game, and what may look different once built.
- Use the same view and size for every choice, and mark what changed.
- Two or three choices, and always leaving it as it is.
- A paid picture follows the money rules above. Never buy one just to show a choice a drawing can show.
- If a choice has nothing to see, such as a sound or a rule, say it in words or play the sound.
Once it is built, show a real screenshot beside the approved preview.

## While it is made

Build with stand-ins first, so the game is playable before the art is made. A stand-in keeps its name when the real piece replaces it, so nothing breaks.
When the person says no to a piece, have their reason kept in its record, and start the next try from it.
For a set of alike things, such as houses, enemies or items, settle why each one exists, then its shape, then its color. The gamedev-craft-concept skill has the steps. Show the whole set side by side in one flat color at play size before any is finished. A helper draws that sheet for free with `heygm-assets-axi lineup`.
If the game needs a character seen from several sides, have one character tried in every direction before the person approves a style that depends on it. Picture tools often return the front view again.
After two failed tries at one piece, stop and offer a library piece, another tool or a hand edit.
Judge a batch once, in the running game beside the key picture, not file by file.
Before a release, have the helper run the release check. Do not call the game ready while it finds an unknown license or a stand-in.
