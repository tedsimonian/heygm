# What's new in HeyGM

Every version of HeyGM, newest first.

## 0.8.1 (2027-01-02)

### Fixed

- **Helpers leave your other programs alone**: A helper stops only the programs it started, never one it found by its name or its port. HeyGM now shows a web game from its files by itself, so two helpers at work on one game each see their own copy.
- **Before and after pictures show the real game**: A card’s before and after pictures come from HeyGM’s own look at your running game. A picture from anywhere else is sent back to the helper until it says how it photographed the game.
- **Cards show why a tool refused**: A card that says a tool refused now shows the reason right under it. Before, the reason could stand only in Advanced information.

## 0.8.0 (2027-01-02)

### Better

- **A new game's first version comes straight to you**: HeyGM no longer pays a second AI to check the very first version of a game. You play it first.
- **One check for risky work, not three**: Risky work still gets a second AI's check, but HeyGM no longer tests the same version again after it.
- **Helpers know what changed and where**: Each new job on a game starts with the newest changes and their places, and with who else is working. A helper also hears when another job changes a file it is working in.
- **The GM reads less**: Questions about your settings no longer fill the GM's memory with hundreds of AI models, so each chat costs less.

## 0.7.0 (2027-01-02)

### New

- **Make game pictures with OpenRouter**: Connect an OpenRouter account, then turn on OpenRouter under Image generation in Settings. Your helpers can then make icons, sprites and drawings with it, see-through backgrounds too. Each picture costs a few cents from your OpenRouter balance, so it stays off until you turn it on, and a plan you already pay for is used first. HeyGM picks the service and the model for you, and moves on to the next one when one is not available.

## 0.6.0 (2027-01-02)

### New

- **A Story page that fits your game**: Switch on only the parts your game needs: chapters, quests, lore to find, lines, item words, people and places. A game with chapters shows one line from the beginning to the end. Start with a person, a place or the end, and answer one short question at a time. One button puts a scene in your game, and the page shows where players meet it. Stories you already have stay whole.

## 0.5.6 (2027-01-02)

### Fixed

- **Opening HeyGM no longer starts paid work by itself**: Time while HeyGM was closed, or while your computer slept, no longer counts as waiting. Before, a job left overnight could make your GM start paid work seconds after you opened the app.
- **Models your ChatGPT plan leaves out are not tried again**: When ChatGPT says your plan cannot use a model, HeyGM remembers it for that account, stops offering it, and moves the job on. Upgrade your plan or sign in again and the model comes back.
- **Your GM asks before moving a job to a dearer model**: When a job cannot go on with its model and the next one costs more, your GM now asks you first. A model that costs the same or less still takes over by itself.

## 0.5.5 (2027-01-02)

Small work behind the scenes. Nothing you use looks or works differently.

## 0.5.4 (2027-01-02)

### Fixed

- **Merge directions read the branch they name**: HeyGM reads which branch your merge directions name. A direction that lets changes merge only into a branch it names, such as staging, approves no merge into any other branch, and none into that branch either unless it is main, master, trunk or develop.
- **Only a direction about merging can approve a merge**: HeyGM now reads what each of your standing directions itself says about merging. A direction about how work is done, such as the order of your screenshots, no longer approves a merge. One that forbids a merge, such as “never merge billing changes yourself”, leaves that merge to you, also in a project that merges on its own. Some changes that used to merge by themselves will wait for your click, and the merge card says why.

## 0.5.3 (2027-01-02)

### Better

- **The cost you see first now comes from real bills**: Before a first version starts, HeyGM shows what your own last first versions cost, and what a small 2D and a rich 3D game cost in our tests. Before the next part of a game, it shows what that game's last parts cost. The extra check HeyGM may start is counted.

## 0.5.2 (2027-01-02)

### Fixed

- **A small job can open the guide for careful work**: When you pressed Review first on a small job, its helper could not find the guide for careful work and spent about two minutes looking for it. The guide is now there from the start.

## 0.5.1 (2027-01-02)

### Fixed

- **Stricter checks on what comes from outside**: HeyGM now checks scripts in cards and panels, and the web addresses your code host sends, more strictly and more quickly.

## 0.5.0 (2027-01-02)

### New

- **See what you are changing, big**: Editors put the thing you picked on a big stage, in your game's own art, with the rest in a row under it and its numbers beside it. When your game opens as a page, the running game takes the picture's place. Change a number, press Play with your changes, and feel it before you save.

### Fixed

- **Sliders fill the right way in right-to-left languages**: In Arabic and other languages read from right to left, a slider's color now ends at its handle.

## 0.4.1 (2027-01-02)

### Better

- **Your own checks can ask for HeyGM's Careful record**: On GitHub, a check in your project can name heygm-careful-record. HeyGM then ends a reviewed pull request's description with a hidden line: the version, and that review, testing and documents were completed there. Without such a check, nothing is added. HeyGM no longer writes the lines of another tool, no-mistakes.

### Fixed

- **Warns before a Linux computer runs out of memory**: When a Linux computer has little memory left, your GM now hears about it and can steer the work, as on a Mac, and Activity says so. With System resource scheduler on, new heavy runs on that computer wait until memory is free again. Before, HeyGM said nothing on Linux, and the first heavy run in line started however little memory was left.
- **A task that could not start keeps its cards**: When your GM had put a card on a task before it started, and that start failed or went back in line, the card, your replies on it and your answer were deleted. They now stay with the task.
- **Letters beyond English stay whole on Windows**: A command a helper runs on Windows, such as a progress note, now keeps Polish, Cyrillic and Chinese letters. Before, those letters lost their marks or turned into a replacement sign before the task saved them.
- **Cleaning up a project’s Git folder keeps the last copy of your work**: After a fetch, HeyGM packs a project’s loose Git files together so the folder stays small. When another Git cleanup in the same project stopped or failed meanwhile, commits that were not packed yet could be lost. HeyGM now removes a file only once a finished pack it wrote and read back holds it, and packs nothing while it sees another cleanup there. Starting and closing tasks in a large project no longer waits for that cleanup.

## 0.4.0 (2027-01-02)

### New

- **See how to send an update to each store**: Once your game is out, New Game+ on the Roadmap shows the steps for each of your stores: try the update yourself, send it to players, post the patch notes, and go back if it breaks something. A button opens the store's own page for most steps. You send every update yourself.

## 0.3.4 (2027-01-02)

### Better

- **Branches for new jobs start with heygm/**: When a helper starts a job, HeyGM makes a branch for it in your game's repository. Its name now starts with heygm/, such as heygm/add-loot-drops. Jobs that already have a branch keep their name.

### Fixed

- **The small preview of a job shows its words whole**: Point at a helper and a small preview of its job opens. Beside a long AI model name or a long branch name, the word Difficulty and the checks' time could be cut off. Now they show whole.

## 0.3.3 (2027-01-02)

Small work behind the scenes. Nothing you use looks or works differently.

## 0.3.2 (2027-01-02)

Small work behind the scenes. Nothing you use looks or works differently.

## 0.3.1 (2027-01-02)

Small work behind the scenes. Nothing you use looks or works differently.

## 0.3.0 (2027-01-01)

### New

- **See how well each round of building went**: When a round of building ends, a card on the Roadmap shows how many parts passed the first time, what the judge sent back and what a finished part cost, beside the round before. It also names one thing to fix. Press Add the check, and a helper adds a check that catches the same mistake by itself next time. The numbers of every round are in Settings, AI and spending, under All the numbers.

### Fixed

- **Reset on Windows leaves your own project folders alone**: On a Windows PC, Reset HeyGM now keeps every file of a project you added from your own folder. Before, finishing the reset could empty that folder, even work you had not saved anywhere else.
- **A Windows PC that runs work keeps up with your instructions, skills and hooks**: When you change your own instructions, skills or hooks, a Windows PC that runs work for your GM now takes the change, also when files of its saved copy went missing. A PC in that state puts itself right the next time it connects.
- **Secrets after a space are hidden in what a helper shows**: A password, token or key that a command takes as a separate word, such as the value after --api-key, is now hidden on the task, as it already was after an equals sign. So are the next entry of a quoted list and the password inside a connection address. A helper’s report is kept with its secrets hidden too. The saved conversation file still holds what a command printed, so replace a secret that was printed.
- **Keys from your other tools no longer add AI models**: When your computer has a key such as OPENAI_API_KEY or GEMINI_API_KEY set for another tool, your accounts and your GM now use only the providers you signed in to or defined in models.json. Before, your GM could pick one of those models by itself and run on that key. A GM already on such a model moves to one of your own at its next start.
- **Every card button that discards a task asks first**: A button that would end a task without merging now reads Discard and asks you to confirm before anything happens, on every card. A card can no longer send your answers, or your Not now, into a discard.
- **Your yes for one change no longer brings in another**: When a helper moved a change you had approved onto another task’s work, your yes could move with it, even if you had never approved that other work. Both could then merge. Your yes now moves only onto work already approved for the same branch.

## 0.2.0 (2027-01-01)

### Better

- **Version numbers are short and plain**: A version is now three numbers, such as 0.2.0, with nothing after them. Everything below 1.0 is a beta. The page of each version on GitHub starts with what is new.

## 0.2.0-beta.22 (2026-12-29)

### Fixed

- **A stopped job no longer says it is being worked on**: When a job stops, for example because the app closed twice while a helper was busy, its current step now says that nobody is working on it.

## 0.2.0-beta.21 (2026-12-29)

Small work behind the scenes. Nothing you use looks or works differently.

## 0.2.0-beta.20 (2026-12-29)

### New

- **Every version of your game is opened before you see it**: HeyGM now opens a game that runs in a browser by itself each time a helper finishes. It sees whether the game starts, stays open, freezes, shows a picture and reports errors. A broken one goes back to the helper before it reaches you. This uses no AI and never touches your keyboard. The Game check on the card says what it saw, and says so when it could not open the game.
- **Let the parts of your plan follow each other**: When you approve a game's plan, HeyGM asks how you want to build it. Play each part with me stops after every part. Keep building puts each checked part in the game and starts the next one, with no click from you. It stops and says why when a check fails twice, the judge finds something against your vision, a question or a cost limit needs you, or the plan is built. Turn it on or off for each game on the Build page. Settings, GM and helpers, has the choice for new games.
- **HeyGM gathers what players say about your game**: On New Game+, press Choose the places and name where your players talk: Discord, Slack, Gmail, Steam reviews, Sentry, BugSplat, Firebase Crashlytics or another tool you connect. Once a day, or as often as you choose, HeyGM reads what is new there. The same problem becomes one note, with how many players met it and where, sorted into crashes, bugs, questions, wishes and praise. When something new came, your GM shows a card with what matters most, and one press starts a helper on it. HeyGM only reads: it never answers a player, and nothing in your game changes without your word.
- **Connect the places where players talk and crashes land**: Settings, Games and tools, Other connections has a new row named Player messages and crash reports. It connects Discord, Slack, Gmail, Sentry, BugSplat and Firebase Crashlytics, or another tool you like. Connect a place once, and each game picks the places it reads. Steam reviews need no connection.
- **A second AI holds each version against your vision**: When a helper finishes a version, another AI that did not build it reads what changed against your vision page. A line it goes against sends the version back to the helper once. If the doubt stays, the card shows your line and what a player would meet. It only advises, so you can always go ahead. Turn it off in Settings, GM and helpers.

## 0.2.0-beta.19 (2026-12-29)

### Fixed

- **One message about another GM is right in ten more languages**: When HeyGM cannot clear everything another GM set up on a computer, the message now says GM in every language.

## 0.2.0-beta.18 (2026-12-29)

### Fixed

- **Text to copy stays on the card**: When a helper writes something for you to copy, such as a reply to send, it now always stands on the card with its Copy button. You can also point at pictures in Advanced information and leave a note on them, and a press on that note brings the picture back.
- **Settings show their questions where you can answer them**: When you add a computer by its address, HeyGM's next question now shows up right away. Cancel and Escape close the list of AIs, and removing a runbook asks in a line you can read.

## 0.2.0-beta.17 (2026-12-29)

Small work behind the scenes. Nothing you use looks or works differently.

## 0.2.0-beta.16 (2026-12-29)

Small work behind the scenes. Nothing you use looks or works differently.

## 0.2.0-beta.15 (2026-12-29)

Small work behind the scenes. Nothing you use looks or works differently.

## 0.2.0-beta.14 (2026-12-29)

Small work behind the scenes. Nothing you use looks or works differently.

## 0.2.0-beta.13 (2026-12-29)

Small work behind the scenes. Nothing you use looks or works differently.

## 0.2.0-beta.12 (2026-12-29)

### Better

- **Game advice from people who ship games**: Your helpers now learn racing games from the makers of Burnout and Mario Kart World, dialogue from the studio of 80 Days, and luck, saving and online play from the studios and researchers who worked it out. Every lesson names its source, and what is HeyGM's own judgment says so.

## 0.2.0-beta.11 (2026-12-29)

Small work behind the scenes. Nothing you use looks or works differently.

## 0.2.0-beta.10 (2026-12-29)

### Fixed

- **Closing HeyGM no longer loses what you typed**: Words you typed and did not send are still there when you open HeyGM again, however you closed it. That goes for the message box with its pastes, files and pictures, for your answers on cards, for lines to a helper, and for the big text boxes when you make a game or write its story.

## 0.2.0-beta.9 (2026-12-29)

Small work behind the scenes. Nothing you use looks or works differently.

## 0.2.0-beta.8 (2026-12-29)

### New

- **See your game while it is being built**: While HeyGM builds the first version of a game that runs in a browser, the studio shows pictures of the real game: the first one as soon as it runs, then a new one when it gets better. Press Play it now to try it before the work is done. HeyGM takes the pictures itself, so they use none of your AI plan.
- **Short cards, and a quest list for every job**: A card now shows a picture and a few words, and every other detail waits in Advanced information, a panel beside the card with its own tabs. A change that could break something wears a clear warning and asks you once more before it goes into your game. A job's page is a list of steps beside its newest picture: press a step to see what happened in it.
- **Your steps in each store, one tick at a time**: In the Release step, pick where people will get your game. itch.io, Steam, the Epic Games Store, Google Play and your own website each have a short list: what to do, what it costs, how long you wait and what the store keeps. A button opens the store's own page. You press publish yourself.
- **Turn what players say into fixes**: Write down what people said about your demo, one thing on each line. Each one gets its own row: press Fix it to start a helper on just that, Next round to be asked again later, or Leave it. A row says it is in your game only when it really is. When a helper finds nothing to change, the row says so. The list also waits for you while you build the next round, and in New Game+, after release.

### Better

- **See what a new game may cost before it starts**: Start from an idea now asks first. It shows your idea, about how much AI a small first version uses, and the amount where HeyGM stops and asks you. Nothing runs until you press yes. You can change that amount from the same place.
- **Know more before you pick an engine**: When you choose an engine for your game, HeyGM now says if its editor does not run on your computer. If you are new to code and want realistic 3D, it suggests one small level first. You can still pick any engine.
- **See every AI model you connected, sorted by company**: The lists for your GM and for story text now show the models of every account you connected, each under its company's name, older models too. If a model is missing, a button under the list opens the page where you connect its account.
- **A tidier top bar**: Studio, Roadmap, Story and Editors now stand in the middle of the window. Find is a magnifying glass and Settings is a gear, which makes more room. Rest the pointer on one to see its name and its key. A new version's button now stands on the left, beside your game.
- **Keys look like keys, and you can change them all**: Every key HeyGM names is now drawn as a key, like in a game, so you can spot it at once. Settings, Keyboard and voice, Keyboard shortcuts lists every shortcut in groups. Press Change key to pick your own, and the drawn keys follow. Right Shift can be your talk key too. With Ctrl or ⌘ shortcuts, you can type at any time on Home, and the words go into the message box. If you never chose a key style, you now start with Ctrl or ⌘ shortcuts; the single-letter ones are still there as Vim.
- **Resume your game, and see which step it is on**: The button under your studio board now says Resume and your game's name, with the step you are on as a small badge. Play is green and stands beside it. New Game stands apart on the right, so you do not press it by mistake.
- **Settings you can find your way in**: Settings now has eight pages instead of fourteen. Each one shows the few options most people change; More options opens the rest, and nothing is gone. The search box finds an option by its new name or its old one.
- **Say what must stay true, and use art you already have**: Three new questions wait under “Answer more questions”: what must always stay true in your game, the weakest computer or phone it must run on, and how many things move at once. You can also show the GM a folder of art you already have: HeyGM reads it, so a look costs little. After your first demo you can ask the GM if the game is worth making.
- **A quiet studio, with chat and panels one press away**: Your studio shows the board and a few buttons. Press Talk to your GM to open the chat, or Panels for Activity, Tasks and more; they open on the right, one at a time or two together. Your GM says in a few words what it is doing. To keep the message box and the panels open all the time, switch on Keep everything open on the studio in Settings, Appearance.

### Fixed

- **Big text boxes use their whole width**: In the big text boxes of the game steps, your words now start at the left edge. The paperclip and the microphone stand in a row under them.
- **The page that asks for your AI is easy to read again**: When no AI was connected and helpers were already on your board, the words "Let's connect your AI" lay over the names on the board. Now the board makes room for them, and it comes back as soon as an AI is connected. Open side panels no longer cover that page. In a small window, your game's button keeps its number and arrow, the panels you open show over a large question, and Panels stays marked while the panels are open.
- **Clearer words for an engine HeyGM does not list**: When you use an engine that is not on the list, HeyGM says that it has no guide for it yet and will check more as it goes. Before, it promised to read the manual and make a tiny test first, which nothing made sure of.
- **Saving an editor never overwrites a helper by accident**: If a helper changed the same number while your save was still finishing, your next save could replace it without asking. Now HeyGM shows both numbers and you pick. A change also stays with the right power or item when a helper adds a new one above it.
- **A job you discard leaves nothing in your game's notebook**: What a helper writes down about your game now waits until you add its work to the game. Discard the job, and your game's notebook stays as it was.
- **The Roadmap stays on the step you press**: When you opened the Roadmap and quickly pressed a step, the page could jump back to the step your game was in. Now it stays where you went. The same goes for a question or the list of decisions.

## 0.2.0-beta.7 (2026-12-29)

### New

- **See how your game connects**: Editors now has a picture of how the parts of your game lead to each other, such as which enemies drop a sword and which set it belongs to. Press anything to see what a change to it touches, and open it from there. It also points out what is broken, such as an item no enemy drops. HeyGM draws it from your own game’s editors, so every game gets its own, and it uses no AI.

## 0.2.0-beta.6 (2026-12-29)

Small work behind the scenes. Nothing you use looks or works differently.

## 0.2.0-beta.5 (2026-12-29)

Small work behind the scenes. Nothing you use looks or works differently.

## 0.2.0-beta.4 (2026-12-29)

Small work behind the scenes. Nothing you use looks or works differently.

## 0.2.0-beta.3 (2026-12-29)

Small work behind the scenes. Nothing you use looks or works differently.

## 0.2.0-beta.2 (2026-12-28)

### New

- **Try a change before you save it**: An editor can now show what a change does before it goes into your game. Press one button, such as “Defeat Ash Knight”, and see what drops. Bars beside it compare your game now with your change: how often the best weapon drops, how many cards a fight takes, how long a lap is. It uses your game’s own rule, made for your game by your GM, and changes nothing until you press Save. Editors now also work for a small web game you open by double-clicking.

### Better

- **HeyGM looks the same on Mac, Windows and Linux**: The Mac window now has the same bar, buttons, background and settings as Windows and Linux. Arrows and key pictures are drawn in the same shape on every computer. The Mac settings Window wash and Show in dock are gone.

## 0.2.0-beta.1 (2026-12-28)

### New

- **Bring your own skills and plugins**: Paste the address of a skill or plugin in Settings, Runbooks, even one made for another AI tool. HeyGM checks it and shows you a card: the skills it brings, the programs inside, the outside tools it wants, what is left out, and about how many tokens it costs. Nothing is added until you say yes, and you can remove it in the same place.
- **See finished work your game does not have yet**: All work now lists finished work whose changes are saved but not in your game. Add it to the game, or leave it out; nothing is deleted.
- **Your helpers keep your game's art and sound in order**: Helpers now keep your game's pictures, 3D models, sounds, music and fonts in one art folder that suits any engine, with a record of where each came from and what its license allows. Files are checked, then copied into your engine's project, and the game's credits are written for you. Point them at a folder of assets you bought and they bring in what you pick. Settings → Intelligence has two new rows: ask before paid art or sound costs more than an amount, which starts at $1, and ask before every new 3D model. Tasks on your other computers do not have this yet.
- **HeyGM picks a coding language that fits your game**: HeyGM now knows which coding languages can reach the places you want to release your game, picks one for you and says why in one sentence. You or your studio can always choose differently.
- **Get help bringing your game to a console**: Ask about Xbox, PlayStation, Nintendo Switch or Steam Deck. The crew tells you if your engine can get there, how to sign up, what to test on your own computer first, and how each maker checks a game. You sign up and send the game yourself.
- **See and change every decision about your game**: Open your game and press Show the decisions. You see each decision, who made it and why. Change or remove one, and the helpers working on that part are told.
- **See and change your game's systems on editors**: Ask your GM for an editor, and one part of your game gets its own screen: powers as cards, a talent tree you can drag and join, XP for each level, loot drops or a map to paint. Editors work together the way your game does: an enemy’s loot picks from your items, an item picks its set, and a press opens it there. Effects, waves, decks and “when this happens, do that” are lists of your game’s own kinds. Add your own properties and switch them off where they do not apply. Nothing changes until you press Save: then it goes into your game’s own files at once.
- **HeyGM checks your game before it asks you**: Give a game a map of its own checks, and HeyGM builds, tests and plays every finished version itself. A version that fails never reaches you. The card says plainly what passed and what nobody tested.
- **Make your game speak more languages**: Ask for your game in another language, and your helpers plan it, keep the game's words in language files, write a draft translation and check that nothing is missing. It says which languages a real reader still needs to check.
- **Your next game remembers how you like to work**: When you start another game, HeyGM shows what you picked last time, and one press uses it again. If you pick the same answer in two games, it asks whether to remember it. You can still choose something else, forget any answer, or turn the suggestions off.
- **Make games people play together**: Ask for a multiplayer game, and HeyGM helps you pick how players connect, tries the game on a bad internet connection and says what nobody has tested yet. It can also read your match results and tell you which choices are too strong, or that it is too early to know.
- **Every game has a notebook of your decisions**: HeyGM now keeps the decisions about your game in a notebook in the game's own folder on your computer. Every helper reads the newest version, and when something changes, only the helpers working on that part are told.
- **Turn an idea into a game plan, one question at a time**: Press the flag in the top bar to make a game. Start with your idea, build only the core of the game to see if it is fun, then plan it and build one part at a time, showing each part to people. When the game is whole, polish it, release it yourself with the GM beside you, and come back to hear your players and add more. HeyGM suggests two engines that fit your game, and you can always pick another, type the name of one it does not know, or use none. Skip any question and come back later. Your answers are saved in your game's own folder.
- **HeyGM plays your game before it asks you**: A game's own checks can now include a play plan. HeyGM asks you first, then presses the keys and looks at the screen like a player. It also plays once with no keys, to be sure the check notices the player. This works for web games, for Linux games on Linux and for Windows games on Windows.
- **Start a game on Home, and play it from HeyGM**: Home now asks what game to make. Type, talk or add pictures, and press Start from an idea; or choose the folder of a game you already have. The Roadmap shows the eight steps, with one button for the next thing. When there is something to play, Play opens it, and only then HeyGM asks if it was fun. Every question lets you describe your own answer, and questions of taste can show you new choices.
- **See or play your choices before a game system is built**: When a new part of your game could work in several ways, HeyGM can show you pictures of each way, or a tiny demo: a few choices and one button, such as Drop loot, that shows what falls out. Move the numbers, press again and pick. Small changes stay quick: they get neither, unless you ask. Open the details if you want to know how it works.
- **HeyGM can find your game engines and ask before testing a game**: Settings → General has a new Game tests section. Turn on Look for game engines and HeyGM lists the engines it finds on your computer, with a link to the maker's download page for each one it does not. Before HeyGM plays a game to test it, it asks you first: Not now, Test, or Test and don't ask again for this game. Web games and Linux games are tested out of sight, so your screen and keyboard stay yours. The same section lists the latest results.
- **Connect your game tools**: Settings → Integrations has a button for Unity, Unreal Engine, Godot, Blender, PixelLab, Tripo, ElevenLabs and Meshy. You use your own installed programs and your own accounts. An action that may cost credits, such as making a 3D model or a voice line, asks you first every time and says it may cost money.
- **A second AI checks high-risk changes before you add them**: When a finished change is rated high on any risk, another AI now reads it first, and you are asked to merge only after it passes. This also covers games kept only on your computer. To skip it, set that task's rigor to Default or Quick.
- **Your whole studio on one board, with your GM in the middle**: Ten work areas stand around your GM: Game design, Story, Levels, UI, Sound, Art, Animation, Code, Tests and Release. The board grows as more helpers join. Your other computers plug in on every side. Press an area or a computer to see who works there, each helper called by its work, such as Art guy. Scroll to zoom, drag to move, and press Reset view to go back. HeyGM remembers the view you like.
- **HeyGM shows you how to install a game engine**: When the engine you picked is not on your computer, HeyGM now shows the steps to install it on Windows or Linux, in your language. Press Look again and HeyGM checks that it worked. HeyGM installs nothing by itself. Find the steps in Make a game, or in Settings, General, Game tests.
- **Installs show one button, one line and one bar**: The first screen now asks one thing at a time: sign in to Claude, or press Set up Claude and watch the bar fill until it is ready. Other AIs and other computers wait one press away. Settings has one Add an AI button, a new HeyGM version shows as a word in the top bar, and Git for Windows installs in a HeyGM window with the same bar.
- **HeyGM tells you when a new version is ready**: On Windows and Linux, press Update and HeyGM gets the new version for you, with no new install. On a Mac, HeyGM tells you when a new version is out and opens the page to download it, because it can’t update itself there yet. Your games and settings stay.
- **See your game's characters as plain shapes, side by side**: Helpers can draw a set of sprites, such as all your enemies, in one flat color at the size they are played at, and point out pairs whose shapes nearly match. You see early which ones players could mix up, before anyone paints them.
- **Your story as a storyboard**: Story opens on your scenes in order, chapter by chapter, and each one says whether it is approved or waits for you. World holds your characters, places and rules. A page opens to read first: approve it, edit the words, or ask for help. With no game yet, one press starts making one.
- **Pick your writing AI by a blind test**: Two to four of your AIs write the same short moment. You read the texts without names, pick the one you like, and then see who wrote it. That AI writes your story from then on. Each one uses one short answer from your own plan.
- **A story screen that fits your game**: Tick how your game tells its story, and Story shows only those tools: scenes, things to find, lines people say, and people the game makes up. Change tools whenever you like; one you put away keeps its words. Lines and made-up people use no AI and cost nothing.
- **Write your whole story in one place**: Write is one page for everything. Names with a page get a line, a likely typo gets dots, and a name with no page gets dashes and one press to make it. Find them in my words asks your writing model once for what must stay true, and nothing is kept until you press Keep.
- **Write your game's story, and have everyone follow it**: The new Story screen keeps your characters, places, words, lore, secrets, chapters and scripts, all connected to each other. AI can suggest, and only you approve. Your GM and its helpers read the pages you approved before they build.
- **Point at a story word to see what it is**: Names from your story are underlined as you write. Point at one, or press it in the list beside the page, to see who or what it is, what it is connected to and the scene it first appears in.
- **Pick the AI model that writes your story**: In Settings → Intelligence, Story writing model lets you choose any model you have connected. Each one has its own voice, so try a few.
- **A calmer studio that shows what matters now**: Home shows your studio and one line: what needs you, what has a problem, what is finished and what is being worked on. Finished news waits in Finished until you look, All work lists every task by what it needs, and the top bar uses words: Studio, Roadmap, Story, Find and Settings. Tasks and Activity stay closed until you open them.
- **HeyGM tests Android games on your own emulator**: If you have the Android emulator from Android Studio, HeyGM can now play your Android game on it. HeyGM asks you first, then opens a hidden copy of your virtual phone, plays the game, checks it, and closes the copy. Your own virtual phone does not change. If you do not have the emulator, Settings, General, Game tests shows how to get it.
- **See what your AI spends, and how to spend less**: Settings, Usage now shows about how much each tool and skill costs, for all your work, one project or one task. A new list, Ways to spend less, points at what stands out, such as one task that used a lot, and gives you a button to act on it. Counting starts the day you get this version.
- **HeyGM can test Windows games on your computer**: On Windows, HeyGM can now play a built Windows game to check it. It asks you before every test and says the longest it can take, because it uses your real screen, keyboard and mouse. The game opens in a window you can see. Switch to another window to stop the test. HeyGM closes the game at a fixed time and always gives you the mouse back.
- **HeyGM explains its own words**: Words such as art guy, working copy and allowance now have a dotted line under them, in what your GM writes, on cards and in Settings. Rest on one to read what it means. Find “HeyGM words” to see them all in one list, or to turn the lines off.

### Better

- **A calmer board without group boxes**: The boxes named Design, Sound, Art and Build are gone from the studio board. Each area keeps its own name, and a cartridge's color still says the kind of job.
- **Cards that say one thing at a time**: A card shows who asks, the question, its first words and a whole picture that follows your window's size. Finished work shows its picture first. The rest waits behind Read more, and codes, models and costs wait behind Details. Write your own answer in the box, or press Other choices to get new ones. A card that opens by itself waits a moment before its buttons work, so a click meant for something else never answers it, and No limit asks once more.
- **Wrapped looks like your studio**: The Wrapped picture has the studio's letters, square tiles and helpers, and says heygm.dev at the bottom.
- **HeyGM looks like a game studio**: Your GM is now a red game console, and each helper is a game cartridge on its table. A cartridge clicks into the slot of its job (Art, Story, Levels, Sound, Code or Tests), pops up when it needs you, rests in the case, and goes home for a star when it is done. The whole app has new letters, soft dark and light colors, and buttons to match.
- **Every cartridge shows its job, its model and how hard it thinks**: The color of a cartridge now says the kind of job: orange for design, blue for sound, pink for art, green for building. Its label names the AI model, and one to five plus signs say how hard the model thinks.
- **Finished work is put away in a case**: When a job is done, its cartridge shows a check, comes out of its slot and goes into a case beside your GM. The case counts what is finished. Press it to open the lid and see the list.
- **Your game stays the game you described**: What you answer before the first version is saved with your game, and everyone who adds to it later reads it first. If your game tells a story, Make a game now takes you to its Story pages before the work starts. You can also pick horror, farming, racing, sports, rhythm or idle as the kind of game.
- **Picture questions come one at a time**: A card with several picture questions now shows one question on each page, with a box for your own words. Help me choose asks about that question, None of these asks for new choices, and Pick the rest for me takes the suggestions. The last page lists every answer, and a press on one changes it before anything is built.
- **A game is built one round at a time**: When you approve a plan for a game, the first part is built and the Roadmap goes on to Build. The next part no longer starts by itself: it waits there for your yes, so you can play what was built first.
- **Meet your GM**: The agent you talk to is now called the GM, everywhere in HeyGM and in every language. Your saved work and settings stay as they are.
- **HeyGM has its own icon**: The app now shows the GM's console, a small red game console with a smiling face, in your taskbar, your app list and the top bar on Linux.
- **Review first, also for games on your computer**: The Review carefully button is now called Review first. It also shows on changes that merge on your computer when a risk is rated medium or higher. One press asks one other AI to check the work; then the merge card comes back.
- **See how an install is going**: When HeyGM installs Claude Code or the Codex CLI for you, it now shows each step and the time so far, then says if it worked or what went wrong. You also get a notification if you are in another app. The welcome page can now install them too, and explains why Windows needs its own Claude Code when yours is inside WSL.
- **One look for every button, list and box**: Dropdowns, checkboxes, sliders, switches, buttons and text fields share one look made for HeyGM, in Dark, Light and every theme. The small text is larger, groups in a dropdown stand in a box under their own name, and Escape closes an open list without leaving the page.
- **Small ElevenLabs jobs follow your limit for paid jobs**: A helper's speech, sound effect or music job goes ahead when its listed price fits the limit you set in Settings → Intelligence. Small jobs add up, so a long batch still asks you. A job with no known price, such as one on PixelLab, Tripo or Meshy, asks every time.
- **Pick your game's answers from pictures**: The eight questions before your first version now fit your kind of game, and most show small pictures of your own game to choose from. Press the one you like, add a few words if you want, or skip a question to take the suggestion.
- **Small changes to your game cost much less**: Played your game and want one small thing different? Say so on your game's page and press Make this change. A plain AI does it at once, with nothing extra for it to read, and you say yes on its card before your game changes. In our tests this took about a quarter of the tokens of before, with equal results.
- **See your whole game on one Roadmap**: Path is now called Roadmap. The eight steps of your game are cartridges on a circuit board, and the GM stands on the step you are in. Each step says Done, You are here or Up next. What you can choose now is in one box beside the map, with one yellow button, so you do not have to scroll to find it.
- **One name for your helpers**: The app now calls the agents that work for your GM helpers, in every language, and one helper by its work: art guy, story guy, sound guy. Your GM's cards say GM at the top. Settings, Community shows HeyGM on GitHub; Discord and X stay hidden until HeyGM has pages there.
- **Settings buttons do what they say**: Remove all asks before it signs you out of every site, and a game tool that needs your project's folder lets you choose it. Settings no longer offers phone apps, a privacy page or an update that do not exist yet, and every switch has a name for screen readers.
- **Small game jobs start right away**: Ask for one fix or one feature in a small game, and one helper does it from start to finish instead of planning first. It uses fewer tokens and tells you what it chose.
- **Your first version starts with eight questions**: Press the build button under Prototype in Make a game, and one helper asks you eight short questions about your game before it builds. Every question comes with a suggestion, so you can also say yes to all of them.
- **Start a game from an idea, or from a game you have**: Make a game now opens with two clear choices. Start from an idea takes your whole idea, however long, with pictures and files to look at, and Help me find an idea fills one in for you. Every text box on the way has a microphone button, and no text is ever cut off.
- **Find looks inside your game**: Find in the top bar now finds scenes, characters and places from your story and your helpers' work, next to cards, settings and things to do.
- **Names are found in more places**: Story names are underlined in every story field, in any case, and in names of two words. Connections fill themselves in when two names share a sentence, and show you that sentence.
- **What you used, this week first**: Usage opens on this week: how much you used, what it went to and what stands out. All other numbers wait behind one click.
- **Automatic jobs in one simple list**: Each job has a switch to turn it on or off. A job's page asks two things: when, and what your GM should do. You can type, talk or add files, and words you did not save yet are still there when you come back.

### Fixed

- **A task that only answers asks before it changes anything**: When you ask a question, the task that looks for the answer now asks you before it changes or sends anything through a connected service, even where you chose Always allow for other work. Allow for this task still lets that one task go on. Before, a saved Always allow let it act without asking.
- **A task you stop at its cost limit rests on the board**: When you pressed Stop here on a task that reached its cost limit, its helper still stood at its work area as if it was working. Now it goes to the resting tray until you press Start. The card now says that the task moves to Backlog.
- **The newest message no longer hides parts of the board**: In a low window, or with bigger letters, a mostly empty gray box above the message field could cover names on the board, such as Art and Build. The box is now only as tall as the newest message.
- **Reminders and messages survive a clock change**: If this computer's clock was ahead for a while and is then set right, repeating reminders and waiting messages now carry on. Before, they stayed silent until the wrong time came around.
- **The cost limit counts a finished plan with its rounds**: A plan that closed once you approved it no longer drops out of the cost limit. The plan and the rounds built from it now share one limit, and the card that asks names the plan. Allow more raises the limit for all of them.
- **Claude's costs arrive while a job runs**: HeyGM counts what a Claude job spends after each step again, instead of only when its whole turn ends, so the cost limit can stop a long job in time.
- **The cost limit counts every round built from a plan**: When the GM builds a round from a plan you approved, the plan's cost and the round's cost now count together. Before, the round started with a full limit of its own, so a $0.50 limit let a plan and its round spend about $2.
- **Allow more no longer jumps far past a small limit**: A job you gave a $1 limit now offers Allow $1 more. Before, it offered $50 more. To allow another amount, still reply on the card.
- **A merge card says when the cost limit stopped its work**: Pressing merge while a job is stopped part way at its cost limit now tells you to answer the limit card first. Before, nothing seemed to happen.
- **A card's red refusal goes once the card is rewritten**: When a card would not take your press, the red words saying why now go as soon as the card shows something new. Before, they stayed under a finished job that was ready to merge.
- **The merge key never presses Discard**: While a finished job's merge is held back, its card leaves the merge key unused. Before, Discard moved onto that key.
- **HeyGM knows its own game notebook**: HeyGM no longer calls a game's notebook or game map a file it does not read, so nobody moves them away. A file that changes nothing is named in Settings only, never on a card.
- **A game folder you bring in gets a history**: When you start from a game folder that has no history, HeyGM now saves all its files first. So a helper sees the whole game, and Add it to the game works. Keys, passwords, files over 100 MB and what your engine makes again by itself are left out.
- **My games stays open when you press it early**: When you pressed My games while your game was still loading, the path could jump back to that game. Now the list stays open.
- **Your idea is kept while you connect your AI**: If you type a game idea before an AI is connected, HeyGM now takes you to the page where you connect one, and your idea is still in the box after that. And when you press No, just talk, the GM knows that you only want to talk, so it does not start its questions for a new game.
- **A merge asks you when the app cannot tell whether you allowed it**: When you gave directions about merging and the app cannot tell whether they allow a change, or could not read them, the merge now waits for your click, also in a project that merges on its own. The card says why it asks. Before, the app could merge it.
- **Merging works when Git has no name set**: Accepting a finished build now works on a computer where Git has no name or email set. HeyGM signs that one merge itself, uses your own name when you have one, and never changes your Git settings. When Git refuses a merge for another reason, HeyGM no longer says two pieces of work changed the same place; the task's Activity tab shows Git's own reason.
- **Your own panels show your last save**: If you saved a panel you made while HeyGM was still loading an earlier save, the panel could keep showing the older one. Now HeyGM picks up the last save.
- **A command that prints without end no longer fills your disk**: The full output of a command is now kept up to 64 MB, with its start, its end and a line saying how much was left out. Letters outside English also no longer break when they arrive in two parts.
- **The app starts again when temporary files get in the way**: A missing or full temporary folder no longer makes the app say your data comes from a newer version. On Windows, read-only temporary copies left from keeping a copy on another computer no longer stop the app from starting.
- **An empty story page can no longer be approved**: Approve waits until a page says something, and the page tells you so. The arrow keys in Add a page now open the list; before, each press added an empty page.
- **Your GM and your writing model know your story**: The GM reads the story pages you approved when you ask about your game's story. Help me write now also knows the pages that name the one you are on, and the ones you have not approved yet. Words typed just before you close HeyGM are saved.
- **Edit the words puts the cursor in your story**: Press Edit the words and type at once. An approved page with a new suggestion now says both. An AI no longer suggests a second page with a name that already waits for you.
- **Several Windows problems that stopped tasks are fixed**: On Windows, tasks can read a project on GitHub by its full path, heavy commands that go through the command prompt run instead of opening an empty one, your personal instructions update on your other computers, no stray folder of hook scripts appears in a project that uses large file storage, and a failed save of an event no longer damages the next one.
- **Helpers work in the right place on the home screen**: Helpers now go to the place that fits their job, such as Art for a new character or Sound for music. The picture on their label also shows new kinds of work: game design, UI, animation and release. Before, almost every helper went to Code unless you had made your own tags. A tag you set yourself still wins.
- **Work on your other computers is safer when something goes wrong**: A full disk here no longer loses the end of a turn that ran on another computer. One computer that is asleep no longer holds up messages to every other task. A copy kept on another computer no longer drops a file that could not be read for a moment. A task's conversation keeps its latest steps when it comes back from another computer.
- **An empty task record no longer removes your working copies**: When the app starts and its record knows none of three or more working copies on this computer, it now keeps them all, deletes no branch, and says so in the feed. Before, it took every one of them for a leftover and removed it.

### Removed

- **Helpers no longer circle**: The old spinning character, the circling helpers, and their galaxies, black holes and meteors are gone from the desktop app. A helper now moves only when something happens to its work.
