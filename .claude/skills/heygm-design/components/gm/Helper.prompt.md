A helper - a game cartridge.
It clicks into the GM's board, works there, and is put away in the case when its work is finished.
Its name is its kind of job and "guy", such as "Art guy", or "Helper" while no task is known (`cartridge/helperOf.ts`, `src/shared/helperNames.ts`).

```jsx
<SmallCartridge place="art" look="working" model="Opus" think={3} width={28}/>
```

`src/renderer/src/character/cartridge/` draws it (`table.ts` decides, `paint.ts` and `figures.ts` draw); `SmallCartridge` is one held still, for a row or a line of text.
`docs/studio-stage.md` holds the rules of the board in full.

**Nothing circles or orbits, and a cartridge moves only when something happened to its task.**

- **Starts:** it flies out of the console and clicks into the slot box of its area: Game design, Story, Levels, UI, Sound, Art, Animation, Code, Tests or Release.
- **Works:** it stays put.
  A small film of its area plays on its little screen, and a light runs along the copper to the console.
- **Waits** on checks or a batch: it stays in its slot under a fainter light, and its screen shows three dots, one lit in turn.
- **Is checked:** its screen shows a looking glass with a light going over it.
- **Needs the person:** it pops halfway out of its slot and holds still there, its light and its screen turn yellow, and the GM's face asks.
- **Rests:** it lies in the tray left of the console, its screen holding one picture.
- **Finishes:** it shows a tick, comes out of its slot and is pushed into the case, which comes up right of the console, shuts with its new count and goes away.
  Dropped work fades where it stands and goes into no case.

What each part says, one thing each:

- **The shell's color** is the kind of job: orange for design, blue for sound, pink for art, green for building, and plain gray for news of no piece of work.
- **Yellow** means it needs the person, and nothing else.
- **The little screen** shows the area as a picture, or its state.
  Color is never the only cue: the screen, the place and the pop say it too.
- **The sticker** names the model, on two lines when it is long; it is empty until one is assigned.
- **One to five plus signs** say how hard the model thinks: low, medium, high, extra high, max.
  None is lit for a model that does not reason, or whose record cannot say.
- **Its four lamps**, on the slot's front, count the steps its work has saved: a pushed version, a passed review, green checks, landed.

Working means work the host can see going on (`docs/studio-stage.md`, "Continuing-work posture"), not only a running model turn, so local work it left running looks like work.
Paused or unobserved work rests in the tray, with the reason on its Tasks mark.
Reduced motion lands every change at once.

**The label.**
A helper has one label, over its cartridge while the pointer or the keyboard is on it: `--text-sm` medium, `--bg-0` on a `--fg-1` plate with `--radius-s` corners, at most 260px wide, then an ellipsis.
Helper labels (Settings → Look and sound, More options) picks Model, Task key, Short title (the default) or Off; a task key is in the code font, and a reviewer's short title starts `Review: `.
The label keeps its size on the screen however small the board is drawn, and one shows at a time, since the board carries the names of its areas.

**Naming the states.**
For someone new, a helper says once what its look means (`docs/first-launch.md`, "The helper's state words").
"Working" stands 4px over the cartridge while it works and "Idle" once it rests: `--text-xs`, normal case, on a dark plate, never in the state's color.
Each word is taught once per profile and counts only when it was seen in full: 6s at full strength (fade in `--dur-med`, out `--dur-slow`) with the board uncovered.
A showing needs a helper settled in its place that has held its state for 1s, and the earliest helper in the state carries it.
Any interruption cancels the showing and teaches nothing.
There is no tour, legend, setting or dismiss control.
Under reduced motion the fade is opacity only.

**Focus on a project.**
While the window is focused on one project, a rest lights a project's pill in the top bar's row, or a helper's summary is open (its project, on every computer, in place of the focus), every helper of another project keeps a quarter of its light, its label and state word with it (`components/core/ProjectFocus`).
It keeps its place and its colors; nothing hides or moves for it, and the light eases over `--dur-med` each way, a cut under reduced motion.

## Reading a helper

The GM and its helpers read one stage clock, so they slow and stop together.
While the pointer is within 28px of a helper the whole board eases to a tenth of its speed; on a helper it pauses completely; everywhere else, with nobody out, under a card, or with the window out of focus it runs at full speed.
Every change eases (about a third of a second down, 0.7s back up), never a cut.
A pointer resting near the helpers for 3s, on none, lets the board go and its next move slows it again; one resting on a helper holds the pause for as long as it stays.
Only pointer movement picks a helper (within half its size plus 8px, never less than 18px; it lets go at 1.6x that).

The summary is one small instrument panel beside the helper, on the side away from the GM (under or over it where that side has no room, then the GM's side), a beat (130ms) after the pointer lands: `--bg-2`, a `--line-2` hairline border, `--radius-s` corners, padded 12px by 14px, no glow; corner brackets (`--fg-3`) stand 4px round the helper and a `--line-2` hairline joins them to the panel across 14px of air.
It keeps between the top bar and what stands under the board, clear of the panels and of the helper's own label.
Where no such place is clear, the same summary, brackets and hairline lie over the panels in the window-wide layer until one is.
It slides `--move-summary` (8px) out from the helper and fades in over `--dur-quick` while its hairline draws; resting on another helper while it shows, or just after it went, moves it there at once; it fades out over `--dur-summary-out` (100ms) when the pointer leaves the helper, on Esc, under a card, or when the helper itself is gone (Motion in the readme; a cut under reduced motion).

Its lines are the shared task facts (`components/now/NowPanel`, Shared task facts), the same values the task record shows with the details added:

- **The head**, on one baseline: the task key (mono `--text-xs`, `--fg-3`), a filled 12px pin when the task is pinned, the shared task status mark, and its word with its short reason (`components/now/NowPanel`, Shared task status), wrapping to two lines at most and never giving a wait's recorded time.
- **Under it**, when they apply: Reviewing, Part of and Blocked by, each naming its tasks by key.
- **The facts**, 10px lower and 6px apart, each an uppercase micro label (`--text-xs`, `--tracking-label`, `--fg-3`) whole in a side column with its line beside it on the same baseline: TASK (`--fg-1`, medium), PROJECT, TAGS, GM (what the GM said of work a helper filed), NOW with its age in mono at the panel's right edge, and PROGRESS with one dot per item of the plan.
- **The fact strip**, under a `--line-1` hairline with 10px above and below it, one row that never wraps: MODEL, DIFFICULTY as the `SlotBadge`, and PULL REQUEST (BRANCH on a plain Git host) with the checks as one state and its time, or CHECKS before there is a change.
  A second row, `--space-2` under it, holds PRIORITY when it is not normal, then a REVIEW's verdict.
  What gives way when the row is too narrow is NowPanel's to say.

Leave out a value the record cannot say; the reasoning, the check counts and each watch's next read are the task record's alone.
The task title, the project, the tags, the GM's words and the counts of a job's parts wrap in full.
The other facts stay one line: the panel is as wide as its longest line up to 366px, and a longer note ends in an ellipsis while its age stays whole.
Its type is never scaled with the board.
It is read-only and has no buttons, so its change is plain text; only the task keys under its head take a press.
A click on the helper opens the same task record its Tasks row opens, or the question itself when it needs the person.
It works at every number of helpers and in every place, whether or not labels show.

Resting on a Tasks row opens the same summary for that row's task, placed beside the row (`components/now/NowPanel`, Row hover).
That rest also puts the corner brackets round the task's helper on the board, at once, with no summary or hairline: the board neither slows nor pauses, and the brackets follow the helper as it moves.
The same brackets mark it for a rest on a task key or tile of its task, and the board's rest on a helper lights that task's row, tile and keys in turn (`components/now/NowPanel`, "The lit row").

Keep a cartridge small in a line of text or a row (32px at most); it is never a focal point there.
How many work and rest is said by the line under the board (`src/renderer/src/app/work/StudioFacts.tsx`), "3 working · 5 resting", never by a row of cartridges.

## Arrows

A helper that waits on another has a quiet arrow to it, and a reviewer has one to the builder it reviews, at all times, across computers too.
Each kind keeps its own color: a wait is the quiet gray (`--fg-3`), a review the working color (`--wire-hot`).
Nobody moves for a relationship.
No caption for a wait is drawn beside the helper; the tile and the summary name it, and the Tasks row says `waiting` (`../now/NowPanel.prompt.md`, "Naming a wait").
A blocker with no helper yet is a named link in the summary, never an invented helper.

## Many helpers

Three cartridges fill a slot box; more bring the area another box, and the board grows on both sides alike with the GM in its exact middle.
The scene shrinks as one group to stay in the window, and the letters do not.
An area shows nine cartridges, six in a low window; a number such as `+5` counts the rest, and whoever needs the person is always among the ones shown.
A press on a number, an area, the tray or another computer opens the list of who works there, whoever needs the person first.
A task split into parts draws no mark of its own: its running parts are helpers like any other, and a part's summary names the task it belongs to.
