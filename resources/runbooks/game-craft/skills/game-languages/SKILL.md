---
name: game-languages
description: "Plan, build, translate and check a game in more than one language, in any engine. Use when choosing a game's languages, when words first go on screen, when adding or fixing a translation, or when text shows as boxes, is cut off or runs the wrong way."
---

# Make a game speak more languages

The cheap part is being ready. The costly part is translating. So get ready on the first day, and translate late, when the words have stopped changing.

## 1. Find the languages

Read `answers.gameLanguages` in `game/journey.json`. It is a list of language tags such as `["en", "ja", "ar"]`. The first is the language the game is written in.

- **Empty or missing:** the person has not decided. Build it ready (step 2) in the language they write to you in. Report that the choice is still open. Do not pick languages for them.
- **Asked for advice:** suggest by who the game is for, where it will be sold and how many words it has. Give one pick and the reason. Look up current player numbers and name the source and month; never quote them from memory.
- **Few words** (puzzle, arcade): many languages cost little. **Many words** (story, role-playing): each language is a large job, so start with one or two.

There are three sizes of support. Say which one a language gets: **store page only**, **all text**, or **text and voices**. A store page may promise only what the game itself does.

Open [languages](references/languages.md) for what each language needs. Arabic, Hebrew, Chinese, Japanese, Korean and Thai change which fonts and which text tool will work, so check them **before** the engine and the look are final.

## 2. Get ready on the first day

Do this even for a game in one language.

1. **Keep every word a player sees in language files**, one entry per message, each with a steady name such as `menu.start`. Code, scenes and pictures hold the name, never the words.
2. **Write whole sentences.** Never glue pieces together: other languages use another word order. Use named blanks: `{player} found {item}`.
3. **Let the engine pick the plural form.** English has two forms, Russian four and Arabic six. Never write `if count == 1`.
4. **Use no words inside pictures.** If one must have them, keep one picture per language.
5. **Leave room.** A label of ten letters or fewer can need two to three times the space ([W3C, with IBM's table](https://www.w3.org/International/articles/article-text-size)). Let boxes grow and lines wrap.
6. **Add a note for each unclear message:** who says it, to whom, where it shows, and the most letters that fit.
7. **Add a language setting** the player can open without reading the current language. Name each language in itself: `日本語`, not `Japanese`. Start in the player's own language when the game has it, else in the main one. Remember their choice.
8. **Format dates, numbers and lists** with the engine's language tools.
9. **Save names, not words.** A save file holds `item.sword`, so an old save still works in another language.

Use the engine's own language system before any plugin or your own code. Open [engines](references/engines.md) and read only the row for this engine.

## 3. Test with a made-up language

Before paying for any translation, run the game in a made-up language: `[Šţåŕţ ĝåɱé ~~~]`.
- Text without brackets is still typed into the code.
- A missing end bracket means the box is too small.
- A box or blank in place of a letter means the font lacks it.

Some engines have this built in. For JSON and CSV files, the checker makes one:

```sh
node scripts/check-languages.mjs --pseudo <out folder> <language files>
```

If the list has a right-to-left language, also run one screen with real text in it.

## 4. Translate late

Wait until the words of that part are approved. Then open [translating](references/translating.md). In short: write a word list first, translate with the notes in view, and say clearly who checked it.

A translation made by AI is a **draft** until a person who reads that language has played it. Never call it finished, and never tell the person it is perfect. Ask before any paid translation or voice job, with the likely cost.

## 5. Check

Run the checker in this skill's folder on every change to the words. It needs Node 20 or newer and nothing else:

```sh
node scripts/check-languages.mjs --main en <folder or files>
```

It reads one JSON or PO file per language, or a CSV with one column per language. It fails on a missing message, a broken blank, a lost style tag or a missing plural form. It lists very long lines and lines that match the original for a person to look at. For another file type, use the engine's own export, or check the same things by hand and say so.

It cannot tell if a translation is **good**. So also, for each language:
1. Start the game in that language from a clean install.
2. Take pictures of the menu, the settings, the longest line of talk, a number with a plural, and the shop or score screen.
3. Look at each picture for boxes, cut-off words, overlaps and text running the wrong way.
4. Switch language during play and load an old save.

Report each language as one of: **ready to translate**, **draft (AI, not checked by a reader)**, **checked by a reader**, or **not tested**.
