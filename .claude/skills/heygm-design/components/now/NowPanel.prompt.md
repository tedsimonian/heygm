The Tasks panel: what IS, while Activity says what happened.
On the studio it is the `Tasks` tab of the side place, the one spot on the right where the chat and the panels open; Show two sets it under the tab shown (`src/renderer/src/app/side/`; `docs/renderer.md`, "The side place").
With "Keep everything open on the studio" on (Settings → Look and sound, More options), it stands at the bottom of the right rail instead, collapsed to its header at first (`components/panel/Panel.prompt.md`).
Its folder is `src/panels/now/`, drawn in a page of its own.

The host draws its three header buttons above the list: a dim search icon, a list icon and an open icon, named "Search tasks", "Group tasks" and "Open task board" (`components/panel/Panel.prompt.md`, "Header buttons").
There is no counts line.
The list has rows for "waiting on you", "working" and "queued", then two groups that show only their count until pressed: "backlog" and "done · 7d".
The order is nearest to happening first.
Queued is open work that starts by itself when nothing holds it, a task that is starting, and a step only the person can do whose card comes up by itself; backlog is open work that waits for the person's word.
A blocker or a hold never moves a row between them: it is the row's one dim word and its status reason.
The task board (`TaskBoard.prompt.md`) names its lanes with the same five words.
Empty groups are absent.
Collapsed on a rail, the header says `N waiting · N could not start · N working · N idle`: the second part only while a task could not start, the last only while one is idle, and `0 waiting` is then said only on rest (`components/panel/Panel.prompt.md`, "The collapsed summary").
Only Open task board stays beside the chevron then.

Waiting on you means the task has a decision the person can reach now, or a step only the person can do whose card is up or that they put off (`waitingCardId`, `stepAsksCaptain`), never the broader `flags.needsYou`.
Hidden replies, notes, holds with no card and closed tasks make no waiting row, unless they have a minimized card.
Count each task once, from the full board and not from the filtered list.
A waiting part stands under Waiting on you while its parent and the other parts keep their place; do not repeat the parent there.
Working lists a working task's live tree together: its parent and the parent's other open parts.
A finished part stays under done · 7d, never in Working.
Working lists last the started tasks that rest: those only someone outside can move under a "waiting on others" sub-line, then the person's own under "put off by you", each sub-line in `--text-xs`, `--tracking-label`, `--fg-3`, lowercase, unlike the uppercase group titles.
A resting row's one dim word names who holds it: "maintainers", the declared owner's own words, or "put off"; resting rows are not counted as working.

A row is the shared status mark, the task key in dim mono, and the title (one line, `--text-sm`, `--fg-2`, `--fg-1` while it waits on the person, ellipsized).
It names neither its project nor its computer, so the title has the row's width; its summary and its accessible label name both.
Only while the task's computer cannot take work does the row end with why, in dim mono: `out of reach` or `takes no new work` in `--warn`; `connecting`, `updating`, `restarting` and `catching up` in `--fg-3` with no warn mark (`../devices/RunsOn.prompt.md`).
Those words are never cut: a long title gives way.
After the title a row carries one dim word at most: `blocked`, `held`, `starting`, `checks`, `batch`, `waiting`, `GM`, `found on MOTH-12`, a resting word, or `could not start` in `--warn`.
A child row indents 12px a level under its parent when both are in the same group.
Under a Queued row's title, and under one that could not start, one mono line says what it waits for and since when; it wraps without an ellipsis and carries no control.
An urgent, high or low open or active row leads its title with the priority mark, before the key (`TaskPriorityMark`); a normal row draws nothing there.
Nothing else is in a row: no chips, models or ages, and one meter only, a collapsed task's parts bar (Parts, below).
Everything richer hides behind a rest (Row hover, below) or a click (the record).

A click on a row points, never writes: it brings back put-aside cards, then shows the task's waiting decision, its deferred step, its newest card or its record (`TaskRecord`), in that order.
A row reads selected while its record is open, even when paged away: an `--accent-dim` surface with the title in `--fg-1` and no border.
The buttons that change a task are a backlog row's Start and every row's pin (below); there is no drag, no inline editing and no manual create, since every other write happens in the record or by talking to the GM.

**The filter.**
Search tasks opens and closes it, and Find a task (⇧⌘F) opens it with the caret in the field: a field with the placeholder "key or title", then a row of project chips starting with All projects, then a row of tag chips (Tags, below).
The project chip is the window's project focus, the same as the top bar's project pill (`components/core/ProjectFocus`).
While the window is focused on a project the panel lists and counts only that project's tasks, the filter closed or open.
Close search sits 6px right of the field: a 24px icon button with Lucide `x` at 14px in `--fg-3`, with the key Esc.
Esc empties the words, and a second Esc closes the filter.
Closing it lets go of the words and the tag, never of the project focus.
The field draws no clearing cross of its own.
The filter keeps the reach of the focus ring's glow (18px) clear on every side, because the panel's frame cuts whatever is drawn past its edge.
The search ignores case and reads a curly apostrophe or quote as the plain one.

**Group headers.**
A group header is the micro uppercase label; a group that folds adds its count in mono and ends with the host's expand chevron, the same 14px stroke in `--fg-2`, up while the group is folded and down while it is open.
Queued and backlog also count the rows a helper filed that the person has not opened, as ` · N new`, and backlog counts ` · N could not start`.
Backlog lists those that could not start first, and even while folded.

## Parts

A task with parts ends its row with how many are finished and how many there are, in dim mono on its first line, `3/7`, collapsed or expanded.
The count reads every task filed under it at every depth, reviews and dropped ones included, a dropped one counted as finished.
A row with rows listed under it adds the expand chevron after the count, in `--fg-2`, down while expanded and up while collapsed.
The count and the chevron are one button, 2px in from the row's right end, with a `--bg-2` surface on hover; its accessible name and rest label say what a press does, `Collapse MOTH-12's parts` or `Expand MOTH-12's parts`.
A row with a count and nothing listed under it shows the count alone, with no button.
The row's words keep clear of it, and the row's Start and pin show to its left on rest.
The row's accessible label adds `3 of 7 parts finished`, and `parts collapsed` while it is collapsed.

Collapsing hides every row listed under the task in its group, at any depth, except a part that waits on the person, which keeps its row and its indentation.
A collapsed row adds a bar under its title, 3px tall, from the title's left edge to the row's right: one segment per task the count reads, 2px apart (1px past 30) - finished ones first in `--fg-3`, then each open one in tree order, working in `--warn`, waiting on the person in `--accent`, and the rest as a `--line-2` outline.
Resting on a segment rests on the part it names: that part's summary opens level with the row, and the part is lit everywhere a rest lights a task.
The rested segment grows from 3px to 5px tall, its bottom edge where it was, and nothing else moves.
Each segment's rest target is its own width plus half of each gap, from 2px above the bar down to the row's bottom edge.
A click on a segment that names a part opens that part as its own row would; a click anywhere else on the row, and Enter, open the task itself.
Nothing starts collapsed, and a collapsed task stays collapsed across restarts.
Typed words in the filter show every match, a part under a collapsed task included, and leave what is collapsed as it was.
Command search offers `Collapse all parts` and `Expand all parts`, with no default key.

## Tags

A project's tags are its own (`docs/task-tags.md`); Tasks lists them alphabetically.

**The tag row.**
In the filter, under the project row, a row of tag chips in the project chips' look (mono `--text-xs`, a `--line-1` pill, `--bg-3` and `--fg-1` while pressed) narrows the list to one tag.
It starts with All tags, then each tag of the project, then No tag; every tag shows, even at 0.
Each chip but All tags ends with how many open tasks pressing it would list.
The row shows only while one project's tags apply: the project in focus, or, with none in focus, the only project with tags.
A pressed tag narrows every group and its count, and opens the folded groups as typed words do.
The row is one Tab stop: ← and → move along it, Home and End go to its ends, and Enter or Space presses.
Its accessible name is "Tags", and each chip is a toggle reporting pressed.

**Group tasks.**
Group tasks opens a row menu (`../core/RowMenu.prompt.md`) at the panel's right end, drawn over the list, with three one-of choices: By status, the default, By tag, and By priority; a check marks the current one.
Pressing the button again, Esc or a press outside closes it; ↑ and ↓ move, Enter picks, and a pick closes it.
It opens with focus on the current choice and gives focus back to the list's stop on Esc or a pick from the keyboard.
While it shows, the list keeps room under it, so a short Tasks never cuts it.
The choice is kept across restarts.
Where no tags apply, By tag stays listed, dim, with a line saying why, such as `MOTH has no tags yet`, and Tasks lists by status until they do.

**By tag.**
The order is Pinned, one group per tag alphabetically, No tag, then Done · 7d; a tag no listed task carries has no group, and there is no Waiting on you group.
A tag group lists its tasks waiting on the person, working, queued and in the backlog, by priority first, then in that order, oldest first, each as a flat row reading exactly as in its own group, with no indentation and no parts button.
A task with two tags lists under both, and a pinned task stays in Pinned.
A tag group's header names its tag in the chip's mono type, `--fg-2`, never uppercase; so does No tag's.
Tag groups start folded, and each fold is kept.
A folded tag group shows a bar under its name, in the look of a collapsed task's parts bar: one segment per task in the group's order, resting and pressing as there; a press elsewhere on the header folds or opens the group.
Under the bar it still lists its rows waiting on the person, so no decision hides behind a fold.
An open tag group shows all its rows instead of the bar; folded Backlog and Done · 7d get no bar.
While a tag is pressed, grouping by tag shows only that tag's group, open.

**By priority.**
The order is Pinned, urgent, high, normal, low, then Done · 7d; a level no listed task holds has no group.
Each level lists every task waiting on the person, working, queued or in the backlog at that priority, in that order, oldest first, as flat rows; a part lists in its own level, apart from its parent.
A level's header is the micro uppercase label after the level's priority mark (`TaskPriorityGlyph`, hidden from assistive technology, since the word names it); normal has no mark.
Urgent and high start open, normal and low folded, and each fold is kept.
A folded level shows the same bar and still lists its rows waiting on the person.
By priority is never dim: every task has a priority.

**Elsewhere.**
A task's summary adds a Tags line under Project while it carries any, its names in mono, comma-separated.
Command search offers Filter tasks by tag and Group tasks, with no default key; while no tag row shows, Filter tasks by tag stays listed and says why it cannot run.

## Start on a backlog row

While the pointer rests on a backlog row, or the keyboard's focus is on it or its Start, a small secondary button reading `Start` shows over the row's right end, just before the row's pin.
It is the row's sibling, never inside the row, so the row stays one button that opens the record and nothing moves on rest.
It is 22px tall, `--text-sm` medium in `--fg-1`, with a `--line-2` hairline border on no surface of its own, and fades in and out over `--dur-fast`; its border brightens to `--fg-3` on hover.
The row keeps its rest look under it (`--bg-3`); the title fades out before the button's left edge, and the trailing words hide.
One press runs the record's own Start with no question, so the row moves to Queued as starting and to Working when its helper begins.
A row whose start failed reads `Try again`.
A row that cannot start shows the Start dim (`--fg-3` on a `--line-1` border), still reachable, with the record's reason on rest (`useRestLabel`).
A press the app refuses dims the Start with the app's words until the row changes.
Only backlog rows carry it; the task board keeps its own Start, which asks once.

## Pinned

Pinned is the panel's own first group, above waiting on you, under the micro uppercase label `pinned`, with no count and never folded; it is absent while nothing is pinned.
It lists its tasks by priority, then in the order they were pinned, newest last.
A pinned task lists there, whatever its state or age, done and dropped work included, and leaves its own group.
Its parts, and theirs, move there with it, indented under it; they are not pinned themselves, so their pins stay outlines and unpinning the parent sends each back to its own group.
A finished part stays in done · 7d unless it is pinned itself, and its own open parts move up in its place.
A row there reads as it does in its own group, wait line and Start included.

Every task row carries a pin button that shows on the row's rest or focus: a 22px square in the Start's hairline look, 4px in from the row's right end and after the Start where a row has both.
It is the Lucide pin icon (`PinGlyph`), 14px at stroke 1.5 in `--fg-2`, with no text: an outline while the task is unpinned, and filled in `--fg-1` while it is pinned.
Its accessible name and rest label say what a press does, `Pin MOTH-12` or `Unpin MOTH-12`, and it reports its state as pressed.
One press pins or unpins at once, with no question.
The task board's tile menu offers Pin or Unpin (`TaskBoard.prompt.md`), the task record's header carries the same pin button beside its corner (`TaskRecord`), and the GM pins on the person's words.

## Earlier work in the filter

Typing in the filter also searches work the panel does not list: closed work older than seven days, and dropped work of any age, by key, title and goal.
Matches appear as one more group labelled `earlier` after `done · 7d`, open, with the same rows, newest closed first.
Clearing the field removes the group at once.
The project and tag chips narrow it like any group.

## Shared task status

All task rows, helper's summary heads and record pills read one lifecycle status and mark (`taskStatusOf` in `src/shared/taskPresentation.ts`, drawn by `TaskStatusMark`).
The words are Backlog, Queued, Starting, Working, Idle, Interrupted, Waiting on you, Done and Dropped, with a short reason after a `·`.
A row, a board tile, the summary and the record header add no second tooltip for the status, because the words are already shown; a standalone mark names itself.

Marks take a fixed 12px square on a 16-unit viewBox, the same on every surface, and never move.
Shape carries the status, not just color:

| Status | Mark |
| --- | --- |
| Backlog | a hollow circle, `--fg-2` |
| Queued | a hollow circle with a central dot, `--fg-2` |
| Starting | a still open ring, `--accent` on the arc and `--line-2` on the rest |
| Working | a filled circle, `--warn` |
| Working, on checks or on local work it left running | a dot in a dashed `--accent` ring: the dot `--accent` for checks, `--warn` for local work |
| Working, on a batch | a dot between two `--accent` arcs |
| Idle | a filled circle, `--ok` |
| Interrupted | a filled circle, `--danger` |
| Waiting on you | a dot in a full ring, `--accent` |
| Done | a check, `--fg-2` |
| Dropped | a cross, `--fg-3` |

Open work reads by its start policy: Backlog waits for Start (`Backlog · Starts when you press Start`), Queued starts by itself.
Starting is not Working.
A start that did not begin reads `Could not start`, and the Tasks row says so in its dim word.
A blocker or a hold is the reason beside the word, never another word: `Queued · Blocked by another task`, `Queued · Held`, `Queued · Its 2 parts do the work`.
A backlog parent whose parts do its work reads the most pressing word among its open parts, with its own reason beside it, while its group and its board lane still follow its own state.
Open, working or idle work whose computer is out of reach keeps its mark's shape in `--warn` and reads `Idle · Mac mini is out of reach`; while that computer connects, updates or catches up the mark stays as it was and only the reason says so (`../devices/RunsOn.prompt.md`).
Unknown or paused work stays Idle with an honest reason, never Working.
Closed wins over old activity, a decision the person can reach wins over activity, and work seen going on wins over an interruption.
A decision that settles with a merge reads `Waiting on you · Ready to add to the game`; any other reads `A decision card is ready`.

### Naming a wait

A started helper idle on other work names it as its reason: `Idle · Waiting on MOTH-12`, or `Idle · Waiting on 2 tasks` for several, so no one key stands for the others.
When it waits on one task, the reason also says where that wait stops: `Idle · Waiting on MOTH-12 · MOTH-9 waits until Nov 21, 12:00 PM`, `Idle · Waiting on MOTH-12 · MOTH-9 waits for an app update`, or `Idle · Waiting on MOTH-12 · which waits on MOTH-9`.
The Tasks row, which shows no reason, adds the dim word `waiting`; its margin arrow points at what it waits on, and its summary names each one.
The summary's Blocked by row lists every standing blocker by its key alone; the task card names when each was recorded, where known, in the person's own time zone.
That time is when the wait was recorded, never when work stopped; an unknown time is left out, never guessed.
The board shows none of these words beside a cartridge.

## Shared task facts

The helper's summary and the task record read one set of task facts (`taskFactsOf` in `src/shared/taskFacts.ts`, drawn by `src/renderer/src/design/core/TaskFacts.tsx`): the task, Now, Progress, then the fact strip.
The summary draws them in that order, with a Project row under Task that also says where another computer runs it (`Moth · on Mac mini`), and leaves the browser out.
The record adds the details: REASONING, DELIVERY, RUNS ON, USE and RUN cells, the footnote on why that model was chosen, the check counts and each watch's next read (`../cards/TaskRecord.prompt.md`, "The Info tab").
A smaller surface shows fewer of them, never different ones; the Tasks row stays a mark, key and title.

- **Labels** stand in one side column, uppercase micro labels, at least 66px wide and as wide as the longest word of its labels in the language on screen.
  A label breaks between words and never inside one, so it shows whole, and every value starts at one edge.
- **Now** is the helper's own newest doing, never a message the app sent it (`docs/task-record.md`, "The Now line").
  It has that doing's short age (`now`, `2m`, `3h`, `1d`, mono `--text-xs` `--fg-3`) at the line's right edge and the absolute time on hover.
  It is absent when the record has no row.
- **Progress** is the plan the helper reported last: a short list of what the task takes, each item done, current, next or skipped.
  On the summary it is one line, the count in mono (`2 of 4`, then `· 1 skipped`) and the current item's full name (`All done` once none is left), cut with an ellipsis, and under it, 8px lower, one dot per item on a line across the panel.
  A dot is filled `--fg-2` when done, an `--accent` ring on `--accent-dim` when current, a hollow `--idle` ring when next, and a `--fg-3` dash when skipped; the line is `--line-2`, and `--fg-3` behind a finished dot, running from each dot's edge to the next.
  Each item's short label is centered under its dot (`--text-xs`, the current one `--fg-1` medium, finished ones `--fg-2`, the rest `--fg-3`), cut with an ellipsis, the full name on hover.
  Past eight items the older finished ones fold into one filled dot labelled `6 done`, and a line that still holds more than eight staggers its labels above and below it.
  Past twelve dots the later items fold into one last dot labelled `4 more`; the current item always keeps its own.
  On the record the whole list follows, always open: one row per item with the list marks (a check, a lit ring, a hollow ring, a dash) on a `--line-1` hairline, older finished ones behind `Show earlier · N`.
  It is absent when the helper never sent a plan; a closed task's summary draws none.
- **The fact strip** is one cell per fact, each an uppercase micro label over a one-line value 5px under it, the cells `--space-4` apart, under a `--line-1` hairline with 10px above and below it.
  A task's facts take the same dot and words on its record, its summary and its merge card (`../cards/ResponseCard.prompt.md`).
  MODEL is the model's display name, the same one everywhere the app names it.
  DIFFICULTY is the level its routing asked for, as its `SlotBadge` (Settings → AI and spending → Models for jobs), never a bare word.
  PULL REQUEST is the change by its host's label (`#612`; BRANCH and the branch's name on a plain Git host), then the 10px state dot and the checks as one state with how long they have run or took (`running for 15m`, `passed in 14m`, `failed after 9m`; `under 1m` at first, `1h 05m` past the hour); checks that have not started or are not read yet show no time.
  With no change the cell is CHECKS.
  A check the app cannot read keeps the warning dot and says `cannot read all checks`; its reason is the record's.
  PRIORITY shows only when it is not normal (`Urgent`, `High`, `Low`), and REVIEW is an independent review's dot and verdict (`passed`, `findings`, `blocked`) with its risk.
- **On the summary the strip is one row that never wraps**, then a second for PRIORITY and REVIEW.
  A pull request's number, the checks' dot and the checks' time are never cut.
  The model's name gives way first, down to its label's width.
  Beside a pull request DIFFICULTY gives way next, its label and then its badge's word, down to the level's bars; beside a branch the branch's name does and the badge stays whole.
  The checks' state word gives way last; each ends in an ellipsis, and no label runs into the next.
  On the iPhone and Android the level badge never shortens, so the order is theirs: the model's name down to its label's width, then the change's label over its value, then the name down to its ellipsis alone, and only then the checks' words with their time.
- **On the record the cells wrap whole**, with `--space-2` between rows.
- **Browser** is the task's own browser, on the record only (`../cards/TaskBrowser.prompt.md`).

A value the record cannot say leaves its cell out, and the strip is absent until the task has one.
Ages beside a fact are short (`2m`); a sentence keeps `2 min ago`.
Facts carry stable identities (`data-task-fact`), never their labels' words.

## Row hover

Resting the pointer, or the keyboard's focus, on any Tasks row opens the helper's summary (`components/gm/Helper`, Reading a helper) for that row's task: the same panel, the same shared facts in the same order and words, after the same beat (130ms).
The row gains nothing: it stays a mark, key and title.

- **Placement.**
  Outside the Tasks panel, on the side facing the board, 14px clear of the panel's edge, centred on the row.
  It stays inside the window under the top bar with 8px of air, and clear of the message box and other panels: where one is in the way it rises above it, and where that side has no room at all it takes the other side.
  A `--line-2` hairline runs from the panel's edge at the row's middle to the summary.
  No corner brackets: the row's own hover surface (`--bg-3`) marks it.
- **Layer.**
  Above the panels and the card stack, never under them, so it reads the same with a record open.
  Only the task keys under its head take the pointer.
- **Moving and closing.**
  Resting on another row while it shows moves it there at once, with no second beat.
  It fades out over `--dur-summary-out` when the pointer or the keyboard's focus leaves the row, on Esc, on a press on the row, when the list moves under it, when the window resizes or loses focus, or when the task leaves the list.
  After Esc or a press it stays closed until the pointer leaves that row.
  Esc closes only the summary, never a record open under it.
- **The board is untouched.**
  Pointing at a row picks no helper, pauses nothing and slows nothing; it only puts the brackets round the task's cartridge.
- **The same summary from a card.**
  A task key anywhere the app shows one opens this same summary (`../core/TaskKey`), and a click on the key opens the task's record.

### The lit row

A rest on the same task anywhere else - its helper on the board, a task key in a card, a thread, a title, the record, Activity, Knowledge or Settings, a board tile - lights its row at once, with no summary and no beat.
The row takes exactly its own hover look: the `--bg-3` surface, and its blocker lines in `--accent`.
It moves nothing and scrolls nothing: a row out of view stays out of view.
It clears the instant the rest ends, over the row's own `--dur-fast` background transition.
One task is lit at a time, the last rest winning.

## Blocked by

Recorded blockers also draw as quiet lines in a 36px gutter to the left of the rows, in addition to the rows' own padding.
The gutter appears only while a line is drawn.
Each line runs from the waiting row to its blocker, and the arrowhead sits at the blocker: that task finishes first.
Lines are 1px `--fg-3` at 40% opacity; the row the pointer or the keyboard rests on lights its lines in `--accent`.
One lane per blocker, at most three; further ones draw only while one of their rows is rested on, and the summary still names every blocker.
A folded group, a filtered row or a hidden part draws no line to that end.
Order, groups and indentation stay as they are.

## Keyboard

The list is one Tab stop, and the arrows move through it (`docs/keyboard.md`, "Lists and Settings").
The arrows ↑ and ↓ move between the rows and the headers of the groups that fold, Home and End go to the ends, → opens a folded group and steps into it, ← folds an open one and goes up from a row to its header, and Enter opens the row's task as a click does.
On a task with rows listed under it, ← collapses it and → expands it before anything else; from a part, ← goes to the row it is listed under.
From a row, → goes to its first button, ← and → move between its buttons, ← from the first goes back to the row, and Enter or Space presses; the buttons are no Tab stops of their own.
In a tag or priority group the rows are flat: ← from any of them goes to its header.
The header of a group that is always open is a label, not a stop.
In the filter, ↓ goes to the first match; closed from the keyboard, the filter gives focus to the row it was last on, and F6 brings focus there too.
Focus follows a row that moves to another group.
Focus is the `--focus-ring` hairline and glow, drawn over whatever the row paints, so focus and the open task never read as one.
A row and a group header span the panel's frame, which cuts whatever is drawn past its edge, so each draws the ring inside its own edge (`--focus-ring-inset`).
A focused row scrolls into view, and opens its summary as the pointer's rest does.

## Minimized cards

A minimized card keeps its task's own row under waiting on you, without an added word; even a note on finished work does so.
A minimized card with no task has a row titled by the card, with no pin.
Click or Enter brings back that task's minimized cards with keyboard focus at the default card size.

## Recorded wait details

The task card alone gives a wait's times; the summary keeps its short status and blocker keys.
Checks owns every named watch schedule, and Blocked by or the hold's own words own dependencies and their dates (`../cards/TaskRecord.prompt.md`, "Recorded wait details").
No generic Wait section or extra badge repeats them.
A wait with no recorded event shows no time, never a guessed one.

## Batch gate

A task whose offered version waits on a batch check keeps Working, with the one dim word `batch` after its title and a dot between two accent arcs in place of the checks dashes.
Its shared status is “Working · Waiting for the batch check”; the mark stays still whether the batch waits, runs or is paused.
Queued still means unstarted work that starts by itself, never a pull request in a batch.
