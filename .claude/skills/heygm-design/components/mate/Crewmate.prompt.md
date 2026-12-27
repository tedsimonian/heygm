A crewmate - a game cartridge.
It clicks into the GM's table, works there, and goes home for a star.
```jsx
<Crewmate status="working" size={28}/>
```
This JSX draws one small, still cartridge for a mock-up.
The app's own is `src/renderer/src/character/cartridge/` (`table.ts` decides, `paint.ts` and `figures.ts` draw), and `docs/crew-stage.md` holds the rules in full.

**Nothing circles or orbits, and a cartridge moves only when something happened to its task.**

- **Starts:** it flies out of the console and clicks into the slot box of its kind of job: Art, Story, Levels, Sound, Code or Tests.
- **Works:** it stays put.
  A small film plays on its label, and a light runs along the copper to the console.
- **Needs the person:** it pops halfway out of its slot and shakes, and the GM's face asks.
- **Rests:** it lies in the case.
- **Finishes:** a tick, the way home, and one more star on the GM's screen.
  Dropped work fades where it stands, for no star.

What each part says, one thing each:

- **The shell's color** is the strength of the model it runs on (`SHELL_OF` in `table.ts`).
  An unknown model takes the plain shell; it claims no more than the app knows.
- **The light round it** is its state: working, waiting, checking or asking.
  Color is never the only cue: the film, the place and the pop say it too.
- **Its four lamps** count the steps its work has saved: a pushed version, a passed review, green checks, landed.

Status means host-evidenced continuing work (`docs/crew-stage.md`, "Continuing-work posture"), not only a running model turn.
Waiting on checks or on a batch, it stays in its slot with the waiting light and its film holds still; local work it left running looks like work.
Paused or unobserved work rests in the case, with the honest reason on the Tasks dot.

Names stand above their cartridges: normal-case `--text-xs`, `--fg-2`, at most 128px wide, with an ellipsis rather than smaller type.
Neighbours' names take turns on three lines, and a place packed past its room shows none until a cartridge is pointed at.
Settings → Appearance → Crew labels picks the short title, the model, the task key or no name.
Reduced motion lands every change at once.

Naming the colors (captain, FI3-436, 2026-10-01; docs/first-launch.md "The crewmate's state words"): for someone new, a crewmate on the home stage says what its color means once.
"Working" sits 4px under the cartridge while it works and "Idle" once it rests: `--text-xs`, `--fg-2`, normal case, never the state's color (the color stays on the cartridge alone).
Each word is taught once per profile, only on a profile that has never had a crewmate, and counts only when it has been seen in full: 6s at full strength (fade in `--dur-med`, out `--dur-slow`) with the home stage uncovered and the window not hidden.
A showing needs a crewmate settled in its place (never arriving or leaving) that has held its state for 1s, hides while that crewmate's summary is open, and the earliest crewmate in the state carries it.
Any interruption (the crewmate closes or leaves, its state changes, a card covers the stage, the summary opens on it, the window is hidden) cancels the showing and teaches nothing, so a crewmate idle for an instant before closing shows no word.
No tour, legend, setting or dismiss control; colors, motion, the summary and the Tasks dots do not change.
Under reduced motion the fade is opacity only.

While the window is focused on one project, a rest lights a project's pill in the top bar's row, or a crewmate's summary is open (its project, on every computer, in place of the focus), every crewmate of another project keeps a quarter of its light, its name and state word with it (`components/core/ProjectFocus`).
It keeps its place and its colors; nothing hides or moves for it, and the light eases over `--dur-med` each way, a cut under reduced motion.

Reading a crewmate: the GM and the crew read ONE stage clock, so they slow and stop together and stay one picture.
While the pointer is within 28px of a crewmate the whole stage eases to a tenth of its speed; on a crewmate it pauses completely; everywhere else, with nobody out, under a card, or with the window out of focus it runs at full speed.
Every change eases (about a third of a second down, 0.7s back up), never a cut.
A pointer resting near the crew for 3s, on no crewmate, lets the stage go and its next move slows it again; one resting on a crewmate holds the pause for as long as it stays.
Only pointer movement acquires a crewmate (within half its size plus 8px, never less than 18px; it lets go at 1.6x that).

The summary is one small instrument panel beside the crewmate, on the side away from the GM (under or over it where that side has no room, then the GM's side), a beat (130ms) after the pointer lands: `--bg-2`, a `--line-2` hairline border, `--radius-s` corners, no glow; corner brackets (`--fg-3`) round the crewmate and a `--line-2` hairline joining them to the panel.
If those preferred positions have no clear place, search the remaining space along the rail content's edges, clear of the crewmate's name.
Visible panels, the create-panel slot and the More row are all obstacles, and measured coordinates stay physical in either text direction.
Only when no clear place exists, put the same summary, brackets and hairline in the window-wide layer above the rails, keeping it inside the window between the top bar and input.
It may cover sidebar rows only in that case, never disappear just because the rails leave no room, and returns to the ordinary layer when a clear place becomes available.
It slides `--move-summary` (8px) out from the crewmate and fades in over `--dur-quick` while its hairline draws; resting on another crewmate while it shows, or just after it went, moves it there at once; it fades out over `--dur-summary-out` (100ms) when the pointer leaves the crewmate, on Esc, under a card, or when the crewmate itself is gone (Motion in the readme; a cut under reduced motion).
The layout is the captain's pick (FI3-427, 2026-10-01: side labels, 360px, a reason of two lines at most; the model's cells are FI3-439's, the fact strip FI3-1159's), padded 12px by 14px.
The first row is the task key (mono, `--fg-3`), the shared task status mark and word, followed by its short reason, the Tasks row's and never a wait's recorded time (`components/now/NowPanel`, Shared task status; INF-2528), on one baseline; a lone wait's reason names where its line stops and that task's hold (INF-5578).
10px under it comes one row per fact, 6px apart: its uppercase micro label (`--text-xs`, `--tracking-label`, `--fg-3`) whole in a side column (`components/now/NowPanel`, Shared task facts) and its line beside it on the same baseline - TASK, the title (`--fg-1`, medium); NOW, the crewmate's own newest doing with its age (mono; `components/now/NowPanel`, Shared task facts) at the panel's right edge; PROGRESS, the count and the current item of the plan the crewmate reported, with one dot per item on a line under it and a short label under each dot (`components/now/NowPanel`, Shared task facts; FI3-734), absent until it reports one.
On the iPhone and Android that column widens from 66 to the widest label the task's rows can take, up to a third of the row, where a longer label ends in an ellipsis, so a label such as FORTSCHRITT shows whole in every language (INF-17253).
Then 10px lower, under a `--line-1` hairline with 10px above and below it, the fact strip as one row (INF-2528, the captain's direction B: "the preview should remain concise and only the most critical information. more details should be shown in the task card"): two cells `--space-4` apart, each an uppercase micro label with its one-line value 5px under it.
MODEL holds the full display name; DIFFICULTY holds the task's own level as the `SlotBadge` Settings → Models draws (bars and the level's own color); PULL REQUEST (BRANCH on a plain Git host) holds the change by its label (`#813`), plain text here because the summary never takes the pointer, then the merge card's 10px dot and the checks as one state with its time (`running for 11m`, `passed in 14m`, `failed after 9m`, `not read yet`); before the task has a change the cell is CHECKS, a run it started by hand (`running for 3h 06m`, `cancelled after 4m`).
The row never wraps and nothing in it runs past the panel: a pull request's number, the checks' dot and the checks' time are never cut (INF-17251), and a long model name gives way first, down to its label's width; beside a pull request DIFFICULTY gives way next, its label and then its badge's word, down to the level's bars, while beside a branch the branch's name does and the badge stays whole; the checks' state word gives way last (`waiting in its CI's que… for 40m`), each ending in an ellipsis and no label running into the next; a second row, `--space-2` under it, holds PRIORITY, the record's word for a priority other than normal (`Urgent`, `High`, `Low`), then an independent review's dot and verdict with its risk.
The iPhone and Android keep the number whole in an order of their own, since their level badge never shortens (INF-17238): the model's name down to its label's width, then the change's label over its value, then the name down to its ellipsis alone, and only then the checks' words with their time, each ending in an ellipsis.
A check the app cannot read keeps the warning dot and says `cannot read all checks`; its reason is the record's.
A value the record cannot say leaves its cell out; the strip is absent until the task has a model, a change, a checks reading or a priority other than normal.
The reasoning, its footnote, the check counts, how long ago the checks finished and each watch's next read are the task record's alone.
These are the shared task facts (`components/now/NowPanel`, Shared task facts): the task record shows the same values with the details above, and places its full strip just above its action bar.
A level is never a bare word in the panel: it is the badge.
The status, the task title, the project, the tags and a program's counts wrap in full.
The other facts stay one line: the panel is as wide as its longest line up to 360px - wide enough that every state the app can show reads whole beside its key - and a longer note ends in an ellipsis while the age stays whole.
The status, the task title and the project may wrap; the status to two lines at most.
Its type is never scaled with a fitted formation.
It is read-only and has no buttons, so its change is plain text, never a link; a click on the crewmate (or its name) opens the same task record its Tasks row opens, which has the full text.
It works at every crew size and in every place, whether or not names show.
Resting on a Tasks row opens the same summary for that row's task, placed beside the row (`components/now/NowPanel`, Row hover).
That rest also puts the summary's corner brackets (`--fg-3`) round the task's crewmate on the stage, at once, with no summary or hairline: the stage neither slows nor pauses (the 2026-10-01 ruling), and the brackets follow the crewmate as it moves.
The same brackets mark it for a rest on a task key or tile of its task; the crewmate the pointer is on draws its own with its summary, and the stage's rest on a crewmate lights that task's row, tile and keys in turn (`components/now/NowPanel`, "The lit row").
Reduced motion: the scene is already still, so only the summary applies.

Keep small in a line of text or a row (≤32px); crewmates never become a focal point there.
Prefer CrewStrip for overviews.

## Arrows

A crewmate that waits on another has a quiet arrow to it, and a reviewer has one to the builder it reviews, at all times, across computers too.
Each kind keeps its own color: a wait is the quiet gray (`--fg-3`), a review the working color (`--wire-hot`).
Nobody moves for a relationship.
No caption for a wait is drawn beneath the crewmate; the tile and the summary name it, and the Tasks row says `waiting` (`../now/NowPanel.prompt.md`, "Naming a wait").
A missing blocker, or one with no crewmate yet, is a named link in the summary, never an invented crewmate.

## Many crewmates

Three stand side by side in a slot box; more pack into rows of smaller cartridges, and none is ever left out.
The scene shrinks as one group to fit above the input; it never opens a second formation or a different drawing for a large crew.
A task split into parts draws no mark of its own: its running parts are crewmates like any other, and a part's summary names the task it belongs to.
