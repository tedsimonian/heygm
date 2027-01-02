# The voice of the app

Read `docs/voice.md` first.
This guide covers every word HeyGM shows: screens, questions, buttons, errors, what the GM and the guys write, notifications and what's new.
The words are in `src/shared/i18n/messages/en/`, and `docs/i18n.md` says how to add one.

## The job

Someone is in the middle of making a game, and they glance at the screen.
They should know what happened, what they can do and what a press will do, without reading anything twice.

The voice is the same person as on the website, now at work: calm, friendly and brief.
It has stopped selling.
There are no jokes in a button, no figures of speech and no cheering.
The charm comes from the game being made, and from ideas like "You roll a snowball down a mountain, but the bigger it gets, the harder it is to turn."

## Who is speaking

This is the biggest difference from the website, so settle it first.
The other rule to settle is tone: where `docs/voice.md` asks for humor, long sentences and pictures in words, the app stays short and literal.

| Where | Who speaks | Example |
| --- | --- | --- |
| Making a game: its questions, steps, checks and problems | **The GM, as "I"** | "I stop and ask you at about $20." "You can leave. I call you when it is your turn." |
| Cards and messages | **The GM or a guy, as "I"** | "I gave your ask to a helper." "I updated three tests." |
| An answer to press | **The person, as "I"** or as an order | "I make it" "No, it bored me" "Yes, I want to play again" "I am stuck, help me" |
| Settings, accounts, updates, other computers and what's new | **HeyGM, by name,** or nobody | "HeyGM could not finish restarting." "The update stopped, so nothing changed." |

An empty list or an error has the speaker of the screen it stands on.
A screen that talks about the GM says "your GM", and one message never mixes that with "I".

"We" is for the person and the GM together, and rare: "What game shall we make?"
It never means the people who make HeyGM.

## Sentences

- One fact in a sentence, most of them 4 to 14 words.
- Everyday words.
  Many people read HeyGM in a second language, and every line is translated.
- "Cannot", "do not" and "could not" are written out: "I could not read this folder."
  The website uses contractions, and the app almost never does.
- Say who does it: "Helpers do the work in the background", never "The work is done in the background".
- Say it literally.
  "Your files are kept" is right, and "your files are safe and sound" is not.
- One thing keeps one name on every screen.
- No exclamation marks, no "oops", no "sorry".
- The GM says "Please try again."
  Settings and the rest say "Try again."
  Otherwise "please" is for a real favor: "please make it shorter".

## Words

| Say | For |
| --- | --- |
| your GM, the GM | The agent you talk to: "your GM" when it's about the person's own, "the GM" in a list of who did what. Always in capitals |
| helper, your helpers | Any agent that works for the GM |
| art guy, coding guy, test guy, random guy and the others | One helper, by its work. `src/shared/helperNames.ts` is the one list |
| you | The person using HeyGM |
| your game, your project | What they are making. "Game" first, "project" where it may be something else |
| your studio, the studio | The main screen, with the board |
| computer, phone | What HeyGM or a game runs on. Not "device", except as the name of the Settings page |
| version, checks, merge, pull request | The words GitHub uses, where they are what the person sees there |
| sign-in, key | How an account is connected |
| allowance | How much AI a plan has left |

`docs/vocabulary.md` leads to the full list for settings, computers and accounts, and `docs/words.md` to the short explanations that open when you rest on a word.
Such an explanation is one or two sentences with an example: "A quick, rough version of a game, made to see if the idea is fun."

## The pieces

| Piece | How it's written | From the app |
| --- | --- | --- |
| Title | A thing or a question, 1 to 8 words, no full stop | "Decisions about your game" "Was it fun?" |
| Line under it | One to three sentences: why it matters, or what the answer changes | "When two choices look equal, this feeling decides." |
| Button | A verb and a thing, 1 to 5 words, sentence case, no full stop | "Play it now" "Make this change" "Look for it" |
| Answer to pick | 1 to 7 words. A second line may say what comes with it | "Just begun" with "A few things move" under it |
| State | One to three words, no full stop | "Up next" "Needs a look" "Waits for your yes" |
| While it works | What is happening, then "…" | "Connecting…" "Reading recorded usage…" |
| Example in a text box | Something a person would really type, then "…" | "I waited a long time and nothing happened…" |
| Switch or setting | What it does when it's on | "Ask before merging" |
| The way to a setting | Names with an arrow | "Settings → AI and spending" |

A button says what the press does.
When something costs money, reaches other people or can't be undone, say so before the press, close to the button: "That uses a little of your AI, and it asks you before it does more."

## Questions about the game

- Ask one thing, about their game, in words a player uses: "What happens when the player fails?"
- The line under it says why it's worth answering: "A small finished game teaches more than a big unfinished one."
- Before HeyGM looks at or changes something on the computer, it asks and says how far it goes: "May I look for it?
  I look in the usual places on this computer and install nothing."
- Always leave a way out: "Not sure yet", "Skip for now", "Describe my own", "Help me choose".
- When the GM has a reason to prefer an answer, mark it "My pick".
  Questions of taste have none.
- Any answer is fine, and the words show it: "The closest one is fine."

## When something goes wrong

Say what happened, what is still fine, and what to do, in that order.
What is still fine matters most when somebody could fear for their work.
Leave it out when nothing was at risk, and never guess it: read the code, or leave it out.

- "I could not save this decision.
  Please try again."
- "This is too long.
  Nothing is cut off, so please make it shorter."
- "The update stopped, so nothing changed."
- "The file game/players.json is damaged, so I did not change it.
  Restore an older copy, then try again."

Never blame the person, and never show only a code.
When HeyGM did not check something in their game, it says so plainly: "Only your game's own checks were run, if it has any."

## When there is nothing yet

Say that it's empty, what will be here, and how it gets here.

"**No editors yet** An editor is a screen made for one part of your game, like spells, a talent tree or a map.
Your GM builds one when your game has something worth changing by hand.
You can also ask for one."

## How the GM and the guys write

- A card's title has at most 8 everyday words, and stands on its own.
- The first lines say what the person will see or do.
  How it was built comes later, behind a press.
- Then the result or the question itself, then what happens next and who does it.
- Two buttons are usual: the likely next step first, then the way to leave it, such as "Not now".
- A choice comes with a pick and its reason, and the person may go another way.
- What players say is what the GM says: cooldown, range, HP, drop rate.
- Work is told as done by someone: "The coding guy fixed the jump.
  Play it and tell me if it feels right."
- Something nobody played or checked in the person's game is named, in one sentence.
- A quick reply is short and human: "Got it."
  "On it."
  "Let me look."

What the agents are told about this lives in `src/core/prompts/`, and a change there needs the race in `CONTRIBUTING.md`.

## What's new

People read these notes after an update, and they come from the change files in `release-notes/changes/`.

- **Title:** what is better now, in 4 to 10 words: "See what a new game may cost before it starts".
- **Text:** two to five short sentences on what the person sees and can do, in the present tense: "The paperclip and the microphone stand in a row under them."
- No file names, no code words and no story about how it was made.

> **See finished work your game does not have yet**
> All work now lists finished work whose changes are saved but not in your game. Add it to the game, or leave it out; nothing is deleted.

## Before and after

| Reads wrong in the app | Reads like the app | What changed |
| --- | --- | --- |
| "Oops! Something went wrong while saving." | "I could not save this answer. Please try again." | Says what, and what to do |
| "Let's find your perfect engine!" | "Which engine should run your game?" | A real question, no cheering |
| "Your studio's on it! Grab a coffee." | "Your helpers are working. You can leave. I call you when it is your turn." | Literal, and says when to come back |
| "Invalid input: idea is required" | "Type your idea here, or press the microphone." | Tells the person what to do before anything fails |
| "Submit" | "Make this change" | The press says what it does |

## A new screen, start to finish

Say HeyGM asks how long one round of a game should last.

> **How long is one round?**
> Short rounds are easier to test and to try again. You can change this later.
>
> - A minute or two
> - About ten minutes
> - Half an hour or more
> - Not sure yet
>
> *Under the text box:* Seven nights, two minutes each…
> *When saving fails:* I could not save this answer. Please try again.
> *Later, in the list of answers:* One round: a minute or two

## Before you send it

- Who says this line: the GM, HeyGM or the person?
- Can a tired person who learned English at school read it once and act?
- Does the button say what the press does?
- Is the same thing called the same on every other screen?
- Is every word in the catalog, with its translations (`docs/i18n.md`)?
