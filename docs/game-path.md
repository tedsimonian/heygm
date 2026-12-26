# The path from an idea to a released game

The path leads a person from a first idea to a released game, one question at a time.
It opens from the flag button in the top bar, the button under the greeting, or the command "Make a game", and it is a view of its own over the stage.
Escape leaves it, and everything answered so far stays.

The path guides and never gates:
every question can be skipped, every step can be opened again, and a person who prefers to talk uses the message box instead.
**Help me choose** on any question puts it in the message box as a draft for the GM, and nothing is sent until the person sends it.
The GM is the one agent people talk to; code and older text say first mate.

## The steps

`PATH_STEPS` in `src/shared/game/path.ts` names eight big steps:
idea, prototype, demo, plan, build, polish, release and New Game+ (`live`).
New Game+ is the time after release: listen to players, fix and add more.
The name stays the same in every language, and the screen explains it.
The first three have questions (`OPEN_STEPS`), in smaller steps that `partsOf` lists and the screen names above each question.

| Step | Smaller steps |
| --- | --- |
| Idea | About you, the idea, a mood picture, the size |
| Prototype | The engine, the rough game |
| Demo | The look, the demo |

The engine comes when building starts, and the look only after the rough game, so nobody spends work on art before the game is fun.
Whether the game is flat is asked with the idea, because the engine depends on it.
Someone who starts from a picture is asked for it before the idea.

Prototype and Demo end with the one question nobody can answer at a desk: did someone want to play it again?
That screen drafts the ask to build it in the message box, and the path waits at the same question until the person comes back.
A step whose game nobody has enjoyed yet is saved as skipped, never as done.

The step bar shows the other five so the whole way is in sight, and they cannot be opened yet: after the demo, **Plan the whole game with the GM** drafts that ask.
New Game+ is a loop, so it never shows as done.

A step ends with its checks (`stepChecks`).
A check is done, missing, or not tested: what nobody tried is never called done.
A step with something missing can still be left, is saved as skipped and stays marked in the bar.
Changing an answer that a later finished step rests on marks that step as needing a look, and changes nothing in it (`RESTS_ON`).

## The questions

`questionsOf` lists a step's questions and leaves out the ones the answers already settle: a flat kind of game is not asked whether it is flat.
Every answer is optional and comes from a closed list, except the idea, what happens when the player fails, and the name of an engine the app does not list (`src/shared/game/answers.ts`).

- A mark such as "My pick" shows the choice the app would make, and never makes it.
- The game's languages keep the order they were picked in, and the first is the language the game is written in.
  The screen offers the common ones, and the file may name any language tag.
- A picture the person did not make is kept as a reference for the mood only, and the look page says never to ship or copy it.
- Console is one choice, and a note says that the console maker must accept the person first and that the computer version comes before it.
  An engine that reaches consoles only with outside help says so.
- No question is about money, tax or law.

## The engine step

`suggestEngines` in `src/shared/game/engineRules.ts` offers two engines with reasons, and names any other that is almost as good.
Only the game decides: its type, look, features and platforms.
Cost, license, payment and how well an agent controls an engine never count.
What the person knows, and the engines of their other games, only settle a call within five points of a hundred.
Two engines of one family are never offered side by side, and a game only for the browser always gets one engine built for it.

Below the two suggestions the person can always pick any listed engine, use another engine by typing its name, or use none.
A typed name is matched whole (`engineNamed`): a near match could be a different engine, so it stays what the person typed.
A tiny browser story or puzzle is told that it may need no engine.

The facts are in `src/shared/game/engineFacts.ts`, read from each engine's own pages on the date in `ENGINE_FACTS_AS_OF`.
An id there is the engine's skill folder in the Game craft runbook without `engine-`.
The scores are judgments, not measurements.

## Is the engine here?

People bring their own engine, and HeyGM never installs one.
`engineHere` (`src/core/game/engineHere.ts`) looks for the chosen engine's program by name and in the folders its installer uses, and starts nothing.
It answers found, in the browser, missing or unknown.
Missing means only that it is not in the usual places, so the person can say that they have it.
The page links to the makers' own download page, and the GM can teach the setup.

## The files

`GamePaths` (`src/core/game/gamePaths.ts`) is the one writer of a game's `game/` folder, in the game's own project:

- `journey.json` holds the answers, each step's state and the pictures, with a version.
- `setup.md`, `concept.md`, `look.md` and `engine.md` say the same for helpers, in English, and are written once their step ends.
  `engine.md` and `look.md` are also written as soon as the engine or the style is chosen, because the GM builds from them before the step ends.
- `art/` holds copies of the pictures the person added.

Each change reads the file again and changes for one game run one after another, so two windows never lose an answer.
A file that cannot be read, or that a newer HeyGM wrote, is never written over, and the list says which it is.
A page changed by hand since the app wrote it is the person's: the app leaves it alone and says so.
The folder may not be a link.

In a project the app made, the folder is committed when a step ends or the person leaves the path, on its own and with nothing else, so a crewmate's working copy has it.
In a folder the person brought, their history is theirs: the files are written and the last page says that they are not committed.
