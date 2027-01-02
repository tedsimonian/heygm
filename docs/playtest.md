# Game tests

HeyGM plays a built game on the person's own computer, checks what it saw and saves the proof beside the game.
A game map's play plan starts a run before a merge card goes up (`docs/game-map.md`, "A play plan"); `Playtests.run` is the door.
A game with no map is only watched there (`Playtests.watch`; `docs/game-map.md`, "A game with no map").
`src/core/playtest/playtests.ts` owns every run, `src/shared/playtest.ts` the plan and the report, and `src/core/engines/findEngines.ts` the engine check.

## Permission

Nothing is looked for and no game is played before the person says yes.
Four things open a web game's page without that question:
the picture diary (`docs/game-path.md`,
"The picture diary"),
the basic check of a game with no map (`Playtests.watch`) , a helper's `play` of its page or Godot game from a script, and its `compare` of its page before and after a change (`docs/task-browser.md`,
"Before and after").
All but the Godot game (`docs/task-browser.md`,
"A Godot game") use the hidden page,
which is silent,
takes no window,
keyboard or mouse from the person and reaches only the game's own files,
and the basic check presses no key.
A question for each version of each small job would teach the person to press yes without reading.
Settings lists no result of the basic check, since the merge card shows it.
Looking for engines is one switch, off at first, in Settings → General → Game tests.
The same yes looks for the person's Android emulator.
Playing a game asks at the window each time: Not now, Test, or Test with "Don't ask again for this game".
A yes for good belongs to the project, so it covers every working copy of it, and Settings takes it back.
A Windows program is asked about every time, whatever was said before, because it takes the person's own screen, keys and mouse; that question says so, and says the longest it can take.
The question waits 5 minutes; without an answer the run is `not-tested`.
What was allowed is kept in `playtest.json` in the app's own data on that computer, and an unreadable file means asking again.

## The engine check

The app knows 16 engines by name (`src/shared/engines.ts`) and works with any other, because a plan names only the finished game.
The check looks for program names on the search path and in each engine's usual folders, and takes the newest.
It asks only command-line programs for their version, so no engine's window opens, and it installs nothing.
A program that is only half of what an engine needs counts as missing: MonoGame needs the .NET SDK, and the .NET that only runs programs lists none.
A missing engine shows the maker's own download page and the steps to install it, and the person can point to the folder it is in.
Construct 3 and Twine run in a browser and need nothing.

## Installing an engine

HeyGM never installs an engine: it says how, and the person does it.
`src/shared/engineSetup.ts` holds the steps for each engine on Windows and on Linux, and `EngineSetup.tsx` says them in the person's language, so no agent and no tokens are needed.
A step is one of a few kinds, with only the makers' own names for a file, a menu or a command filled in; a new engine adds its row there and needs no new words.
The steps show under a missing engine in Settings, and on the engine question of the path from an idea to a game.
Every list ends with **Look again** or **Choose folder**, because the check says whether it worked, never the person's word.
An engine that is unpacked, not installed, has no usual folder, so its list ends with **Choose folder**.
RPG Maker MZ has no Linux version, and its step says so.
A person who gets stuck asks the GM with **I am stuck, help me**, which only drafts the message.

## The runner

`playtests.run({ gameDir, plan, game?, signal?, withoutInput?, visit? })` plays one plan and answers its report.
It rejects only for a plan that cannot be played; every trouble of the game or the computer is a result.
One game is played at a time, because two at once make each other slow.
`withoutInput` plays the same plan with its key presses left out, to see its checks fail; Settings does not list that run.
Runs that share a `visit` ask the person once, except that each play of a Windows program asks for itself; a no covers the whole visit.

A result is `passed`, `failed`, `could-not-tell` or `not-tested`.
Any failure fails the run, then any doubt makes it `could-not-tell`; only all passed is a pass.

Each run has a folder of its own in the game's `.heygm/playtests/`, with `report.json`, its pictures and `game.log`.
A report is written in English for the studio; Settings shows each run's result in the person's language, and the GM tells them the reason.
The folder is kept out of git through the repository's own exclude file, never through the project's `.gitignore`.
The report names the commit, whether the working copy was clean, and a fingerprint of the build, so a proof belongs to one build.

## The checks

Every run checks that the first picture comes,
the game stays open,
every step is played,
the picture never freezes,
the frame rate and memory stay inside the limits,
no picture is one color,
the log names no error,
a web game uses only its own files,
and a game with a quit key closes.
A plan adds its own: `moves`, a color moved far enough one way between two pictures, and `changes`, enough of the picture is different.
A step's `waitFor` waits until a color shows, such as the player's own, and is a check with its own limit.
It is how a plan says a world has loaded: the first picture may be a splash screen, and time spent waiting counts neither as play nor as a freeze nor as a leak.
A plan's `seed` reaches a web game as `?seed=` and a seeded `Math.random`, and a program as `HEYGM_SEED`, so the same plan plays the same game.

## The limits

The first picture comes within 20 seconds, no still picture lasts 2 seconds, the game draws 30 frames a second, and it uses at most 2,000 MB and grows at most 5 MB a second.
They are starting points and a plan may set its own.
A slow game on a computer without a graphics card is `could-not-tell`, since the computer may be the reason.
A plan's own check that fails in such a run is `could-not-tell` too, since a slow game gets less far in the same time.

## Web games

A web game runs in a hidden page of the app with its own in-memory site data, no sound, no permissions, no downloads and no other window (`src/main/host/playtestPage.ts`).
The page may load only the game's own files; anything else is refused and named in the `own-files` check.
A frame counts when the game's own step finishes, so a page that still draws while its game is stuck reads as frozen.
Its memory is what the game's own scripts hold, not the pictures and sounds the browser keeps for it.

## Linux games

A Linux game runs on a hidden screen of its own (Xvfb), so the person's screen and keyboard stay theirs.
The runner speaks to that screen directly (`src/core/playtest/x11.ts`): it presses keys, counts drawn frames and takes pictures.
Without Xvfb the run is `not-tested` and Settings says how to get it.
The runner stops only the game's own process group.

## Windows games

A Windows game plays in a window of its own in front of the person's others, never a hidden one: a game that takes the mouse where nobody sees it leaves the person without one.
`src/core/playtest/windowsGame.ts` decides when a key may be pressed, and `src/main/host/gameDesktop.ts` only does what it says.

- It starts once the keyboard and mouse have been still for 3 seconds, and is `not-tested` when 2 minutes bring no such moment.
- It asks Windows to bring the game to the front, and asks again more firmly when Windows keeps the front for the program in use; the person agreed to it.
  Where Windows still refuses, nothing is pressed and the test is `could-not-tell`.
- It presses real keys, and only while the game's window is in front.
- Switching to another window lets every key go, frees the mouse and ends the test as `could-not-tell`; a game that closes one window before it opens the next has 3 seconds.
- A fixed end time, from the plan's own steps and limits, closes the game whatever happens.
- The mouse is freed and its pointer put back after every test, also one that failed.
- The game and all it starts belong to a Windows job that ends with the app, so a crash of the app closes them too.

Pictures start 0.4 seconds after a window opens, because Windows fades it in and what is behind it shows through; a loading time is never shorter than that.
Frames are counted from pictures of the window's part of the screen, at most as many as the screen refreshes.
Where the computer manages fewer than two looks for each frame the plan wants, a low frame rate is `could-not-tell`.

## Android games

An Android game plays in the person's own Android emulator, on a hidden throwaway copy of the first virtual phone they made in Android Studio.
`src/core/playtest/androidSdk.ts` finds the tools, `androidPhone.ts` opens and closes the copy, and `androidGame.ts` plays on it, all through the maker's own `adb` and `emulator`.

- The copy starts with `-read-only`, so nothing a test does reaches the person's phone, and with ports of its own, so an emulator or a real phone in use is never touched.
- It starts afresh each time, which takes about a minute, and is closed after the test; a copy left by a crash of the app is closed before the next test.
- A plan names the `apk` and its `package`; it is installed and opened like any app, and the seed is the text extra `HEYGM_SEED` of the intent that opens it.
- Keys are held on a keyboard that Android's own `hid` tool plugs into the copy, and `press` is a finger on its screen.
  Pictures have the phone's own size, so a plan's `screen` changes nothing.
  They start 1 second after the game's first picture, because Android moves its own bars away then; a loading time is never shorter than that.
- Frames are the times Android itself says a picture of the game reached the screen, so none is missed between looks.
- The log keeps only what the game's own process wrote, and Android's own record says whether it crashed.

Without the emulator, without a virtual phone, or without virtualization the run is `not-tested` with the reason, and Settings has the steps.
A virtual phone the person has open cannot be copied, so the run says to close it first.
`adb` keeps a small server running afterwards, the one Android Studio uses too.

## Not covered


A computer other than Windows or Linux tests only web games.
On Windows, a key held while the app itself crashes stays down until the person presses it once.
A game that needs a real phone, a tablet or a watch is not checked, nor are two fingers at once or an Android App Bundle (`.aab`).
Controllers, sound, real 3D speed and whether a game is fun are not checked.

## Tests

`playtests.test.ts`, `judge.test.ts` and `findEngines.test.ts` use stand-ins.
`playtest.integration.test.ts` plays a small web game and a small Linux game, each good and broken in every way the checks name, and skips a part whose Chrome or Xvfb is not on the computer.
`windowsGame.test.ts` checks when a key may be pressed, against a stand-in for Windows' desktop.
`tests/fixtures/playtest/windows/trial.sh` builds a small Windows game and plays it on a real Windows desktop, or under Wine on Linux: good, broken in each way, taking the mouse, and losing the front.
`androidGame.integration.test.ts` plays a small Android game, good and broken in each way, on a real emulator.
`.github/workflows/android-games.yml` runs it when the Android part or the runner changes, because the emulator needs a computer with virtualization, and it is not one of the checks a merge waits for.
`tests/e2e/playtest.spec.ts` answers the question from the keyboard in the real app and plays both games in it,
through the playtester a source build keeps for its journeys (`PLAYTESTS` in `src/main/host/playtestSymbol.ts`).
