# The game map

A game map is one file in a game's own folder, `.heygm/game-map.json`, that says how to open the game, how HeyGM checks it and what a player can do.
Each step is a plain command, so any engine fits, and a game with no engine too.
HeyGM runs the map's checks itself on the exact version a crewmate offers, before its merge card goes up, so the result is a fact the app saw and never a crewmate's word.
A game with no map gets the basic check below, and a project that is not a game is delivered as before.

## The file

`gameMapSchema` (`src/shared/factory/gameMap.ts`) is its one definition,
and the `game-map` skill (`resources/runbooks/game-craft/skills/game-map/SKILL.md`) teaches a crewmate to write one,
with an example.

- `checks`: 1 to 20 checks, each with an `id`, a `kind`, `what` it proves in words for the person, and either the command it `run`s from the game's folder or the `plan` file HeyGM plays.
  `mustFail` is the same check on a game broken on purpose; `seconds` is its time limit, 120 unless it says otherwise and 900 at most; `os` names the systems it runs on.
- `actions`: what a player can do, each with the checks that cover it.
- `start`: the command that opens the game for a person.

HeyGM reads the map as the offered commit holds it, never the file on disk.
A version that lost the map is refused, naming how to bring it back.

## How a check runs

`GameChecks` (`src/core/factory/gameChecks.ts`) runs the checks one after another: `build`, then `rules`, then `play`, then `look`, cheapest first.
The first failure stops the run, and the checks after it read as not tested.
One game is checked at a time on a computer, since a check that plays may open a window and press keys.
Each command runs in the task's working copy with `hostEnv()`,
through the system's own shell (`sh`,
or `cmd.exe` on Windows),
and everything it started is stopped at its time limit,
when the task closes and when the app quits.

`show_merge_card` waits 20 seconds for the result (`GAME_CHECK_WAIT_MS`).
A longer run goes on without it: the crewmate ends its turn, and the result wakes it as a finished job.
A run the app's quit stopped leaves no result, and the next call starts it again.

## A play plan

A `play` or `look` check may name a plan, a JSON file in the game, in place of a command.
HeyGM's own playtester plays it in the task's working copy, reading the plan as the offered commit holds it (`docs/playtest.md`).
The person is asked once for each check of a version, or never again for that project once they said so.
A Windows program asks before each of its two plays, because each takes the person's own screen.
A no reads as not tested, with that reason, and holds nothing.
A play that passes is played once more with no keys pressed, and that second play must fail;
a plan that passes either way answers could not tell.
A failed play goes back to the crewmate with each failed check and the folder of its pictures.
A plan that is missing, is not JSON or cannot be played fails, since only the crewmate can mend it.

## A game with no map

A project is a game when `GameNotebook.look` finds its path, its vision page or its notebook.
With no map, HeyGM checks the offered version itself, for every job on the game, small ones and the first version included (`src/core/factory/basicCheck.ts`).
It spends no tokens, asks nobody anything and needs nothing from the project.

HeyGM finds the game's page the way **Play** does (`pageIn`, `src/core/game/gamePlay.ts`) and watches it for 5 seconds in the playtester's hidden page (`Playtests.watch`, `docs/playtest.md`).
Each thing it looks for is a row of its own (`BASIC_CHECKS`), and the card words each in the person's language:

| Row | Passes when |
|---|---|
| `opens` | A picture comes within 20 seconds, and the game is still open at the end |
| `answers` | The page never stops answering; a picture that stands still is no freeze, since a title does too |
| `shows` | The picture at the end is more than one color |
| `clean-log` | The game's log names no error, a missing file of its own included |
| `own-files` | The game asked for nothing from the internet |

It presses no key and claims nothing about the controls, so there is no second play with the keys left out.
A failure goes back to the helper as a map's failed check does, with the folder of the picture and the log.
Where the game asked for something from the internet other than Google's letters,
or drew with WebGL on a computer without a graphics card,
an error or an empty picture reads as could not tell,
because the hidden page may be the reason.

A game HeyGM cannot open reads **not checked** on the card, with the reason in the open (`BasicOutcome`), and holds nothing:

- no committed page to open, as for a game made with an engine, or a page git ignores, which was built nobody knows when;
- its files are on another computer;
- this copy of the app has no page to open it in.

A helper on a game with no map is told once, at its merge card, to add one with the `game-map` skill, together with a check for its own change (`delivery.gameMapAsked`).
Its next call goes on, with a map or without, and the user's own words for `game-check` pass it too.
A plain small job and the job that makes the first version never hear it, nor does a helper whose Game craft runbook is off.

A plain small job's helper knows of no merge card, so the app waits for its whole check, however long, and the GM reads a failure with the helper's report (`src/core/orchestrator/plainWork.ts`).

## The four answers

| Answer | When |
|---|---|
| passed | The command ended with exit code 0, and its `mustFail` command, when it has one, failed |
| failed | The command ended with another exit code; the last 1,500 characters it printed are kept |
| could not tell | It ran past its limit or could not start; its `mustFail` command passed or did not run; or it failed and then passed on the same version |
| not tested | A program it needs is missing, the system is not in `os`, an earlier check failed, the task may not run programs, or the task's files are on another computer |

A map with no `play` check gets a row of its own that says nobody played the game.
The weakest answer is the whole check's answer (`gameCheckVerdict`), so one untested part is never hidden behind the passes around it.
A run whose checks changed files the game tracks is thrown away, since its result is about no version.

## What it holds

The result is the task's `delivery.gameCheck`, bound to its commit.
The soft hold `game-check` (`docs/delivery-rigor.md`,
"The holds") refuses a game's merge card,
from `show_merge_card` and `emit_card` alike,
and a merge at the click,
while that exact version has no result or a failed one (`gameCheckRefusal`,
`src/core/factory/gameCheckWords.ts`).
The user's own words pass it, as they pass the other soft holds.
"Could not tell" and "not tested" hold nothing: the card's fact strip shows them as a warning, with each check on rest, and the person decides.

## After the checks

A version of a game with a vision page is then read by the judge (`docs/game-judge.md`), which holds nothing.
The task keeps how each version it offered fared in `delivery.gameVersions`.

## Not covered

- A task on another computer reads as not tested.
- The map can change in the same version it checks, so read that change first when you review one.
- Fun, taste and comfort are the person's to judge, never a check's.
