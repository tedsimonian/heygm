# A game's story

Each project keeps one story: who is in the game, where it happens, what they hide, and the scenes in order.
The person writes and approves it, AI may suggest, and everyone who builds the game reads only what the person approved.

## Pages

A page has a kind: rules, character, place, group, item, term, lore, secret, scene, cast or note (`STORY_PAGE_KINDS`, `src/shared/story/types.ts`).
A character also holds what they want most and what stands in the way, and a place holds what is different there from our world.
Every page holds a name, other names, text, what must stay true and connections to other pages, each with the person's own words for how they are connected.
What must stay true is a short list of statements, each true or only believed by people in the story, so a helper never states a rumor as the truth.
A character, place, group, item, term or lore page holds things a player can find, and each one hints at a secret, is wrong about it, or stands on its own.
A secret names the scene where the player learns it, when a scene tells it.
A character or group holds lines, each with what must be so for it to be said.
A cast holds the parts and rules the game makes strangers from.
A scene holds what happens, its steps, its script, when it plays, what playing it changes, and choices.
A choice names the scene it leads to, when it is offered, what it changes, and how the game shows it noticed.
A note is the person's alone: no model and no helper ever reads it.

A scene also says what it leads to: what is so once it has happened, which is the bridge to the next scene or chapter.

The outline holds the parts the game uses,
the chapters with their scenes in order,
and what the game remembers:
numbers,
yes-or-no values and one-of-a-list values that conditions read and effects change.

A chapter may be marked as the end, and every new chapter comes before it.

## Parts

"How does your game tell its story?"
(`src/renderer/src/story/Start.tsx`) offers chapters, a world to explore, words on things, a mix, no story at all, or a text the person already has.
Each answer switches on the parts that fit, and the person can switch each one on or off then and later, under Change parts.
The parts are chapters, quests, lore to find, lines, item words, people and places (`STORY_PARTS`, `src/shared/story/types.ts`).
No part is ever needed, and a part switched off keeps its words and shows them again when it is switched on.
"My game needs no story" saves an empty list, so the screen does not ask again.
Until somebody picks, `storyParts` (`src/shared/story/parts.ts`) shows the parts the story already uses, so a story from before there were parts opens whole.
The GM can pick them with the `story` tool's `tells`, and only while the person has not.

"Paste my text" reads a text with no model: it splits the text at its chapter headings (`src/shared/story/script.ts`), offers the names it finds, and makes nothing until the person says so.

## Starting

After the parts, the person begins anywhere: with the beginning, the middle or the end, or with a person, a place or a piece of lore.
One question stands on the screen at a time, each with examples to press and a way to skip it (`src/renderer/src/story/Ask.tsx`), and the sheet beside it fills as they answer.
Enough for now keeps what is there, and an answer that names somebody new makes a page for them.

## The screen

The Story screen (`src/renderer/src/story/StoryScreen.tsx`) has four views: Plan, Write, Read and In your game.
Write and Read show only for a game where something happens in order, which is one with chapters or quests.

### Colors

Each kind of thing has one color and one small mark, the same on every view (`Kind.tsx`, `story.css`):
what happens is blue with a bolt,
people and what they say are violet with a person,
places are teal with a house,
lore is pink with a page,
and items are orange with a gem.
They are all made from the theme's own tokens, so they follow every theme.
The words always say the kind too, and the lights keep their own meaning: how far a piece is.
Yellow stays for the one main button, and mint for what is chosen or done.
Rules, words and notes are none of the five and stay plain.

### Plan

With chapters on, one line runs from Chapter 1 to The end (`src/renderer/src/story/StoryLine.tsx`).
Each chapter shows what happens in it, in order, and the words between two chapters say what the first leads to.
The line is green as far as the story holds together from the beginning, which is as far as each chapter has something in it that leads on (`heldTogether`, `src/shared/story/parts.ts`).
What happens outside the chapters stands under Quests, since players meet it in any order.
Every other part has a shelf of cards below.

"What comes next?" asks up to three questions made from the person's own words, the most useful first (`src/renderer/src/story/nexts.ts`).

A card opens its short form beside the plan, with the few things its kind needs and a way to the whole page.
More tools holds Things to find, Made-up people, the one-page story, Every page, and chapters and values.

### Write

One scene is open at a time, with the scenes in order on one side and who and where it is about on the other (`src/renderer/src/story/WriteDesk.tsx`).
Earlier and Later move a scene, and at a chapter's edge it crosses into the chapter beside it (`movedScene`, `src/renderer/src/story/sceneMoves.ts`).

### Read

The story as a book, from the first chapter to the end, with its names as links (`src/renderer/src/story/ReadBook.tsx`).
An empty stop says so and offers to fill it.

### In your game

Each piece of the story stands at one of five stages: an idea, ready, asked for, being built, or in the game (`storyStage`, `src/shared/story/parts.ts`).
"Put it in your game" approves the piece with who and where it is about,
says so beside the button,
and asks the GM at once,
with the words themselves in the message (`gm:story:pages:build`,
`putInGame` in `src/renderer/src/story/desk.ts`).
A helper says where its work put a page with the `story` tool's `placed`: the place in a few plain words, which lines, and a picture from the game's own files.
It counts as being built until that task's work lands, and a dropped task's places are not shown.
Once the work on a piece was dropped and no task is at it any more, its button comes back (`cameToNothing` in `src/core/story/storyService.ts`);
until then the piece offers to ask the GM again, who may have answered without starting any work.
When the page is approved again later, the piece says that the game still has the older words.

### A page

A page opens to be read, with story names as links and, for a scene, the player's choices or the scene that follows as buttons.
Under the words are Approve, Edit the words, Help me write and More; More holds the clash check, what the game remembers, where the page is named, what was made with it, and taking it out.
A page with no words yet opens ready to be written.
Every page lists all of them, a few of each kind and a button for the rest, and a page of any kind is made there.
Find, in the top bar, opens any page by its name.

Escape goes back one place, and from the first one to Home.
What was just added, approved, taken out or put back takes the keyboard's place.

## More tools

### The one-page story

It is one page for the whole story (`main` in the outline).
Beside its words stand what must stay true, what belongs in the game, and what the page is connected to.

"Find them in my words" sends the page to the writing model once, and the screen names the model beside the button.
It answers with statements that must stay true and with sentences that belong on another page as something to find.
Each waits as a suggestion of its own: Keep or Add it puts it in the draft, and Not this puts it away.
A sentence for another page counts only when it stands on this page word for word.
A person can also write a statement of their own.

A connection fills itself in when two names stand in one sentence, and shows that sentence as the reason (`togetherIn`, `src/shared/story/card.ts`).
A person can add one in their own words.

### Things to find

What really happened lists the secrets, and each counts the pieces that hint at it; a piece that is wrong does not count.
Pressing a secret shows only its pieces.
A new piece goes on a page the story has, or on a new one of the kind picked.
The words live here; a game's numbers stay in its own files.

### Lines

Each speaker has lines, and each line has whens: yes-or-no values the game remembers.
A line is said only when all its whens are so, and among those the line with the most wins (`linesNow`, `src/shared/story/lines.ts`).
When several fit equally well, the game says any of them, and Try it shows which line is said for the whens ticked, or that nothing is said.
Add a when can make a new one, which joins what the game remembers.

### Made-up people

A cast has parts, such as Home and Job, and each part has choices with a slider for how often it comes.
Rules say that two choices come only together, never together, or that only one person has a choice, and a switch turns each one off (`makeStrangers`, `src/shared/story/cast.ts`).
Making people uses no model and costs nothing.
Keep this person makes a character page, and that person counts for the rules and is not made again.
A helper reads the approved parts and rules, so the game makes people the same way.

## Story words

Text on a page is searched for the names and other names of the other pages (`findMentions`,
`src/shared/story/mentions.ts`),
and each one found gets a dotted line where it stands,
as a button while the page is read.
Pointing at one opens its card: what the page is, its opening words, the first scene that names it, and the pages it is connected to, from both ends.
Show more adds the whole text, what must stay true and every page that names it.
Every name on the card goes to its page, and so does Ctrl+click, or ⌘click, on the word.
The first scene is the first in the order of the chapters, never in the order pages were made; a secret names the scene that tells it instead (`storyCards`, `src/shared/story/card.ts`).
A name of two words is found in any case and with one or two letters off.
A word one or two letters off gets a double line, never a wavy one, which is the computer's own spelling check, and its card offers to fix the spelling.
Capitals inside a sentence with no page get a dashed line (`unknownNames`), and the card offers to make a page of a kind or to say it is not a name, which keeps that word quiet from then on.
In German, which writes every noun with a capital, only a script's speakers are found this way.
Under each field, the double and dashed words also stand as buttons, so the keyboard reaches them.
While the page is read, Tab reaches each name and Enter opens its card; Escape closes the card and gives focus back.
Cards read the drafts, since only the person sees them.
`NamedTextArea` (`src/renderer/src/story/StoryNames.tsx`) draws the underlines on a clear copy of the words over the field, so what is typed stays the field's own.
Every field that holds story text is one.

## Approving

A page has a draft and, once approved, numbered versions.
The window saves the draft as it is typed: when typing rests, at least every 2.5 seconds while it goes on, and once more when the window closes or HeyGM quits (`src/main/lastWords.ts`).
Only Approve on the Story screen makes a version, and it names the draft's revision, so words the person has not seen are never approved.
A page that holds only a name has nothing to follow, so Approve waits until it says something.
"Put it in your game" also approves: the window names each page it approves beside the button, and `StoryService.build` approves all of them at the revisions shown, or none.
Editing an approved page leaves its last version in force until the person approves again.
No tool, GM action or model answer can approve; `StoryService.approve` and `StoryService.build` have the window's channels as their only callers.
The outline has no approval of its own: chapters and values hold no story text, and a helper sees only the scenes in it that are approved.
Taking a page out keeps its row and its versions, and Undo puts it back whole.

## What a helper reads

The `story` tool (`src/core/story/storyTool.ts`) reads, searches, checks and suggests over the approved pages, and keeps where a helper put them in the game.
A helper on the GM's computer reads its own project's story; the GM names the project.
A helper on another computer does not hold the tool.
A helper's brief gets one line when its project has approved pages, telling it to read what it touches first and to check its words when it is done and to say where it put them.
The GM reads in a project's row that its story has approved pages and how to read them, since the game's files do not hold it.

One answer (`storyPack`, `src/shared/story/pack.ts`) holds the rules, the pages asked for in full, the facts of the pages they touch, and the names of the rest.
It holds the needed part and not the whole story, since a model given a whole long story misses more of it, and names what it left out.
With a scene, it adds what can be true as that scene starts, followed over every path of choices (`src/shared/story/path.ts`), and marks each secret the player does not know yet.

Each read by a task is recorded with the page's version.
When a page is approved again, the Story screen names the tasks made with the older version.

A suggestion changes a page or adds one.
A new page of a name that already waits for the person is refused, so there is no second one; a private note is never spoken of.
It waits on the page, and Use it puts it in the draft, where the person can still change it before approving.
Lists only ever grow by a suggestion, so using one never drops the person's own facts.

## The writing model

Settings → Intelligence, "Story writing model", picks any connected model that can write, listed under the company its account is with.
With no pick, HeyGM uses the strongest slotted model below the costliest slot.

"Pick by a blind test", there and under Help me write, lets the person judge with their own eyes (`src/renderer/src/story/Taste.tsx`).
They say what moment to write and tick two to four connected models, and each writes that moment once with the pages it touches, a page still waiting for approval marked as a draft.
The texts come back in a random order, with no name in the window's text or labels until the person picks one; the pick becomes the writing model.
A model that gives no text is named as missing, never replaced by another, and one text alone is not shown, since there is nothing to compare it with.
A wish typed in Help me write starts the test,
and both boxes keep their words,
also while the window is closed (`typed.ts`);
leaving the test goes back to where it was opened,
Help me write or Settings.

A picked model that is not connected is never replaced by another, since the voice is what was picked: the Story screen says so and asks for nothing.

Help me write sends the page, the page the story is told on, the pages it touches and the person's words, and the answer becomes a suggestion.
A page touches the ones it links to or names and the ones that link to it or name it, and the person's words count as the page's.
Only this model also reads pages nobody approved yet, each marked as a draft; a private note never leaves the app.
Look for clashes asks the same model for statements that cannot both be true.
A clash is kept only when both quotes are in the two pages word for word, so the person always sees real text from both sides.
"It's on purpose" keeps that pair from being shown again.
Each spends one turn on the person's own subscription and are recorded in the usage ledger.
Find them in my words is the third use, and a note is never sent.
The blind test is the fourth, one turn for each model ticked.
`src/core/story/storyWriter.ts` owns all four.

## Problems the app finds by itself

With no model,
`storyProblems` (`src/shared/story/checks.ts`) finds misspelled names,
two pages with one name,
connections to pages that were taken out,
choices that lead nowhere,
scenes no path reaches,
secrets that no scene and no piece tells,
and conditions or effects that cannot be read or name an unknown value.
The Story screen lists them under the page's words as things to fix, and none of them stops an approval.

## Where it is kept

The story is in the record's own database:
`story_books`,
`story_pages`,
`story_versions`,
`story_suggestions`,
`story_uses` and `story_on_purpose` (`src/core/storage/migration-steps/story.ts`),
and `story_placed` and `story_asked` (`story-placed.ts` beside it).
`StoryStore` is their one writer.
Nothing prunes them, and clearing old tasks leaves the story as it is.

## Where it came from

The name finder,
the condition and effect language,
and the shape of scenes,
choices and values are adapted from Story Boarder by Patrick Simonian (Apache License 2.0;
`NOTICE`,
`src/shared/story/LICENSE-story-boarder.txt`).
