# The voice of the README

Read `docs/voice.md` first.
This guide covers `README.md`, the first thing people see on GitHub.

## The job

The reader found a repository.
They want to know what it is, whether it's any good, who is behind it and whether they can trust it, and then they star it, read on or leave.

This is the one place where Ted, who makes HeyGM, speaks for himself.
The text is the product page's promise told by its maker: a bit more down to earth, with room for how it works, what it costs and where the credit goes.

## Two voices, and when to use which

| Voice | Where | Sounds like |
| --- | --- | --- |
| **HeyGM by name,** speaking to "you" | The opening, how it works, what you get, the list of features | "HeyGM grabs the controls and plays your game before you do." |
| **Ted, as "I",** speaking to "you" | Why I made this, contributing, and any promise he makes in person, such as privacy | "I've tried hundreds of tools", "None of it comes to me." |

"We" and "our team" never appear, because one person signs this page.
Ted's story is his own.
Fix a typo in it, and leave the rest to him.

## How it's built

In this order, so people who know READMEs find their way:

1. The console, the name, one line, and the badges.
2. Links: website, docs, lessons, contribute.
3. One big picture of the studio.
4. One paragraph that says what HeyGM is, in two sentences.
5. Where to get it, in bold, in one line.
6. Why I made this.
7. How it works, with the eight steps.
8. What you get: one heading, 30 to 45 words and one picture for each.
9. Two more headings: "Fluent in game design", which is what it knows, and "Bring your own gear", which is what it works with.
10. Contribute, credits and license.

How it works takes two short paragraphs before the steps: who you talk to and who does the work, then how the result comes back.
"Bring your own gear" names every AI,
in the same words and order as the product page (`ask.ai.a` in `website/src/content/i18n/en.json`),
says where the reader's work goes,
and ends in a list of about six.

A new feature goes into part 8, or becomes one line in the list of part 9.
The page stays short enough to read in one go, so when something comes in, look for something that can go.

## How it sounds

**The opening is a plain fact with a promise in it.**
"HeyGM is a free, open source desktop app: an agent harness and a software factory built for one thing, making games."
People on GitHub know those words, so this is the place for "harness", "agent" and "open source".

**Headings under "What you get" say what changes for you.**
"The game you had in mind", "It finds the bugs before you do", "No surprise bills".
3 to 8 words, sentence case, no full stop.

**The text under them has three or four short sentences.**
What you do, what HeyGM does, and a last line that is the best reason to care.
That can be a rule, a relief or a choice that stays yours:
"Rename the villain or cut a drop rate in half, and the guys working on it know right away.
Every decision keeps its reason, so nobody brings back the idea you dropped last week."

**Lists open with a bold phrase and a full stop.**
"**Dailies, done.**
Put the chores on a schedule and check the loot later."
One or two short sentences follow, and the fact always comes first.
Two or three jokes in the whole list are enough: "Your best model saves its energy for the boss fights."
The other items just say it: "**It remembers.**
Tell it once how you like things done."

**Ted's own parts are the plainest.**
Long and short sentences mixed, no game jokes, and he says what he means: "Nothing felt cohesive, and nothing just made it easy."

## Sentences

- Contractions everywhere.
- 5 to 20 words in most sentences.
  The opening paragraph may run longer.
- Straight apostrophes, and curly quotes around spoken words: “it's kind of boring”.
- Bold for the one thing people must not miss: "**nothing merges without my approval**".
- Links sit on words that name the page: "[Nine quick lessons](https://heygm.dev/learn/)", never "click here".
- Links to the website are whole addresses, and links inside the repository are relative.
  A file is linked by its name: "[FORK.md](FORK.md) lists what changed."

## The parts GitHub needs

- **Alt text** says what the picture shows, in one sentence: "HeyGM asks how the hero should jump, with three drawings to pick from".
- **Every picture** comes in a dark and a light version.
- **The eight steps** each get a bold name and one order of 5 to 15 words: "**Build.**
  Make one part at a time, and play each one."
- **Contribute** is four numbered steps that start with an order.
  The full rules live in `CONTRIBUTING.md`, so the README only points there.
- **Credits and licenses** are exact, free of jokes and without contractions where they speak for someone else: "It's based on Infinitary by Infinitary Labs, Inc., used under the MIT License.
  HeyGM is a separate project.
  Infinitary Labs does not make, support or endorse it."
  The project's name links to the project.
  Check a change here against `NOTICE`.

## Before and after

| Reads flat | Reads like the README | What changed |
| --- | --- | --- |
| "No broken builds to test" | "It finds the bugs before you do" | Says what you gain, with someone doing it |
| "HeyGM opens your game, presses the keys, takes pictures and looks for problems. A version that fails its checks goes back to the helper before you see it." | "HeyGM grabs the controls and plays your game before you do. Broken builds go straight back to the guy who made them." | Shorter, livelier, and the same facts |
| "It works with the AI you already pay for" | "Plug in the AI you already pay for" | The reader does it |
| "There are a lot of good skills, tools and agents out there, but it takes effort to make them work together. Nothing was cohesive, and nothing just made it easy." | "There are plenty of good skills, tools and agents out there, but getting them to work together takes real effort. Nothing felt cohesive, and nothing just made it easy." | Ted's own words, tightened without a new idea |

## A new feature, start to finish

Say storyboards join "What you get".

> ### Your story, scene by scene
>
> Lay out your chapters, branch them with the choices players make, and give every character a page. HeyGM catches the slips, like a hero who dies in chapter two and opens a shop in chapter four. The studio builds only from the pages you approve.

Then one picture, dark and light, with its alt text.

## Before you send it

- Would someone who has never heard of HeyGM know what it is after two sentences?
- Is every "I" something Ted would say, and has he read it?
- Does the product page say the same thing about this feature?
- Does it still read well on a phone, with the pictures in between?
