# The game map

A game map is one file in a game's own folder, `.heygm/game-map.json`, that says how to open the game, how HeyGM checks it and what a player can do.
Each step is a plain command, so any engine fits, and a game with no engine too.
HeyGM runs the map's checks itself on the exact version a crewmate offers, before its merge card goes up, so the result is a fact the app saw and never a crewmate's word.
A project with no map is delivered as before.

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
"The holds") refuses a merge card,
from `show_merge_card` and `emit_card` alike,
and a merge at the click,
while that exact version has no result or a failed one (`gameCheckRefusal`,
`src/core/factory/gameCheckWords.ts`).
The user's own words pass it, as they pass the other soft holds.
"Could not tell" and "not tested" hold nothing: the card's fact strip shows them as a warning, with each check on rest, and the person decides.

## Not covered

- A task on another computer reads as not tested.
- The map can change in the same version it checks, so read that change first when you review one.
- Fun, taste and comfort are the person's to judge, never a check's.
