# A game's story

Each project keeps one story: who is in the game, where it happens, what they hide, and the scenes in order.
The person writes and approves it, AI may suggest, and everyone who builds the game reads only what the person approved.

## Pages

A page has a kind: rules, character, place, group, item, term, lore, secret, scene or note (`STORY_PAGE_KINDS`, `src/shared/story/types.ts`).
Every page holds a name, other names, text, facts and connections to other pages, each with the person's own words for how they are connected.
A fact is true, or only believed by people in the story, so a helper never states a rumor as the truth.
A place also holds clues a player can find there, and a secret names the scene where the player learns it.
A scene holds what happens, its steps, its script, when it plays, what playing it changes, and choices.
A choice names the scene it leads to, when it is offered, what it changes, and how the game shows it noticed.
A note is the person's alone: no model and no helper ever reads it.

The outline holds the chapters, their scenes in order, and what the game remembers: numbers, yes-or-no values and one-of-a-list values that conditions read and effects change.

## The screen

The Story screen (`src/renderer/src/story/StoryScreen.tsx`) opens on the storyboard:
a strip of scenes for each chapter,
each with its opening words,
the choice that leads to it,
and a lamp that says Approved or Waits for you.
World holds every other page in one short list for each kind, and a row opens in place before its page does.
One line above both counts what waits for the person's approval.

A page opens to be read, with story names as links and, for a scene, the player's choices or the scene that follows as buttons.
Under the words are Approve, Edit the words, Help me write and More; More holds the clash check, what the game remembers, where the page is named, what was made with it, and taking it out.
A page with no words yet opens ready to be written.

Change order puts Earlier and Later on each scene, and at a chapter's edge a scene crosses into the chapter beside it (`movedScene`, `src/renderer/src/story/sceneMoves.ts`).
Edit chapters opens the outline: chapter names, their scenes, and what the game remembers.
A new scene goes last in the last chapter.
World lists each kind from A to Z, the first six and a button for the rest, and each page names the scenes it appears in as buttons.
Find, in the top bar, opens any page by its name.

Escape goes back one place: from a page to the storyboard or World it was opened from, then to Home.
What was just added, approved, taken out or put back takes the keyboard's place.

## Story words

Text on a page is searched for the names and other names of the other pages (`findMentions`,
`src/shared/story/mentions.ts`),
and each one found is underlined where it stands,
as a button while the page is read.
Pointing at one opens its card: what the page is, its opening words, the first scene that names it, and the pages it is connected to, from both ends.
Show more adds the whole text, the facts and every page that names it.
Every name on the card goes to its page, and so does Ctrl+click, or ⌘click, on the word.
The first scene is the first in the order of the chapters, never in the order pages were made; a secret names the scene that tells it instead (`storyCards`, `src/shared/story/card.ts`).
A word one or two letters off gets a dotted line, and its card offers to fix the spelling.
While the page is read, Tab reaches each name and Enter opens its card; Escape closes the card and gives focus back.
Cards read the drafts, since only the person sees them.
`NamedTextArea` (`src/renderer/src/story/StoryNames.tsx`) draws the underlines on a clear copy of the words over the field, so typing, selecting and undo stay the field's own.

## Approving

A page has a draft and, once approved, numbered versions.
The window saves the draft as it is typed.
Only Approve on the Story screen makes a version, and it names the draft's revision, so words the person has not seen are never approved.
A page that holds only a name has nothing to follow, so Approve waits until it says something.
Editing an approved page leaves its last version in force until the person approves again.
No tool, first mate action or model answer can approve; `StoryService.approve` has the window's channel as its one caller.
The outline has no approval of its own: chapters and values hold no story text, and a helper sees only the scenes in it that are approved.
Taking a page out keeps its row and its versions, and Undo puts it back whole.

## What a helper reads

The `story` tool (`src/core/story/storyTool.ts`) reads, searches, checks and suggests over the approved pages.
A crewmate on the first mate's computer reads its own project's story; the first mate names the project.
A crewmate on another computer does not hold the tool.
A crewmate's brief gets one line when its project has approved pages, telling it to read what it touches first and to check its words when it is done.

One answer (`storyPack`, `src/shared/story/pack.ts`) holds the rules, the pages asked for in full, the facts of the pages they touch, and the names of the rest.
It holds the needed part and not the whole story, since a model given a whole long story misses more of it, and names what it left out.
With a scene, it adds what can be true as that scene starts, followed over every path of choices (`src/shared/story/path.ts`), and marks each secret the player does not know yet.

Each read by a task is recorded with the page's version.
When a page is approved again, the Story screen names the tasks made with the older version.

A suggestion changes a page or adds one.
It waits on the page, and Use it puts it in the draft, where the person can still change it before approving.
Lists only ever grow by a suggestion, so using one never drops the person's own facts.

## The writing model

Settings → Intelligence, "Story writing model", picks any connected model that can write.
With no pick, HeyGM uses the strongest slotted model below the costliest slot.
A picked model that is not connected is never replaced by another, since the voice is what was picked: the Story screen says so and asks for nothing.

Help me write sends the page, the approved pages it touches and the person's words, and the answer becomes a suggestion.
Look for clashes asks the same model for statements that cannot both be true.
A clash is kept only when both quotes are in the two pages word for word, so the person always sees real text from both sides.
"It's on purpose" keeps that pair from being shown again.
Both spend one turn on the person's own subscription and are recorded in the usage ledger.
`src/core/story/storyWriter.ts` owns both.

## Problems the app finds by itself

With no model,
`storyProblems` (`src/shared/story/checks.ts`) finds misspelled names,
two pages with one name,
connections to pages that were taken out,
choices that lead nowhere,
scenes no path reaches,
secrets with no scene,
and conditions or effects that cannot be read or name an unknown value.
The Story screen lists them under the page's words as things to fix, and none of them stops an approval.

## Where it is kept

The story is in the record's own database: `story_books`, `story_pages`, `story_versions`, `story_suggestions`, `story_uses` and `story_on_purpose` (`src/core/storage/migration-steps/story.ts`).
`StoryStore` is their one writer.
Nothing prunes them, and clearing old tasks leaves the story as it is.

## Where it came from

The name finder,
the condition and effect language,
and the shape of scenes,
choices and values are adapted from Story Boarder by Patrick Simonian (Apache License 2.0;
`NOTICE`,
`src/shared/story/LICENSE-story-boarder.txt`).
