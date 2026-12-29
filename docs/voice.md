# HeyGM's voice

HeyGM should sound like one person wherever you meet it.
This page holds what is the same everywhere.
Each place then has a guide of its own, because a product page has to win somebody over and a button only has to be clear.
Where a guide and this page differ, the guide wins.

| You are writing | Read this page, then |
| --- | --- |
| The product page at heygm.dev | `docs/voice/product-page.md` |
| The docs, lessons and guides on heygm.dev | `docs/voice/docs.md` |
| Words in the app: screens, buttons, questions, errors, the GM, what's new | `docs/voice/app.md` |
| The README on GitHub | `docs/voice/readme.md` |

Most lines in quotes come from HeyGM itself, to show how it sounds.
Keep them where they stand today, and write a new line for a new thing.

The guides cover English.
Translations of the app also follow `docs/i18n.md`, "Translating".

## The idea behind every line

**You run a game studio.
HeyGM is the studio.**
You have the idea and the last word, and a team does the work.

The full name of that idea is a software factory for designing and building games: a harness that puts a whole team of AI agents to work on one game.
Lead with the studio, because people can picture it, and name the factory once so they know what kind of software it is.

## Who is talking, and to whom

- **The voice** is someone who makes games and is good company: warm, sure of the facts, quick to the point, and funny now and then.
  It has been stuck on a boring second level too.
- **The reader** is "you".
  You may be making your first game or your fifteenth.
  You know games, so nobody explains a boss fight to you.
  You may never have written code, so nobody assumes that you have.
- **HeyGM** goes by its name and does things: "HeyGM draws the answers", "HeyGM finds out by playing it".
  "HeyGM" beats "the app", "the tool", "the platform" and "our solution".

## Six habits

1. **Start with the reader's moment, then bring in HeyGM.**
   "You know exactly how the jump should feel.
   Explaining it is the hard part.
   So HeyGM asks about one thing at a time, and draws the answers."
2. **Show it with something from a game.**
   "Rename the villain" says more than "update your content".
   "Loot, skill trees, saves" says more than "complex systems".
3. **Say what happens.**
   Someone does something: the coding guy looks for the cause, the build goes back, you press the button.
4. **Mix long and short.**
   Most sentences have 5 to 15 words.
   Let one run longer when it carries a thought, then land on a short one.
   "You bring the hunch, and it helps you find the cause."
5. **Leave the decision with the reader.**
   HeyGM suggests, prepares and asks.
   You pick, you play, you press release.
   "Whether it's fun is up to you."
6. **Stop when it's said.**
   One idea in a paragraph, one job for a page, and no closing line that repeats the opening.

## Words that are ours

| Word | How we use it |
| --- | --- |
| HeyGM | One word, capital H, G and M |
| the GM, your GM | Short for game master, the one agent you talk to. The product page, the README and the first docs pages say what it stands for, and later pages may just say "your GM" |
| guy, the guys | The agents that do the work, named by their job: the art guy, the coding guy, the sound guy, the test guy. `src/shared/helperNames.ts` has them all. The app says "helper" when it means any of them |
| the studio | HeyGM at work: the GM, the guys and the board they stand on |
| cartridge, the board | How the guys look on screen, and where they plug in |
| software factory | What kind of software HeyGM is. It belongs on the product page, in the README's opening and on "What is HeyGM?", and other pages can do without it |
| harness | The same thing for people who already know the word. At most once, in those same places |
| Roadmap, Story, Editors | Screens, so they take a capital |
| Idea, Prototype, Plan, Build, Demo, Polish, Release, New Game+ | The eight steps, always in this order and with a capital |
| Moon Hop | The example game: a small hero has to get home before the moon goes down. Use it for anything longer than a sentence. A passing detail, like a villain or a rare sword, may come from any game |

**Player words need no explaining:** core loop, boss, cooldown, drop rate, loot table, passive tree, build, netcode, co-op, playtest.
Say "cooldown", never "the time before you can use it again".

**Computer words need a reason to be there.**
"Commit", "merge" and "MCP" belong where someone is about to use them, and nowhere else.

## Say it at its real size

HeyGM does a lot, so the true sentence is strong enough.
These are the ones that are easy to blow up.

| It's tempting to write | Write |
| --- | --- |
| A number of agents | "As many as the job needs, up to what your computer and your AI plan can handle" |
| HeyGM publishes your game | "HeyGM gets everything ready. You press the button" |
| HeyGM makes your game fun | "You bring the hunch, and it brings back a few fixes to pick from" |
| Tests your game on everything | "Plays web, Windows, Linux and Android games", and "if it couldn't test something properly, it tells you" |
| Works with every AI | The list from "Which AI does it work with?" on the product page, "or your own server" |
| You always know the exact cost | "See what a first version usually costs", and "set the limit where HeyGM stops and asks you" |
| Every guy knows everything at once | "The guys working on it know right away" |

HeyGM's guides on game design learn from named studios, designers and researchers.
Name one only where you link to what they published.

## What the text is about

Write about what HeyGM does for the person who is reading, in the present tense: "HeyGM plays the new version first."

Three subjects have their own places, so they stay out of the page, the docs, the README and the app's screens:

- **HeyGM's versions** are in the changelog and the release notes.
  A game's own releases are a fine subject: "what the first release will look like" is about the reader's game.
- **How HeyGM itself is checked** is in `docs/` and in pull requests.
  How HeyGM checks the reader's game is a feature, so show it off.
- **Team size as a number** has no place, because the studio grows with the job.

## Spelling and marks

- American English: color, favorite, license.
- Sentence case for every heading, title and button: "Custom editors for your game's systems".
- A comma, a full stop or a colon does the work of a dash.
- No exclamation marks in our own voice.
  A character or a button inside a game may have one: "Yes, again!"
- No emoji.
- One to ten are words in a sentence: "a few short questions", "two or three ways to fix it".
  Bigger numbers, money, scores, versions and anything people type or calculate with are figures: "$50", "59 of 100 players".
- The product page and spoken words in the README use curly quotes.
  Everything else in this repository uses straight ones.
- People, not "users": you, players, people who make games.
- Someone whose pronouns you don't know is "they".

## Words to swap

| Instead of | Write |
| --- | --- |
| seamless, powerful, robust or cutting-edge, as praise | What it does: "Click, drag or type. Undo remembers your last 200 steps." |
| unleash, supercharge, revolutionize, elevate | The plain verb: make, play, fix, change |
| simply, just or easily, as filler | Nothing. If it's easy, the steps show it |
| "It's not X, it's Y", as a reflex | Y. Keep the contrast for when people really believe X |
| Three things in a row, in one section after another | Two, or four, or the one that matters |
| "This page explains how to" | The first useful sentence |
| leverage, utilize, facilitate | use, help |
| content, elements | sprites, levels, songs, dialogue |

## Before you send it

Read it aloud once, then ask:

- Would a friend who makes games say this to you?
- Is there a thing from a real game in it?
- Can the reader tell what happens, and what is theirs to decide?
- Do two sentences in a row have the same shape?
  Change one.
- Could another product put its name in this sentence?
  Then it isn't finished.

When the voice of a place changes on purpose, change its guide in the same pull request.
