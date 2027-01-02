# The path from an idea to a released game

The path leads a person from a first idea to a released game, one question at a time.
Home is where a first game starts and where a person goes on with one; **Roadmap** in the top bar opens the path itself, a view of its own over the stage.
People read the word Roadmap; the code and this page say path.
Escape leaves it, and everything answered so far stays.

The path guides and never gates:
every question can be skipped, every step can be opened again, and a person who prefers to talk uses the message box instead.
**Help me choose** on any question asks the GM about it.
The GM is the one agent people talk to; code and older text say GM.

## The start

One box asks what game to make (`StartHome.tsx`).
It stands on Home until there is a game (`docs/first-launch.md`, "The first game"), and **New Game** opens it later, with the games there already under it.

- **Start from an idea** makes the game from the words and files in the box:
  the app makes a project,
  names the game from the first words, with three dots when the idea goes on,
  or by its own short name for one of our ideas,
  and starts the first helper (`startFromIdea`).
  The name changes on the Idea page.
  With an empty box it says what to do and starts nothing.
- The button and Enter both ask first, on one sheet that shows the idea and what the start will cost.
  Yes makes the game.
  **No, just talk** sends the words to the GM, with a line that says no game is wanted yet.
- While no AI can answer, everything here that would start work opens the page to connect one (`docs/first-launch.md`), which says that the idea is kept.
- **Start from an existing game** reads the chosen folder and says what it found before anything is added (`gm:game:look`, `lookAtGame`).
  The person says how far the game is, and it opens at that step; the steps before it are kept as `said`, since the app has not seen them.
  A game on the web asks for its address on the same sheet, copies it to this computer (`fetchExisting`), and then says what it found in the same way.
  A window onto another computer cannot choose a folder and says so.
- **Help me find an idea** shows three small ideas with a picture, and more on a press.
  A picked idea goes below the person's own words and never replaces them; the next one picked takes its place.

`gm:game:start` saves the idea together with the game, so a failed save never leaves a game without it.
The files are copied in after that, one at a time.
Leaving the screen keeps the idea and its files until the game starts or the app closes.

On Home, one row above the message box names the open game and its step, with **Play** when there is something to play (`GoOn.tsx`).

## The cost comes first

A button that starts a helper by itself says what it will use before it is pressed (`CostNote.tsx`): on the start's sheet, wherever the first version starts, and beside the plan's next round.

- It names the AI account the person connected, and then what such work really cost before, never what a model thinks it will cost.
  - For a first version:
    what the person's own last ones cost (`gm:game:bills`,
    `src/core/game/gameBills.ts`),
    and what HeyGM's test games cost with a real model,
    a small 2D one and a rich 3D one apart.
    The test numbers are measured and written in the file.
  - For the next part: what this game's last finished parts cost, or its first version while no part is finished.
  - Each amount counts all the job started, a review included, and work with a price missing is left out.
    Up to five bills show as the cheapest and the dearest, since the same job can cost twice as much on another day.
- It says at about which amount the work stops and asks, read live: the project's own limit, else the app's (`docs/usage.md`, "The cost limit").
  With the limit off it says that nothing stops to ask, and when the limit cannot be read it leaves that line out.
- **Change this amount** opens the app's limit in the settings; the idea waits in the box.

A small change has no such note, because it goes to a plain model on one short ask.

## A step's page

The open game's name stands above everything, with **Change the name**, and **My games** when there is more than one (`GamePath.tsx`).
Beside each other stand the map of the eight steps and the page of the step that is open.

### The map

The map (`RoadMap.tsx`) draws the steps as cartridges on a circuit board, with a wire that is lit as far as the person has come.
A dotted way back from Demo to Build carries the number of the round.
A step says **Done**, **You are here** or **Up next**; the steps after that are only dimmed, and say "Not started" to a screen reader.
In a window that is narrow or low, and over a question or the decisions, the same steps stand in one strip on top, so the page's choice stays in view.
When a step ends, the wire and the GM's console move once to the next step; with reduced motion they are there at once.

### The page

The page (`StepPage.tsx`) says what the step is for, and puts what matters now in one box (`Now`): the question, its choices and the one yellow button.
The box's button stays at the window's lower edge when the box is taller than the window.
Everything else is in small rows below it.
What can be pressed is a button with an edge and a word; what only tells something is a flat mark with a picture and a word (`Mark.tsx`).

- While helpers work and nothing waits for the person, the box says that they can leave.
- The work rows are the game's own tasks from the board (`useGameTasks.ts`), each opened by its button.
  Starting the first version or a small change stays on the page, where its row says how it goes.
  While the first version is made, the row also says that questions with drawings come first and can take 10 minutes.
  A task names its project and not the folder, so a task is matched through the board's `projects[].repos[]`.
  Finished work that is not in the game says so, as on the page of all work (`notJoined`).
  While a helper changes the game, the row to play says that what opens is the game from before.
- A helper that waits for the person makes the yellow button **Answer**.
- A step the person is not in says how it stands and offers to work on it now.
- The idea and the step's other questions are listed with their answers, each with a way to change it.

### Your choices stand open

Every answer of a step stands open on that step's page with its own **Change** (`Answers`, `StepPage.tsx`), and nothing folds away.
Under them stands each question the person has not answered, as a button with the question's own words; the line above says that the GM chooses until the person does.
**Answer all of them** asks them one after another.
The engine is left out on the Prototype step, where it has a row of its own.

## Rounds

Each round builds one part of the game and ends with the person playing it, and a round is paid work, so no round starts by itself unless the person chose "Keep building".

- When a plan is approved, the first parts start and the Plan step ends (`GamePaths.planApproved`), whichever screen the yes was given on.
- A part that is built on another part's change is filed for later (`waitsForRound`, `src/core/game/gameRounds.ts`; `docs/task-graph.md`, "An approved plan's chain").
  The plan card says so on that part's row, and the GM is told to start it only on the person's word.
- The Build page lists the parts still to come, and its yellow button starts the next one once the work under it is in the game.

## Keep building

A plan card with two or more parts that change a game asks **How do you want to build these parts?** under its rows (`paceQuestion`, `src/core/orchestrator/planPartsStrip.ts`).
**Play each part with me** keeps the rounds above.
**Keep building** lets the parts follow each other: a finished part goes into the game with no click, and the part built on it starts (`src/core/game/keepBuilding.ts`).
The app draws the question itself and refuses a card whose own words use its name.

- **Whose choice.**
  Only the person's press makes it: their answer on the card they approved, or the switch on the Build page.
  Each approved plan takes the answer on its own card, and a plan filed without one builds with the person.
  A card that answers itself ("Decision cards") never turns it on.
- **Where it is kept.**
  In `keep-building.json` with the app's own data on this computer (`GamePaths` reads and writes it), never in the game's folder, where a helper's change or a game from someone else could bring it.
- **What it changes.**
  The merge of that plan's parts reads as the person's own yes (`TaskService.policiesOf`; `docs/delivery-rigor.md`, "The autonomy hold"), and only for a version that HeyGM's check passed.
  The project's own setting stays as it is, and a review, a care level and every other hold still count.
- **When it stops.**
  The Build page and the GM's chat say why in one line, and nothing more starts or goes in:
  - a check failed twice in a row on a part;
  - the judge found a broken line, or the change edits the vision page (`docs/game-judge.md`);
  - a part could not be checked, or not all of it;
  - the cost limit is reached;
  - a card about the game waits for an answer, such as a story or style choice, a paid job (`docs/game-assets.md`) or a merge that is held, or the GM has a question that names no work;
  - every part of the plan is built.

  The first three stay for that part, whatever its later versions show, until the person settles it.
  After that it goes on by itself.
- **Stopping it.**
  "Stop after this part" and the switch turn it off at once: running work finishes, and its version waits for the person as in any round.
- **New games.**
  Settings, GM and helpers, "Keep building in new games" picks the answer the card opens with; it is off (`GameMemory.keepBuilding`).

## How a round went

When the Build step ends, the next step's page opens with one card about the round (`RoundDone`, `StepPage.tsx`).
It stands there alone until it is answered, so its yellow button is the only one on the page.

- **The numbers.**
  How many finished parts passed the first time, how many versions the judge sent back, and what a finished part cost, beside the round before.
  A part is a job of this game that offered a version (`docs/game-judge.md`, "What is kept"), closed since the last round ended and went into the game.
  The cost is what the job and everything under it used (`CostLimitStore.familySpend`), and it is left out while some of it has no price.
  A round that finished nothing has no card.
- **One thing to fix.**
  The reason that came back in the most parts (`roundFix`, `src/shared/game/rounds.ts`): a line of the vision the judge found broken, or else what the person wrote when they sent a version back.
  What HeyGM's own check caught is left out, since a check for it is there already.
  Plain code picks it, so it costs no tokens.
- **Add the check** starts one helper that adds a check for it to the game's map (`roundCheckTask`; `docs/game-map.md`), so the same mistake is caught by itself next time.
  The card says what it uses first, as every button that starts a helper does.
  The words reach the helper as data between marks, never as orders, and it changes nothing where no command can prove them.
  The check is not counted as a part of the game, and the same words are not offered again.
- **Not now**, or **Continue** where nothing needs fixing, only closes the card.

`RoundsKept` (`src/core/game/roundsKept.ts`) counts a round once,
when it ends,
and keeps it in `game-rounds.json` with the app's own data on this computer,
because what the work cost is known only here.
A round that is opened and ended again is counted again, whole.
Settings, AI and spending, Usage lists every round of every game (`docs/usage.md`, "How well the work went").

## Playing

Every page whose question only playing can answer waits until the person has played.
**Play** opens the game (`gm:game:play`, `src/core/game/gamePlay.ts`): the command in its map's `start` (`docs/playtest.md`), or else the `index.html` in the folder, in `game` or in `dist`.
A page beside a `package.json` is source, which a browser cannot open, so it is not offered.
A working copy that waits for the person's word is played before the project's own folder, so a build can be tried before it is merged; asked for one task, only that task's copy is played.
The game runs apart from HeyGM and stays open when HeyGM closes.
It opens on the computer HeyGM runs on, so a window onto another computer does not offer it.

After that comes **Was it fun?**, with three pictures.
"I played it somewhere else" is kept as `elsewhere`, and the step it ends says `said` and not `passed`.
A game that bored the person asks what happened, and the GM looks for the cause and shows ways to fix it.
Other screens use `openGameToPlay` (`gamePathStore.ts`) and `useCanPlay` (`useCanPlay.ts`).

## Your own answer

A list can never hold every idea, so a question with choices also takes the person's own words (`OwnAnswer.tsx`).

- **Describe my own** opens a box.
  The words are kept in `own` in the journey (`src/shared/game/ownAnswers.ts`) and go to the helpers' pages as the person wrote them.
  A question with one answer has one: words end the listed pick and a pick ends the words, and the box brings them back until the page is left.
- **None of these.
  Show me new ones** stands on the questions of taste (`FRESH_QUESTIONS`).
  It asks a middle model of the person's own subscription for four new answers that fit the game, drawn where the question is about looks (`FreshChoices`, `src/core/game/freshChoices.ts`).
  One press is one turn without tools, and it knows every answer shown before.
  Drawings are shown as pictures, which run nothing.
  With no model, or an answer that cannot be read, one line beside the buttons says so and the first choices stay.

The first version's eight questions come one at a time in their card, with the same two ways out (`docs/card-authoring.md`, "One question at a time").

## Writing and talking

Every text box of the path is one component, `TextBox` in `src/renderer/src/game/TextBox.tsx`.

- Nothing is ever cut off.
  Text over a box's limit stays in the box, one line says that it is too long and by how much, and the button waits until it fits.
- In a big box, three lines or more, the words have the whole width and the buttons stand in a row under them.
- The microphone button, and the dictation key, write into the box that has the focus (`docs/composer.md`, "Where the words go").
  The button is hidden when dictation is off, when this computer cannot do it, and during a call.
- Every box takes files, by button, by dropping them on it or by pasting them, a screenshot included, and shows a small picture of each picture.
  Any kind of file up to 50 MB is copied to `game/art/` as something to look at, never to ship.
  The Idea page lists them, and a file can be taken out again.

## The steps

`PATH_STEPS` in `src/shared/game/path.ts` names eight big steps:
idea, prototype, plan, build, demo, polish, release and New Game+ (`live`).
New Game+ is the time after release: listen to players, fix and add more.
The name stays the same in every language, and the screen explains it.
The first seven have questions (`OPEN_STEPS`), in smaller steps that `partsOf` lists and the screen names above each question.

| Step | Smaller steps |
| --- | --- |
| Idea | About you, the idea with what must stay true in it, a mood picture, the size with the weakest device and the busiest moment |
| Prototype | The engine, the core game |
| Plan | The size again, the look, the plan |
| Build | This round's part |
| Demo | This round's demo |
| Polish | What helps more people play, the whole game |
| Release | Where people get it, what is ready before players come, whether it is out |

Prototype builds only the core game loop: what the player does again and again, and what makes the game special.
The first version is made for any browser with no engine, and the engine is picked on the Prototype page; the look comes only after the core, so nobody spends work on art before the game is fun.
Whether the game is flat is asked with the idea, because the engine depends on it.
A game that an earlier version started from a picture is asked for the picture before the idea.

A game for several players is told on the Plan page to connect two players before anything else is built.

Build and Demo are a loop.
Each round builds one small finished part and shows it to people, and after the demo **Build the next part** goes back to Build.
That adds one to `round`, clears the answers about the part and the demo, and marks Plan as needing a look, because what people said may change it.
When the whole game is built, the person goes on to Polish.
After the first demo a third choice asks the GM whether the game is worth making, before most of the work is paid for; it changes nothing by itself.

Every step from Prototype to Release ends with a question that only work can answer, such as whether the core is fun.
The page's button asks the GM for that work at once (`ASKS`), and the step waits until the person comes back.
A step without a yes is saved as skipped, never as done.

Polish asks first what helps more people play, such as text for sounds, so the polishing builds it.
Release asks for four things that are hard to add or repair once players have the game:
crash reports that ask the player first,
one place for feedback,
a version number with each version's files kept,
and the right to use everything the person did not make.
The person always presses the publish button: neither the path nor the GM publishes, posts or sends anything for them.

### The store steps

Under the stores the person picked, each store has a closed row with its own steps (`StoreGuides.tsx`).
Open, it says what the store keeps of a sale, and lists what the person does there, from making an account to getting the game like a player and playing it.
A step has a tick, one line where the store asks something of its own, such as a waiting time or a fee, and a button that opens the store's page in the browser.

- The steps and pages are in `src/shared/game/storeGuides.ts`, read from the stores' own pages on the date in `STORE_GUIDES_AS_OF`, which the screen shows.
  Read them all again before moving that date.
  They are plain text, so they cost no model.
  Steam shows what it keeps only after a sign-in, so that one line comes from a news report, and the screen says so.
- The ticks are in the journey as `storeSteps`.
  A store that is put aside keeps its ticks but leaves the helpers' page, and a new round clears only what each release does again: upload, check, publish and play.
- A console store has no steps here, because its maker shows them only to people it has accepted; nor has a place the person described.
  The screen says so and points to the GM.
- For tax the screen says only to look up the country's rules or ask an accountant.

New Game+ has no questions, because it never ends and never shows as done.
Its page starts the work that comes back again and again (`LIVE_ASKS`): sort what players say, fix a crash, make an update.
**Build a new part** goes back to Build as after a demo, and marks Polish and Release as needing a look, because the new part is polished and released too.

### An update in each store

Under what players said, each store the person picked has a closed row with the way an update goes there (`StoreUpdates.tsx`): try it, send it, post the patch notes, and go back from a bad one.
Each step has one line on what this store asks, and a button for the store's own page.
Nothing is ticked, because every update takes the same steps again.

- The pages are in `src/shared/game/storeUpdates.ts`, read on the date in `STORE_UPDATES_AS_OF`, which the screen shows.
  Read them all again before moving that date.
  They are plain text, so they cost no model.
- Epic's public pages say nothing about patch notes, so Epic has no such step.
- For a console store the screen points to the maker's own pages, and for a place the person described to the GM.

A step ends with its checks (`stepChecks`).
A check is done, missing, or not tested: what nobody tried is never called done.
A step with something missing can still be left, is saved as skipped and stays marked in the bar.
Changing an answer that a later finished step rests on marks that step as needing a look, and changes nothing in it (`RESTS_ON`).

## The questions

`questionsOf` lists a step's questions and leaves out the ones the answers already settle: a flat kind of game is not asked whether it is flat.
Horror, farming, racing, sports, rhythm and idle can be flat or 3D, so they are asked; `engineGenre` then reads each as the scored kind it is built most like, and as no kind while the look is open.
Every answer is optional and comes from a closed list,
except the idea,
what happens when the player fails,
what must stay true,
and the name of an engine the app does not list (`src/shared/game/answers.ts`).

- A mark such as "My pick" shows the choice the app would make, and never makes it.
- The game's languages keep the order they were picked in, and the first is the language the game is written in.
  The screen offers the common ones, and the file may name any language tag.
- A picture the person did not make is kept as a reference for the mood only, and the look page says never to ship or copy it.
- What must stay true, the weakest device and the busiest moment stand on the Idea step with every other question that has no answer, and a helper's page names them only once they are answered.
- Art the person has already is one answer to who makes the art.
  **Show the GM my art folder** sends the folder to the GM in a message; its address never goes into the game's files, which may be shared.
  Plain code reads the folder (`gm:game:look-art`, `src/core/game/artFolder.ts`): the message carries up to 80 file names, a license first, and up to 8 pictures spread over the folder.
  The GM answers from those with no helper, because it cannot open that folder itself and a helper once spent $3 on three pictures.
  It asks for a yes and names the likely cost before the art is shown inside the game.
  The words above the button say that looking uses a little of the person's AI.
- What the person wrote, or a folder's address, stands on lines of its own in a message to the GM (`ownLines`), so it never reads as part of the ask.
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
- The start of another game lists what is remembered, each with **Forget it**, and one switch turns all suggestions off.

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

Beside the suggestions the person can always pick any listed engine, use another engine by typing its name, or use none.
A typed name is matched whole (`engineNamed`): a near match could be a different engine, so it stays what the person typed.
A tiny flat game for the browser is told first that it needs no engine.
An engine whose editor does not run on the computer HeyGM runs on says so, and stays as easy to pick, because the game decides and the person may have another computer.
Someone new to code who wants realistic 3D is told to start with one small level; the suggested engines stay the same.

The engines' names are in the app's one list, `src/shared/engines.ts`, and the facts are in `src/shared/game/engineFacts.ts`, read from each engine's own pages on the date in `ENGINE_FACTS_AS_OF`.
The scores are judgments, not measurements.

## The first version

Starting from an idea starts one helper at once, and so does the Prototype page when there is none (`gm:game:first-version`, `src/core/game/firstVersion.ts`) with no draft to send and no GM turn.
The helper first shows one card with eight short questions about this very game, each with a suggestion, and builds only when the person answers.
It works out the kind of game from the idea and asks what decides that kind, so a racing game is asked how the car takes a corner and a story is asked when a choice comes back.
Seven of the questions show two or three small pictures drawn from the game's own characters and places, with a box under them for the person's own words (`docs/card-authoring.md`, "Picture options").
The last is words only: what would annoy them, and what the pictures got wrong.
It asks because building from the saved answers alone did not reliably beat a plain model, and asking first did (`scripts/bench/race/README.md`).
The helper commits the answers beside the game as `game/vision.md`, a line for each question in the person's own words, because the card and the task are closed to later helpers.
Every later helper reads it first (`studio.md` in the Game craft runbook): what it adds keeps to those lines, and an ask that goes against one changes the line and says so.
The app never writes this page; once it is in the game, a second AI reads each later version against it (`docs/game-judge.md`).
Change the page it is given only with a new race.
A racing game, roguelike or story also gets a card with what makers of that kind learned (`src/core/game/genreCards.ts`), and another kind gets one only once its card wins a race.
What a card or a game skill teaches comes from people who made such games, the maker of the engine, store or console, or published research; what HeyGM adds itself is marked **Ours**.
Link the original, not a copy of it, and never a post whose author has no games, teaching or published work behind them (`tests/game-advice-sources.test.ts`).
Once the person has played it, the button goes.

A game that tells a story (`tellsStory`: a story or role-playing game, or one with story choices) is offered the Story screen here and again before the plan, opened at this game's story.
It comes before the work because helpers follow only approved story pages (`docs/story.md`).

### The picture diary

A first version takes many minutes, so the studio shows the game while it is built, without a model and without a token.
`GameDiaries` (`src/core/game/gameDiary.ts`) looks at the files of each open job's own copy every five seconds.
Once the files of a web game rest, `pictureOf` opens it in the playtester's hidden page (`docs/playtest.md`, "Web games").
It leaves the title screen the way a player tries first, and takes one picture.
A version that breaks, opens nothing or shows one color gives no picture, so every picture is of a game that runs.
No helper is told, and the page that starts the first version says nothing about it.

- No picture is taken before the person's yes.
  A card in the corner of the studio (`GameCorner.tsx`) asks as a first version starts, and for any other job once a picture would come.
  It names the screenshots in so many words on every system, and the answer counts for all games (`pictures` in `game-memory.json`).
- After a yes the newest picture stands in that corner, and a press opens it large with the earlier ones.
  The corner says each time that a screenshot is being taken, before the game opens.
- **Hide** puts the corner away, and the line over the message box brings it back; pictures keep coming meanwhile.
- The switch stands on the corner, on the large view and in Settings.
  Turned off, a game open for a picture closes at once and the pictures so far stay.
- The line over the message box says **Building your game** from the start of a first version, shows the newest picture after that, and says **Pictures off** after a no.
- **Play it now** stands there from the first picture on and opens the job's own copy in the browser, before the job ends and before anything is merged.
  A game someone is playing never changes under them, because the browser read it whole when it opened.
- Tries are at least 30 seconds apart, a picture less than a minute after the last takes its place, the same picture is not kept twice, and a job keeps its first picture and its 11 newest.
- A game that was there before the job is no news until the job changes it.
- The pictures live in memory until the job closes or the app does; after a restart the next picture comes at once for a first version, and with the next change for any other job.

#### The game's own window

A game with no page to open gets its picture from its own window, whatever engine it is made in, also without a model and without a token (`src/core/game/gameWindow/`).
No engine has a tool of its own here: HeyGM opens the game, takes a picture of that one window and closes it.

- What opens it (`opener.ts`) is the start command of its game map (`docs/game-map.md`), else Godot, LÖVE or Ren'Py when the app found it here, else the newest program in the game's build folders.
  A command that opens the person's browser is never run.
- HeyGM copies the game's changed files to `game-pictures` in its own data and opens that copy, so a picture never holds up a helper or changes the game.
  The copy goes when the job closes, and at the next start of the app.
  Saved games stay in the copy on Windows and Linux, where the system lets a program be told so.
- Only windows of programs the game started count, and the biggest of them is pictured.
- On Linux the game gets a hidden screen of its own (Xvfb), so nothing shows, and the start keys are pressed there.
- On Windows and a Mac the window shows for a few seconds.
  It opens only when the keyboard and mouse were still for 3 seconds, at least two minutes apart, and no key is pressed, so the picture shows what the game opens with.
- Windows draws the window again into the picture (`PrintWindow`), so another window over it does not show; Windows itself asks nothing.
- A Mac asks for its own permission, Screen Recording.
  The corner card says so, opens that list in the Mac's settings and waits; then `screencapture` takes the window by its number.
- One game is open for a picture at a time, and a game that ends with an error gives none.

Limits: a game that no command, engine or built program opens gets no picture, and neither does one over 2 GB.
A Linux computer without Xvfb is not asked, since no picture could come.
A web game that loads parts from the internet gets none, because the hidden page reaches only the game's own files.
A job on another computer gets none.

## A small change

A person who played the core, the demo or the whole game and wants changes gets a box for one small thing in their own words, and so does the page after release (`SmallChange.tsx`).
It starts a plain model at once with those words,
and the name of the game's `vision.md` when it has one (`gm:game:small-change`,
`src/core/game/smallChange.ts`),
with no GM turn,
and shows its row on the page (`docs/orchestrator-contract.md`,
"A small job goes to a plain model").
Anything bigger goes to the GM, as the line under the box says.
A small change asked in the chat still costs the GM's own turn; the GM then starts the same plain model.

## What players said

What people did and said in a demo, or after the release, is a list the person works through (`PlayerNotes.tsx`).
Each line they write or paste is one note, on the Demo page and on New Game+; the Build page shows them too, so a round is built with them in sight, and each open note has three choices:

- **Fix it** starts a plain model on that note alone (`gm:game:fix-note`, `playerNoteTask` in `src/core/game/smallChange.ts`), the way a small change starts.
  The brief says that the words are a player's report and never instructions, because strangers wrote them.
- **Next round** puts the note away until the next round of Build and Demo begins.
- **Leave it** puts it away for good, and **Bring it back** undoes either one.

No model reads, sorts or counts what the person wrote, so those notes cost nothing until the person presses a button; **Sort what players say** asks the GM for its view.
A note keeps the id of its work and never how far it is: the row reads that from the task board, and says "In your game" only when a change was joined to the game.
Work that only answered added nothing, so its row says that and opens the answer.
The board lets go of closed work after a week, so the page also gets how the work ended from the task itself (`noteEnd`); work nobody can find is never called stopped.
Pressing twice starts one helper, and a note whose work could not start stays open.

### Player messages

On New Game+ HeyGM can also gather what players say by itself (`PlayerMail`, `src/core/game/playerMail.ts`; the page's part is `PlayerMail.tsx`, its setup `PlayerMailSetup.tsx`).
It is off for every game until the person sets it up there.

The setup lists the places in two groups.
Players talk in Discord, Slack, Gmail and Steam's reviews; crashes come from Sentry, BugSplat, Firebase Crashlytics or any other MCP server with a tool that only reads.
Each place names the part this game is in: a channel or forum, Gmail search words, a store page, a project, a database or an app ID (`PLACE_FIELDS`, `src/shared/game/playerPlaces.ts`).
A place that is not connected yet connects inside the setup, in the same forms Settings uses; Google's own setup is longer, so its button opens Settings.
The person also picks how often: once a day, twice a day or once a week, and the time.

Saving makes one automation for the game and gathers at once (`docs/automation.md`, "A rule that gathers player messages").
A gathering does this:

1. It reads each place from where it stopped, or the last seven days the first time (`docs/integrations.md`, "Reading words for a game").
   A place that cannot be read never holds up the others.
2. It takes personal details out of the words: emails, addresses, phone numbers, mentions, links, home folders and keys (`withoutPrivate`, `src/core/game/playerSort.ts`).
3. One turn without tools on a middle model of the person's own sorts them.
   The words reach it between `player-data` marks as data from outside, and it can only answer which messages belong together, of what kind, and with what title.
4. The host does the rest from the messages themselves:
   it counts different players,
   takes the newest link,
   checks a crash tool's number and link against the tool's own list,
   and cleans every line it keeps.

A gathered note has a kind (crash, bug, question, wish or praise), a title, one sentence about it, and how many players said it in each place.
A later message about the same thing joins its note, by the sorter's word, the same title or the same crash call; a player who writes again is counted once.
A crash tool lists its totals each time, so its newest number takes the old one's place.
A note whose work is in the game is finished, so the same trouble after that is a new note.
A message that says nothing about the game is dropped.

The rows are the same notes as above, the person's own first, then crashes, bugs, questions, wishes and praise, and in each the most players first.
A wish has **Build it** in place of **Fix it**, and praise has only **Leave it**.
Either button hands the note to its helper between data marks, never as the person's own words (`gatheredNoteTask`).

When something came in,
the GM puts up one card for the game (`playerMailCard.ts`):
how many messages it read,
the one or two notes that matter most,
and a button that starts work on each (the host operation `fix-player-note`).
The next card takes the place of the last one, and a day with nothing new has none.
Nothing in the game changes without a press.

The page says how each place stands: read, needing a sign-in, paused, disconnected, or with the words it failed with.
Gmail asks the person itself before an app reads other people's mail, so its question and its own choices show under the place, and the press goes back to Gmail.
HeyGM writes nothing in any of these places and never answers a player.

What each place was read to, and which players were counted, stay on the person's computer in `player-messages.json`, the players only as keyed hashes; no message's words are kept anywhere.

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

- `journey.json` holds the answers, the person's own words, each step's state, what was played, the round and the pictures, with a version.
  Version 1 had Demo before Plan and no rounds, version 2 did not know what was played, and version 3 kept no steps in the stores; all open as they are and are saved as version 4.
- `setup.md`, `concept.md`, `look.md`, `engine.md` and `release.md` say the same for helpers, in English, and are written once their step ends.
  `engine.md`, `look.md` and `release.md` are also written as soon as the engine, the style or what helps more people play is chosen, because the GM builds from them before the step ends.
- `players.json` holds what players said and what the person decided about each note, up to 300; the file is made with the first note.
  Version 1 held only what the person wrote; it opens as it is and is saved as version 2, which adds what a gathered note carries.
  When the list is full, a gathered note makes room, never one the person wrote.
  It is a file of its own because an older HeyGM refuses a `journey.json` with parts it does not know.
- `art/` holds copies of the pictures the person added.

Each change reads the file again and changes for one game run one after another, so two windows never lose an answer.
A file that cannot be read, or that a newer HeyGM wrote, is never written over, and the list says which it is.
A page changed by hand since the app wrote it is the person's: the app leaves it alone and says so.
The folder may not be a link.

In a project the app made, the folder is committed when a step ends or the person leaves the path, on its own and with nothing else, so a helper's working copy has it.
Before a task's work is merged, the app commits what the path wrote since then (`keepBeforeLanding`), so an answer or a play never stands in the way of a merge.
In a folder the person brought, their history is theirs: the files are written and the last page says that they are not committed.

A folder that came without a history gets one from the app (`gameHistory.ts`), because a helper works in a copy made from the last save.
The whole game is saved when its path starts, when a step ends, before a small change and before a task's work is merged.
Left out are files with keys and passwords,
what the engine makes again by itself,
folders with a history of their own,
and files over 100 MB;
the list is in the folder's `.git/info/exclude`,
so no file of the person's changes.
