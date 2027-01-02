A task's record card: the job's own page, opened from a Tasks row, a board tile or a task key.
Info opens on what needs the person, then the job's steps beside its newest picture; the goal, the model, the checks, the cost and the rest stand in one side panel, Advanced information (`docs/advanced-information.md`).
Its top row is the status pill and the reason beside it, with no task key, then the pin, the size control and the shared minimize minus; the title sits alone beneath at `--text-lg` in `--font-title`, the decision card's title size.
The pill uses the shared task mark and word (`../now/NowPanel.prompt.md`, "Shared task status").
The whole pill tints for Waiting on you (`accent`) or Interrupted and failed (`danger`); its mark never changes because of tint.
The pin is a 28 px icon button, `--fg-1` and filled while the task is pinned to the top of Tasks, else `--fg-3`.
While the record is first read the pill reads Loading alone.
When that read fails, the pill reads Not loaded, untinted, since the failure is the read's and not the task's; beside it "This record could not be read." and `Try again` (secondary, small, a Tab stop), which is pending while it reads, and nothing is drawn below.
The record also comes by itself once the link to the GM's computer is back.
A record already shown keeps its facts when a later read of it fails.

**Tabs.**
The tabs are, in this order: `Info`, `Timeline` once the record has an Activity line, `Cards` with how many in mono `--fg-3` beside it once the task showed a card, `Files` with how many the same way once a card held a file, picture, recording or sound clip, `Activity` once it has a line, the helper's tab (`TaskHelper.prompt.md`) named by its kind, such as `Art guy`, else `Helper`, then `Browser · <page title>` for each page (`TaskBrowser.prompt.md`, "The tab strip").
The strip shows under the title while Advanced information is open or another tab than Info is shown, so a job's page starts with its steps alone; its commands reach every tab meanwhile.
It is one tablist and one Tab stop; the arrows, Home and End move between tabs and Enter or Space shows the focused one.
A task with nothing but Info has no strip.
Info, Timeline, Cards, Files and Activity are the body below, one at a time; the helper's tab and a Browser tab each replace this card in the same place on the stack, so a task has one entry.

**One left edge.**
Everything the record draws starts 20px in from the card's edge, where a decision card starts its own: the status pill, the title, the steps, the rows' labels and More, the Activity lines' ages and Drop task.
A row's hover tint and its focus ring reach 6px past that edge on both sides, so the tint never pushes its label in; the body frame reaches out by the same 6px and pads it back.

**On the stack.**
It uses the normal ResponseCard surface, height cap, scrolling body, width and edge drag, with the stack's entrance and pager.
One shell-held entry per task opens at the front and is shown immediately; opening an existing task focuses it there without duplicating it.
New cards from the GM and helpers wait behind the shown entry unread.
Hide or Esc removes only the shown record; outside clicks do nothing.
An accepted Start, Start again or Drop task removes the record too, without taking focus back if the person has moved on.
A start that fails after that still says why: its own line in Activity, its row back in the backlog, and, on the record opened again, the reason with `Try again` in its bar.
A record opened while its task is starting elsewhere stays open when the helper begins.
Records have no thread or reply row.
A record is never persisted as a card, never emitted by an agent and never a feed line: it is a view of the task, gone when closed.

**Its footer is the action bar: one shape in every open state; judgment calls stay on cards.**
Every open record ends in one row of buttons read only from the task's typed state (`recordBarOf`), under the body, `--space-3` above it: the end slot holds the row's left edge and the next slot its right edge, in every state, so neither button moves when the state changes.
`Hide` (secondary) stands just left of the next slot in every state, at the right edge itself while that slot is empty, and does what the top-right minus does.
The two that end the task, `Drop task` and `Close as done`, are ghost buttons, so the safe way out is the one drawn as a button and the next step the only filled one.
On a card too tight for the row, its last buttons move to a second line at the right edge.
The row's edges line up with the body's labels.
The row has no sentence of its own at rest: the reason beside the status pill and the body's attention box already say what happens next.
The exceptions are a start that could not begin, which says `Could not start.` and its reason between Drop task and Try again in `--warn`, never in the title row, and a move to another computer that stands (below).
A row with no button draws nothing, and Done records have no bar.

| Status | End | Next | Said above |
|---|---|---|---|
| Backlog | Drop task | `Start` | - |
| Starting | empty | `Starting`, unavailable | Beside the pill: `Still starting. You can keep working.` after 15 seconds, or `Checking whether it started` if contact is lost |
| Backlog, could not start | Drop task | `Try again` | - (the bar gives the reason) |
| Backlog or Queued, blocked | Drop task | `Start`, disabled | `Waiting on MOTH-6`; for a dropped dependency, `A task it waits on was dropped` |
| Backlog, with parts and no program | Drop task | empty | What its open parts wait on: `Its last part waits for your Start`, or how many are open with each status counted, and that the task closes by itself once its parts close |
| Queued with parts, or a program | Drop task | empty | Its queue line |
| Queued, held or not | Drop task | empty - no Start now | Held: what it waits for and what ends the wait |
| Dropped, with no replacement or parts | empty | `Start again` | - |
| Working or Idle | Drop task | `Close as done` | - |
| Interrupted | Drop task | `Close as done`, `Continue` | `Work was interrupted` |
| Waiting on you | Drop task | `Close as done`, `Show the card` | - |
| A saved answer waits | Drop task | `Done` | - |
| A question from the GM with no task | `Decline` | `Show the card` | - |

`Drop task` (ghost) is the one verb that drops a task from its record, whatever its state.
Before the work starts it drops the record and the task never starts; once started it ends the task, keeping a copy of its unfinished work.
The dropped task stays on its record, which the Tasks panel opens again with `Start again`.
A row no host operation can end leaves the end slot empty.
The next slot holds the one primary: `Start` on work that waits for the person's word and, disabled, on blocked work; `Continue` on interrupted work; `Show the card` while a decision card waits, which brings that card forward and writes nothing.
Once Start is pressed the next slot reads `Starting` and is unavailable, and Drop task cannot race it; a refusal keeps the record open with the inline line under the row.
`Start again` needs no confirmation: it creates fresh work from the dropped task, which stays closed.
An empty next slot means nothing needs the person.
A waiting decision outranks an interruption or a blocker, as the status does.
Merge, discard and keep are never here.
Every button is a Tab stop in the order shown and draws the shared focus ring.

Drop task is held (`../core/HoldButton.prompt.md`).
A click, or a hold while other tasks hang on this one, asks "Are you sure?" in the dialog over the window (`../core/ConfirmDialog.prompt.md`), and its sentence says whether unfinished work is kept: "Drop MOTH-12?
It won't start, and there is no unfinished work to keep.
Its record stays." before the work starts, or "Drop MOTH-12?
It ends the task and keeps a copy of its unfinished work." after.
Go back holds the focus, so Enter does not approve, and the dialog's own Drop task is the danger button.
The sentence also names tasks still waiting on the work and open parts, which stay planned or keep working.
Go back and Escape write nothing and leave the card as it was.
Once agreed, the dialog goes and the card's own button is until the record moves under it, and competing buttons disable immediately.
A refusal is an inline `--danger` `--text-sm` line under the row and writes nothing.

`Close as done` (ghost) closes started work as done on the person's word (`docs/task-record.md`, "One close as done").
It sits just left of Hide, in its own slot, on every started work record that has no saved answer waiting for Done.
It asks the way Drop task does, with a primary `Close as done` in the dialog.
The sentence says what the close does to the work: "Close this as done?
A helper still working on it stops.
Changes that are not in your game yet are saved, but not added to it."
The record stays shown once the close is accepted, and reads Done with its Delivered row.

`Move to a computer` (secondary) sits beside Drop task in the end slot on started work that may move.
Its press puts the other computers between the slots as one group of small radio Buttons after `Move to`, the chosen one with an `--accent` border on `--accent-dim`, one that cannot take the task marked off with why on rest, with Cancel in the end slot and a primary `Move` in the next.
A move that stands says where it is between the slots, with `Cancel move` in its place; what stays behind on a computer out of reach is said in `--warn`, with `Move without it`.
A switch to another model and a change of reasoning each have their own line under the row while they wait, such as `Changing reasoning to High when this turn ends.`, with `Switch now` or `Change now` and `Keep <what runs>`.

The top-right minus is the same `Hide` as the bar's: it puts the record card away and never drops the task; the size control stands right before it (`ResponseCard.prompt.md`, "Maximize"), and a maximized record restores on Esc before a later Esc hides it.
Every other write to a task happens by talking to the GM while the card is shown.

**The Info tab.**
From the top:

1. The attention box, when something is wrong or the task waits: `--space-3` inside, `--radius-m`, its title in `--fg-1` and its guidance in `--fg-2`, on `--danger-dim` for an interrupted or failed task and on `--warn-dim` for a blocker, a dropped dependency, a parent whose parts do the work, a hold or another need.
   A held task's words are `taskHoldWords` (`src/shared/taskHold.ts`): what it waits for, what ends the wait and the way out, `Ask your GM to start it sooner on another model.`; a level with no model names `Settings → AI and spending → Models`.
   A paused task with no card says `Work is paused` with its latest report summary, or `No reason has been reported yet.`.
   A filing still open leads with why it was filed and the GM's word on it, under a failure or an interruption.
   A closed task has one `--fg-3` sentence of how it closed instead, its pull request a link and its age in mono.
2. On finished work that is not in the game, `Not in your game yet` with `Add it to the game` (primary) and `Leave it out` (ghost); once left out, `You left it out.` with `Add it to the game` (secondary).
3. On a task closed as done, its delivery facts under `DELIVERED`, one per line, each with how it is known at the line's right edge in mono `--text-xs` `--fg-3` (`Checked`, `As stated`, `Not read`), `Not read` in `--warn`.
4. `PART OF`, `WAITS ON`, `HOLDS UP` and `PARTS` as rows with their labels in one side column, each absent when empty.
   Parts is a fold, open at first, whose summary is the closed count and a 96px bar, 3px tall, of the parts by status: `--fg-3` closed, `--warn` working, `--accent` waiting on you, a `--line-2` outline for the rest.
   Its rows are buttons at least 28px tall - status mark, title, key in mono `--fg-3`, status word - that open the part, closed rows in `--fg-3` and folded behind one counted line past eight parts, with no Start or Show the card of their own.
5. The quest list, except on a job whose parts do the work.

**The quest list** (`src/renderer/src/cards/JobQuest.tsx`).
The helper's newest word, or the result of its checks where that came later, leads in `--fg-2` with its age.
Under it the steps of the plan the helper reported stand beside the newest picture, or three plain ones when it reported none: `Get started`, `Make it`, `You look at it`.
A step is at least 40px tall: a 24px `--bg-1` square mark at `--radius-s` with a 2px `--line-2` border and the plan's mark in it, joined to the next by a 2px `--line-2` line, then its words.
The step being worked on is `--fg-1` at weight 600 with an `--accent` border on its mark and `now` in `--text-xs` `--fg-3` at the end; a finished one is `--fg-2`, one to come `--fg-3`, and a skipped one struck through and marked `skipped`.
A step that has begun is a button, `--bg-3` on hover and while open, that opens what happened in it in a `--bg-1` panel at `--radius-m`: at most six lines, each with its age, or `Working on it. News shows up here.`, or `Nothing here yet.`.
With no picture yet, the step being worked on starts open.
The picture is 220px tall, whole, on `--bg-1` with a `--line-1` border at `--radius-m`; a press opens the picture viewer at it.
While the task's browser is open, a `--bg-1` row says who uses the page, such as `the art guy is using this page`, with `See the web page` (secondary), which brings the browser view to the front.
The last row holds `Tell the art guy something` (secondary) while the work runs, which opens the helper's tab, and `Advanced information` at its end.

**Advanced information.**
The button opens and closes one panel beside the page, in the same container, where a card's thread stands: `--bg-1`, a `--line-2` hairline at its start, its title in `--text-base` weight 600, `Close` (ghost), then a tab strip and the chosen tab, which scrolls while the page stays still.
Where the window is too narrow for two columns, it covers the page until it is closed.
Whether it is open is one choice for every job and another for every card, kept by the window; the tab read last stays chosen.
A job's tabs, each only where it holds something, are `What it did`, `What you asked`, `Copy`, `Files` and `AI and cost`; a card adds `The long version` and `Risk` (`ResponseCard.prompt.md`).

- **What it did**: the job's lines, newest first, each with its age over a `--line-1` hairline, then `Show everything the art guy writes`, which opens the helper's tab.
- **What you asked**: rows with their labels in one side column.
  `GOAL` is the goal whole in `--fg-1`, with the person's words folded under it, closed, the fold's name counting them (`Your 2 messages`): a quiet caret line in `--fg-3` that opens to why it was filed, why the GM built without a plan, the person's words verbatim behind a `--line-2` hairline, and later asks with their short ages.
  Then `PROJECT`, `TAGS` once the project has tags or the task carries one (`docs/task-tags.md`), and `PULL REQUESTS` while the task has more than one, a line for each in number order with its `#N` in mono, its state, and `merging it closes the task` on the one whose merge does.
  Tags are in `--fg-1`, parted by `,`, or `No tags` in `--fg-3`, then `Edit tags` as a quiet text button that opens the row menu (`RowMenu`) of the project's tags, each its name over its description with an on/off switch, a tick saving at once and leaving the menu open.
- **Copy**: `Your game is safe: the work happens in a copy.`, then the branches as Git holds them, newest save first, and the copy's name in mono.
  Each line is one 22px column, 3px wide: the game in `--ok` with square points, the job's copy in `--hot`, and other open copies in `--slot-premium`, `--warn` and `--person`, all with round points.
  A line's name stands in its color at its newest point, and the save a copy started from says `Art guy's copy starts here` under its words in `--fg-3`.
  A copy bends out of the point it started from; an open point is a copy with nothing saved yet; a dashed piece with `3 more saves` stands for saves left out.
  Words that do not fit show whole on rest.
- **Files**: the Files tab's list.
- **AI and cost**: one row for each fact, its name in `--fg-3` in a 7.5em column and its value in `--fg-1`, `--text-sm`, a `--line-1` hairline under each: `Model`, `Difficulty` as its badge, `Reasoning`, the pull request with its checks as one state, `Review`, `Number` (the task's key), `Delivery` (`Pull request · Default rigor`), `Priority`, `Runs on`, `Use`, `Run` while a heavy run is declared, and `Spend`; then the footnote saying why that model, and Why this model.
  Model opens the model menu on started work that may switch (`docs/task-record.md`, "The model menu").

**Spend.**
Its mono value reads `$12 of $50`, or `$12 · No limit`.
It is a Tab stop with the shared focus ring; pointer rest or keyboard focus shows `Estimated · Includes all parts · App limit` (`Project limit` or `Task limit` where set), followed by the count of unpriced responses when any, and its accessible name carries the amount and the same explanation.
It counts the task and everything under it, including parts and reviews, and updates as responses arrive.
With no reading there is no Spend row, never an inferred zero.

**Use and Run.**
Use shows the computer's name, measured processors, memory and process count in mono, without a meter or a color judgment.
A missing or stale reading says `Use unavailable`; no matched processes says `No processes running for this task`.
Run names a declared heavy run's computer, whether it waits or runs, the reason or the runs ahead while it waits, and its processor and memory amounts marked declared (`docs/heavy-runs.md`).

**Why this model** is a native disclosure, closed by default, on the record only: opened, it draws the three steps that chose the model as three boxes in one row, joined by small `--fg-3` chevrons, and no sentence above them.
Each box is a `--bg-2` panel with a `--line-1` border and the `--radius-m` corner, `6px 8px` inside: an uppercase micro label naming its step (`1 Kind`, `2 Difficulty`, `3 Model`), its value in `--text-base` `--fg-1` medium, and one `--text-xs` `--fg-3` line saying why.
KIND names the work in words (`Fix`, `Not reproduced yet`), DIFFICULTY the level as the `SlotBadge`, a level that could not serve struck through and dimmed before the one that served, and MODEL the chosen model with a 52px allowance bar (filled in its band's color, `--ok`, `--warn` or `--danger`, a dashed `--idle` outline when unread, the near-floor as a 1px tick) and its percent in mono.
The Model box alone takes the accent (`--accent` border over `--accent-dim`), the one lit element of the drawing.
Under its reason it lists the other models weighed at that level, one compact row each (name, bar, percent), those that could not take the work dimmed, with why on its own `--text-xs` line under the name, wrapping rather than cut, in `--fg-3` and in `--danger` for a used-up model (`Used up until Dec 15, 17:00`, `Left out: the builder's provider`), and a dim count of the offered models at no level.
When the person named the model, the Kind and Difficulty steps it skipped show their boxes dashed on a transparent fill with `Not used` in `--fg-3`; a pinned model skips no step.
Kind and level are words, never a rule id or a classifier stamp; those stay in Observe.
The boxes take `0.9fr 0.9fr 1.5fr` of the width; below 560px the Model box moves under the other two, full width, and its chevron goes.
The drawing's whole sentence is its accessible name.

**More** ends Info while Advanced information is open: one closed row painted like the panel `Disclosure` (micro label, caret), a short dim preview of what it holds beside its name, remembered per task.
Open, it is a labeled list, then Knowledge used and the kept live validation.
The list holds the helper and its model, the branch and where it goes, `Delivery` (`Pull request`, `Batched pull request` or `Local merge`), `Merging` (`Asks first` or `Merges on its own`), `Rigor` (`Quick`, `Default` or `Careful`) and, once a computer that runs work is on the list, `Runs on` (`../devices/RunsOn.prompt.md`).
Each policy is followed by its muted source, `This task`, `Parent task` or `Project setting`, and the rows end with `Ask your GM to change these for this task.` while the task is open, or `This task is closed. Its policies are kept as history.` after.
These are read-only facts, not switches, and they update in place, leaving disclosures and keyboard focus alone.
A Careful change presents its live validation primarily in the merge card, beside the decision; here it is history, whose observations expand to their transcript, picture or recording.

**Pull request links.**
Every pull request the app names - by its number - is a link to its page wherever the host has one and the surface takes clicks: in the `--accent` color, underlined only while the pointer rests on it, a Tab stop with the focus ring, and a click opens it in the browser.
On the record that is the pull request under AI and cost and under What you asked, the newest word when it names the task's pull request (`The checks failed on pull request #965.`), every Activity line that names it - the task's own, a folded one, and a linked task's - and the closing line of a merged task.
The host says which words of a line name a pull request (`TaskActivityLine.change`); a number in a helper's words that is not one of the task's pull requests stays text.
The merge card's pull request is the same link, and so is a pull request number a card's author writes in its body (`ResponseCard.prompt.md`, "Pull request numbers in a body").
The helper's summary never takes the pointer, so its pull request stays plain text.

**Ages.**
Every time reads relative, the absolute time on rest; each age is a Tab stop of its own, and the keyboard's focus shows the absolute time as the pointer's rest does (`docs/keyboard.md`, "Facts shown on rest").
An Activity line that opens is the stop for its age, and its name reads the age's.

**The Cards tab.**
It lists every card the task showed - the open ones and every past one, including notes read, older closed decisions, cards withdrawn and cards taken down when the task ended - newest first, one line each: the kind in mono (`Decision` or `Note`), the title as a link in `--accent` (ellipsis, full title on hover), and how it ended in `--text-xs` `--fg-3` with its short age (`You chose Approve and build · 4h`, `Closed without choosing · 2h`, `Withdrawn by its author`, `Taken down when the task ended`).
The kind sits in a column as wide as the wider of the two kinds the language writes and never under `64px`, the same on every line, so every title starts at one edge.
A card still open - a folded seen note included - reads `On the stage` and no age, and its link focuses that live card, never a past copy.
Every closed card's link brings it forward as the read-only past card (`ResponseCard`, Past card); the row writes nothing and shows no button of its own.
Each link is a tab stop in list order.

**The Timeline tab.**
It shows where the task's time went.
It opens on one line: the whole in mono `--fg-1` and words in `--text-sm` `--fg-3` (`3h 12m from created to closed`, or `from created to now, still open`), with the start and end times in mono `--fg-3` `--text-xs` at the clock's two ends, above the tracks (`9:05 AM`, with the date too when the whole passes a day).
Then one row per lane in this fixed order: Working, Checks, Review, Waiting on you, Waiting in line, Merging, Nothing recorded.
A row is at least 28px tall: a 132px label in `--text-sm` `--fg-2`, a 10px track on `--bg-1`, sunk into the card, with `--radius-s` spanning the clock, and the lane's total in mono `--fg-2`, right-aligned in 72px.
Each stretch is a bar on the track at its place on the clock, at least 2px wide, in `--accent` for Working, `--fg-2` for Checks, `--idle` for Review, `--warn` for Waiting on you, `--fg-3` for Waiting in line, `--accent-dim` outlined 1px inside in `--accent` for Merging and a dashed `--line-2` outline for Nothing recorded; lanes may overlap, so bars in two rows can share a moment.
An empty lane keeps its row, its track bare and its total `0m`.
The rows are one list and one Tab stop: ↑ and ↓ move between lanes, Home and End to the ends, a hovered lane's row lifts to `--bg-3`, and the focused or hovered lane lists its stretches under the clock in `--text-xs` mono `--fg-3` (`9:05 AM to 9:40 AM, 35m`).
A line in `--text-xs` `--fg-3` ends the view: `Lanes can overlap, so their totals can add up to more than the whole.`

**The Files tab.**
It lists everything the task's cards hold now - each card's latest version, open and past, a merge card's files from its saved story - newest card first, each item once even when several cards held it, gathered under the newest card holding it.
Two files or more across the task start the list with the card files' counting row (`ResponseCard`, "Files for the person") without Show all: `FILE` in micro mono, `N files · size` in mono, and `Save all`, then `Open folder` once saved.
Each card is a group, `--space-4` apart: its title as a link in `--accent`, `--text-sm`, one line with an ellipsis, underlined on hover, that opens the card as a Cards row does; then its files as the card's own rows (`ResponseCard`, "Files for the person"), with View where the file viewer shows it, and Save, then Open.
Its pictures and recordings follow as 96 by 64 thumbnails, `--space-2` apart and wrapping, cropped to fill, `--line-1` border and `--radius-s`; a recording's thumbnail is its poster with a round play mark in its middle and its length in mono at the lower end corner.
A thumbnail opens the picture viewer, whose arrows step through every picture in the list, and a recording opens there playing.
A sound clip is a row like a file's: `SOUND` in micro mono, its caption in `--fg-1`, its length in mono `--fg-3`, and `Listen`, which plays it in the card sound strip beneath the row; leaving the tab, or the record leaving the front, stops it.
With nothing in it, the view reads one line in `--text-sm` `--fg-3`: `No card of this task holds a file, picture, recording or sound clip yet.` Each link, file button, thumbnail and Listen is a tab stop in list order.

**The Knowledge used row.**
It exists only where the window has the Knowledge browser and only once the task's work declared a use.
Its label is `Knowledge used`, with the count in mono, and it sits in More, after the labeled list.
Open, it says once, in `--text-sm` `--fg-3`, `What this work declared it relied on, by the revision it used. Opening one records no use.`; then one entry per line, newest first, each entry and revision once.
A line is the entry's words as the revision it used said them - a finding's statement, a concept's name - as a link in `--accent` (full words on hover), then in `--text-xs` `--fg-3` what it is and the revisions (`Finding · used revision 1 · current revision 2`, `Concept · used revision 3, the current one`, with `retired since` when it was), then the work's own reason in `--fg-3`.
A link opens that exact revision in the Knowledge browser's inspector (`../knowledge/KnowledgeBrowser.prompt.md`).
More than twenty end with `And N more.`

**Activity lines that open.**
Activity holds every event of the timeline in plain words, newest last, with a plain `Show earlier · N` link in `--accent` above when it is longer.
Its ages sit in a mono column as wide as the widest short age the language writes and never under `32px`, the same on every line, so the words, and the whole text a line opens to, start at one edge.
A report reads as its one-line summary, and that line opens to the report's whole text; an answer or an operation's result that no report carries opens the same way from the line that closed the task.
An answer given on a card opens to the card's words, never its markup, with its drawings and pictures left to the card, which the Cards tab opens.
A minor event - the update a report restates, a check reading that repeats, the app's bookkeeping - folds under the row it led to, and what no row followed yet folds under the newest row (`docs/task-record.md`, "What Activity holds").
A line with events or actions folded under it ends with their count in mono `--fg-3` (`+3`, read as "3 more") before its caret, and opens to them: each in the Activity grid, its short age in mono and its words in `--fg-3`, events and actions together oldest first, then the whole text, then any that came after the line.
A line shows the recorded author of what it opens to, and never a card's script as the person.
An unknown time reads Undated, and an unavailable source says so rather than substituting newer words.
A revised brief or recorded conversation leads with a plain sentence, such as "The brief was revised." or "The conversation resumed.", rather than serialized fields.
Where the source also holds raw structured text, a second native disclosure labeled `Recorded details` sits beneath the plain reading in Activity's text column, closed initially, with the row disclosure's quiet label, caret, hover and focus ring.
Its raw contents keep their line breaks in `--text-xs` `--font-mono`, `--fg-2`, wrapping within the text column rather than widening the record.
Historical content is text, with no buttons that can repeat the action: opening a line is a read, never a repeated choice or permission.
The line keeps the Activity grid, with the row caret at its end, `--bg-2` on hover and a focus ring like a row's summary; the whole text sits beneath it in the text column, `--fg-2`, with its line breaks kept.
Each line opens on its own and stays open across live updates; Enter or Space on the line opens it.

**Lines from linked tasks.**
Activity also holds what happened to the tasks linked to this one - its parts, the tasks it waits for or that wait for it, the follow-ups it filed, a task that replaced one of them - each a plain line of its own in its time, worded from this task's side (`MOTH-6, which replaced MOTH-3, merged pull request #977.`, `MOTH-3, filed by this task, was dropped: MOTH-6 replaces it.`, `MOTH-4 waits for this task.`).
The line keeps the Activity grid and ends with `from MOTH-6` in mono `--text-xs` `--fg-3`, a link to that task's record: `--accent` and underlined on hover, a focus ring like a Cards tab link, a tab stop in list order, and Enter or Space opens the record the way its Tasks row does.
Nothing folds under such a line, and it never stands as the newest word.

## Recorded wait details

Only desktop task cards enrich their existing fields with the recorded waits; the hover preview keeps its short status and blocker keys, its status naming where a lone wait's line stops.
The pull request's checks own every named watch schedule; Waits on or the hold's own words own dependencies and their recorded dates.
A lone dependency whose line goes further or ends in a hold names where it stops there, in the tile's words, before its recorded date.
Remaining check-backs and holds replace the reason beside the pill; no generic Wait section or extra badge repeats them.
Suppress a generic reason only when its typed source has another owner in that view; keep failure, interruption and access guidance.
A wait with no recorded event shows no time, never a guessed or unknown one, except background work, which says `running since` when it started, only when that start is known, and never an estimate of its end; a past event says was due rather than resumed.
The Tasks list and board list rows keep their own status, words and density.

In the app this is `src/renderer/src/cards/RecordCard.tsx`: the window draws the chrome, Info, Files, Timeline, Advanced information and the bar, and a sandboxed frame (`src/renderer/src/plugins/builtin/record/`) draws Cards, Activity and More.
