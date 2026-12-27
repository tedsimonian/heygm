# The path from an idea to a released game

The path leads a person from a first idea to a released game, one question at a time.
It opens from Path in the top bar, the button under the greeting, or the command "Make a game", and it is a view of its own over the stage.
Escape leaves it, and everything answered so far stays.

The path guides and never gates:
every question can be skipped, every step can be opened again, and a person who prefers to talk uses the message box instead.
**Help me choose** on any question puts it in the message box as a draft for the GM, and nothing is sent until the person sends it.
The GM is the one agent people talk to; code and older text say first mate.

## The first screen

The first screen has two choices, and each does what its words say.

- **Start from an idea** opens one form: the idea in the person's own words, pictures and files to look at, and a name that can stay empty.
  **Help me find an idea** shows three small ideas, and a press on one fills the idea in, so a person with no idea types nothing.
  An idea picked after the person has written something goes below their words and never replaces them; the next one picked takes its place.
- **Start from an existing game** asks for the game's folder and takes its name from it.
  A window onto another computer does not offer it, because the folder is on that computer.

`inf:game:start` saves the idea together with the game, so a failed save never leaves a game without it.
The files are copied in after that, one at a time.
Leaving the screen keeps the idea, its files and the name until the game starts or the app closes.
The idea told here is not asked again on the way forward, and **Back** still shows it.

## Writing and talking

Every text box of the path is one component, `TextBox` in `src/renderer/src/game/TextBox.tsx`.

- Nothing is ever cut off.
  Text over a box's limit stays in the box, one line says that it is too long and by how much, and the button waits until it fits.
- The microphone button, and the dictation key, write into the box that has the focus (`docs/composer.md`, "Where the words go").
  The button is hidden when dictation is off, when this computer cannot do it, and during a call.
- The idea, what happens when the player fails, and a small change also take files, by button or by dropping them on the box.
  Any kind of file up to 50 MB is copied to `game/art/` as something to look at, never to ship.

## The steps

`PATH_STEPS` in `src/shared/game/path.ts` names eight big steps:
idea, prototype, plan, build, demo, polish, release and New Game+ (`live`).
New Game+ is the time after release: listen to players, fix and add more.
The name stays the same in every language, and the screen explains it.
The first seven have questions (`OPEN_STEPS`), in smaller steps that `partsOf` lists and the screen names above each question.

| Step | Smaller steps |
| --- | --- |
| Idea | About you, the idea, a mood picture, the size |
| Prototype | The engine, the core game |
| Plan | The size again, the look, the plan |
| Build | This round's part |
| Demo | This round's demo |
| Polish | What helps more people play, the whole game |
| Release | Where people get it, what is ready before players come, whether it is out |

Prototype builds only the core game loop: what the player does again and again, and what makes the game special.
The engine comes when building starts, and the look only after the core, so nobody spends work on art before the game is fun.
Whether the game is flat is asked with the idea, because the engine depends on it.
A game that an earlier version started from a picture is asked for the picture before the idea.

Build and Demo are a loop.
Each round builds one small finished part and shows it to people, and after the demo **Build the next part** goes back to Build.
That adds one to `round`, clears the answers about the part and the demo, and marks Plan as needing a look, because what people said may change it.
When the whole game is built, the person goes on to Polish.

Every step from Prototype to Release ends with a question that only work can answer, such as whether the core is fun.
That screen drafts the ask to the GM in the message box (`ASKS`), and the path waits at the same question until the person comes back.
A step without a yes is saved as skipped, never as done.

Polish asks first what helps more people play, such as text for sounds, so the polishing builds it.
Release asks for three things that are hard to add once players have the game: crash reports that ask the player first, one place for feedback, and a version number with each version's files kept.
The person always presses the publish button: neither the path nor the GM publishes, posts or sends anything for them.

New Game+ has no questions, because it never ends and never shows as done.
Its screen drafts the work that comes back again and again (`LIVE_ASKS`): sort what players say, fix a crash, make an update.
**Build a new part** goes back to Build as after a demo, and marks Polish and Release as needing a look, because the new part is polished and released too.

### The map

**Show the map** in the step bar shows all the steps on one board, in place of the question (`StepMap.tsx`), and **Hide the map** or a press on a step goes back to the questions.
Each step is a game cartridge with its own pixel picture (`stepPictures.ts`), its number and what happened to it.
The line above the board names the smaller steps inside the one the person points at or reaches with Tab.

`stepRows` makes the board's rows from `PATH_STEPS`, so a step added there needs only its picture and its name.
The first step is at the top and a row reads the way the language does.
Build and Demo share a framed row of their own, with a line from Demo back to Build and the number of the round.
A cartridge is grey until the person has been at its step, and a new round of Build and Demo turns neither of them grey again, so going back never looks like losing progress.
New Game+ says that it comes later, and does not open until the person has reached it.

A step ends with its checks (`stepChecks`).
A check is done, missing, or not tested: what nobody tried is never called done.
A step with something missing can still be left, is saved as skipped and stays marked in the bar.
Changing an answer that a later finished step rests on marks that step as needing a look, and changes nothing in it (`RESTS_ON`).

## The questions

`questionsOf` lists a step's questions and leaves out the ones the answers already settle: a flat kind of game is not asked whether it is flat.
Horror, farming, racing, sports, rhythm and idle can be flat or 3D, so they are asked; `engineGenre` then reads each as the scored kind it is built most like, and as no kind while the look is open.
Every answer is optional and comes from a closed list, except the idea, what happens when the player fails, and the name of an engine the app does not list (`src/shared/game/answers.ts`).

- A mark such as "My pick" shows the choice the app would make, and never makes it.
- The game's languages keep the order they were picked in, and the first is the language the game is written in.
  The screen offers the common ones, and the file may name any language tag.
- A picture the person did not make is kept as a reference for the mood only, and the look page says never to ship or copy it.
- Console is one choice, and a note says that the console maker must accept the person first and that the computer version comes before it.
  An engine that reaches consoles only with outside help says so.
- No question is about money, tax or law.

## Your choices in the next game

People who make a second game do not start from nothing.
`pastChoice` in `src/shared/game/pastChoices.ts` compares the games' own answers with plain code: no model reads them, and it costs no tokens.

- Above a question answered in an earlier game, one line says what the newest such game picked, and **Use it again** fills it in.
- When a game gets the same answer as an earlier one, the line asks whether to remember it.
  Nothing is remembered without that press.
- A remembered answer is picked already when its question opens in a new game.
  It is saved only when the person presses Continue, and any other answer is as easy to pick.
- The path's first screen lists what is remembered, each with **Forget it**, and one switch turns all suggestions off.

Only answers about the person, how they work and the look they like come back (`pickedAgainSchema` in `src/shared/game/answers.ts`).
What a game is, such as its idea, kind, feelings and size, is asked fresh, so nobody is led down the same path twice.
A look that the new game cannot have, such as pixel art for a 3D game, is not offered, and "My pick" stays marked beside a past choice.
The engine step has its own rule, below.

`GameMemories` (`src/core/game/gameMemories.ts`) is the one writer of `game-memory.json` in the app's own data.
It holds only what the person asked to remember and the switch; past answers stay in each game's own files, so taking a game off the list takes its suggestions too.
A file it cannot read is never written over, and then every question is asked as in a first game.

## The engine step

`suggestEngines` in `src/shared/game/engineRules.ts` offers two engines with reasons, and names any other that is almost as good.
Only the game decides: its type, look, features and platforms.
Cost, license, payment and how well an agent controls an engine never count.
What the person knows, and the engines of their other games, only settle a call within five points of a hundred.
Two engines of one family are never offered side by side, and a game only for the browser always gets one engine built for it.

Below the two suggestions the person can always pick any listed engine, use another engine by typing its name, or use none.
A typed name is matched whole (`engineNamed`): a near match could be a different engine, so it stays what the person typed.
A tiny browser story or puzzle is told that it may need no engine.

The engines' names are in the app's one list, `src/shared/engines.ts`, and the facts are in `src/shared/game/engineFacts.ts`, read from each engine's own pages on the date in `ENGINE_FACTS_AS_OF`.
An id there is the engine's skill folder in the Game craft runbook without `engine-`.
The scores are judgments, not measurements.

## The first version

The button on the core game's question starts one crewmate at once (`inf:game:first-version`, `src/core/game/firstVersion.ts`) and opens its task: no draft to send and no GM turn.
The crewmate first shows one card with eight short questions about this very game, each with a suggestion, and builds only when the person answers.
It works out the kind of game from the idea and asks what decides that kind, so a racing game is asked how the car takes a corner and a story is asked when a choice comes back.
Seven of the questions show two or three small pictures drawn from the game's own characters and places, with a box under them for the person's own words (`docs/card-authoring.md`, "Picture options").
The last is words only: what would annoy them, and what the pictures got wrong.
It asks because building from the saved answers alone did not reliably beat a plain model, and asking first did (`scripts/bench/race/README.md`).
The crewmate commits the answers beside the game as `game/vision.md`, a line for each question in the person's own words, because the card and the task are closed to later helpers.
Every later crewmate reads it first (`crew.md` in the Game craft runbook): what it adds keeps to those lines, and an ask that goes against one changes the line and says so.
The app does not write or check this page.
Change the page it is given only with a new race.
A racing game, roguelike or story also gets a card with what makers of that kind learned (`src/core/game/genreCards.ts`), and another kind gets one only once its card wins a race.
Once the person has played it, the button goes.

A game that tells a story (`tellsStory`: a story or role-playing game, or one with story choices) is offered the Story screen here and again before the plan, opened at this game's story.
It comes before the work because helpers follow only approved story pages (`docs/story.md`).

### The picture diary

A first version takes many minutes, so the studio shows the game while it is built, without a model and without a token.
`GameDiaries` (`src/core/game/gameDiary.ts`) looks at the files of each open job's own copy every five seconds.
Once the files of a web game rest, `pictureOf` opens the game in the playtester's hidden page (`docs/playtest.md`, "Web games"), leaves the title screen the way a player tries first, and takes one picture.
A version that breaks, opens nothing or shows one color gives no picture, so every picture is of a game that runs.
No helper is told, and the page that starts the first version says nothing about it.

- The line over the message box says **Building your game** from the start of a first version, and shows the newest picture after that.
  A press opens the pictures over the studio, and nothing opens by itself.
- **Play it now** stands there from the first picture on and opens the job's own copy in the browser, before the job ends and before anything is merged.
  A game someone is playing never changes under them, because the browser read it whole when it opened.
- Tries are at least 30 seconds apart, a picture less than a minute after the last takes its place, the same picture is not kept twice, and a job keeps its first picture and its 11 newest.
- A game that was there before the job is no news until the job changes it.
- The pictures live in memory until the job closes or the app does; after a restart the next picture comes at once for a first version, and with the next change for any other job.

Limits: a game made with an engine gets pictures only once a build that a browser opens stands in `dist` or `game`, because starting its program would take the person's own screen.
A game that loads parts from the internet gets none, because the hidden page reaches only the game's own files.
A job on another computer gets none.

## A small change

A person who played the core, the demo or the whole game and wants changes gets a box for one small thing in their own words, and so does the page after release (`SmallChange.tsx`).
It starts a plain model at once with those words,
and the name of the game's `vision.md` when it has one (`inf:game:small-change`,
`src/core/game/smallChange.ts`),
with no GM turn,
and opens its task (`docs/orchestrator-contract.md`,
"A small job goes to a plain model").
Anything bigger goes to the GM, as the line under the box says.
A small change asked in the chat still costs the GM's own turn; the GM then starts the same plain model.

## Is the engine here?

People bring their own engine, and HeyGM never installs one.
The app has one engine check (`docs/playtest.md`, "The engine check"), and this screen shows what it says.
Nothing is looked for until the person presses **Look for it**, which is the same yes as the switch in Settings.
The check answers found, missing or in the browser, and an engine the app does not list is unknown.
Missing means only that it is not in the usual places, so the person can choose its folder or say that they have it.
Some engines are code libraries, and for them the check looks for the developer tool they need, such as Node.js for Phaser.
The page links to the download page, and the GM can teach the setup.

## The files

`GamePaths` (`src/core/game/gamePaths.ts`) is the one writer of a game's `game/` folder, in the game's own project:

- `journey.json` holds the answers, each step's state, the round and the pictures, with a version.
  Version 1 had Demo before Plan and no rounds; it opens as it is and is saved as version 2.
- `setup.md`, `concept.md`, `look.md`, `engine.md` and `release.md` say the same for helpers, in English, and are written once their step ends.
  `engine.md`, `look.md` and `release.md` are also written as soon as the engine, the style or what helps more people play is chosen, because the GM builds from them before the step ends.
- `art/` holds copies of the pictures the person added.

Each change reads the file again and changes for one game run one after another, so two windows never lose an answer.
A file that cannot be read, or that a newer HeyGM wrote, is never written over, and the list says which it is.
A page changed by hand since the app wrote it is the person's: the app leaves it alone and says so.
The folder may not be a link.

In a project the app made, the folder is committed when a step ends or the person leaves the path, on its own and with nothing else, so a crewmate's working copy has it.
In a folder the person brought, their history is theirs: the files are written and the last page says that they are not committed.
