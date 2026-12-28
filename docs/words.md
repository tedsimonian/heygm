# HeyGM's own words

A new person does not know what an art guy, a working copy or an allowance is.
So the window draws a thin line under HeyGM's own words wherever it says them, the GM's messages included.
Resting the pointer on such a word opens a small card that says what it is; a press opens it at once.
The look and the card are the ones Story uses for its names (`docs/story.md`, "Story words").

## The one list

`src/shared/heygmWords.ts` is the one list of words, and the messages `word<Id>Forms` and `word<Id>Text` hold what a person reads.

- The text is one or two short sentences a person new to games and AI understands, with an example where one helps.
- The forms are every way the language writes the word, separated by `|`; the first is the name the card shows.
  A small letter also matches a capital, and a capital matches only itself.
  So a language whose everyday word is HeyGM's only as a title lists the title alone: Spanish `Cuidado` is the rigor of a task, and `con cuidado` is not.
- `settingsOnly` marks a word a game has too, such as a token, a skill or a model.
  It is underlined only in Settings, where it can only mean HeyGM's.
- An ordinary verb is no word here, even where HeyGM uses it as a name: "checks" is in half the sentences of Settings.
- "Engine" is underlined everywhere, because starting a game asks for one, so a racing game's engine is underlined too.

To add a word, add its row and its two messages in every language, using the word the catalog already uses for it.
`src/shared/heygmWords.test.ts` checks that each form of each word in each language finds that word alone.

## Where a word is underlined

`src/renderer/src/words/wordsOnScreen.ts` reads the text already on screen and draws the lines with a CSS Custom Highlight, so no screen has code for it.
The markup, copying, selecting and what assistive technology reads stay as they are.
The line is dotted, because a solid line is a link; Story's names have the same dots.
`FRAME_WORDS_SCRIPT` (`src/shared/plugins/frameWordsScript.ts`) does the same inside a card's page and a panel, with the words the window sends it.
A page whose host sends none, such as a shared card's public page or a phone's, underlines nothing.

- Each word is underlined once in each place: a message, a card, a Settings page, a dialog, or the rest of the window.
- A button, a link, a choice, a field and code are left alone, because their words say what a press does.
  The one exception is the GM's line above the message box, which is a button and still text to read.
- What the person wrote is left alone, and so is the Story screen, where the story's own names have the line.
- The card overlay's own window underlines nothing.

Nothing is asked of a model: words are found by matching text as it is drawn, so the lines cost no tokens.

## The word list

`words.open` (HeyGM words, in command search) opens the list of every word with its meaning, to search and to read by keyboard.
Every word's card leads there too, open at that word.
Its switch turns the lines off, and this window keeps the choice.

## More than one list

`src/shared/wordMatch.ts` knows no word: it takes a pattern and the ids its groups stand for.
Only HeyGM's list uses it today.
A story's names in the conversation would bring a pattern of their own and be read first, so a story's name wins over HeyGM's word.
