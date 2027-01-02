Where a project's tasks run, and what the person sees while that computer is out of reach (`docs/work-mode.md`, "Runs on").
Automatic chooses a compatible computer with room for each new task; an explicit computer is the person's choice.

**Runs on**, the first row of the Tasks group on a project's page (`RunsOnControl`, `src/renderer/src/settings/RunsOn.tsx`), in Settings → Games and tools → Your games.
It appears for every project even before another computer is added, and for the personal workspace once a computer that runs work is on the list.
The title is "Runs on", the description "Where its tasks run.
While that computer is out of reach they wait, and never run on this computer instead.", and the control one native select, so it holds any number of computers.
Closed, the select shows "Automatic" or the chosen computer's name.
Automatic's description is "Choose a compatible computer with room for each new task.
A started task stays there unless that computer's hours end or its heavy run waits too long in line."
Open, it lists "Automatic", "This computer", then the group "Your computers" with each computer by name, then the group "As another user" with "Running as Builder".
An option for a computer that cannot take work now names why after a middle dot: "MacBook Air · no sign-ins yet", "Mac mini · out of reach", "Mac mini · connecting" while its connection is being made, or "Mac mini · updating" while HeyGM there is updated.
A computer whose Can take work is off is not offered.
A project with no origin is offered every computer too: its history is sent there from this computer, and its tasks' work merges back here.
On a computer that controls the GM, "this computer" in both names the GM's computer.
The personal workspace stays on this computer: "This computer" stands as `--text-sm --fg-3` text in place of the select.
In the list of games, a project that runs elsewhere says so among its quiet words, "runs on Mac mini" or "runs as Builder"; an Automatic one adds nothing.
"run website on the mini" sets the same row by talking, through the same project-settings action.

The feed says "website runs on Mac mini now.
Its next task starts there; the one running here finishes here.", then "Mac mini cloned website with its own GitHub sign-in.", or the GitHub sign-in card when it has none (`SignInOnAMac.prompt.md`).
Back home it says "website runs on this computer now.
Its next task starts here."
Moving a project never cuts off a running task: the task finishes where it started.

**One task's own Runs on.**
"run MOTH-12 on the mini" tells the GM where one task runs, before it starts; there is no control for it.
It wins over its project's Runs on, in both directions, and "run MOTH-12 where its project runs" clears it.
"choose a computer automatically for MOTH-12" gives an unstarted task its own Automatic setting.
A started task finishes where it started, and a task with its own Runs on stays where the person put it when its project moves.
The GM refuses in plain words a started task, the personal workspace, a review, and a computer that does not run work.
A task with no project can run elsewhere too, in a copy of this computer's default workspace, and its change merges here.
The task's record shows it read-only in Details (`../cards/TaskRecord.prompt.md`), and its cards name where it runs as below.

**A card from there.**
A card from a task that runs elsewhere is the same card.
Its head names where it runs right after its meta line, "Fix the footer · on Mac mini", however long the task's title: the title gives way, the place never does (`../cards/ResponseCard.prompt.md`).
The facts strip at its foot names no computer, since the head already does.
The helper's summary carries the same fact, "website · on Mac mini", and its task record names the computer in Details' Runs on; its Tasks row names no computer.
Pull requests are still opened, checked and merged from this computer.

**Out of reach and waiting.**
Feed lines, never cards:
- "Mac mini is out of reach.
  Its work on website catches up here when it is back."
- a computer that left your GM, never said to catch up: "Mac mini runs work for another GM now.
  Its work on website stops when you remove it here."
- "api's next task waits for Mac mini.
  It never runs on this computer instead."
- a day later, once: "Mac mini has been out of reach for a day. api's next task still waits." and "To run it here instead, set api to run on this computer."
- a task with its own Runs on is named by its quoted title instead: `"Fix the footer" waits for Mac mini. It never runs on this computer instead.`, a day later `Mac mini has been out of reach for a day. "Fix the footer" still waits.` and `To run it here instead, ask your GM to run "Fix the footer" on this computer.`, then `"Fix the footer" started on Mac mini.`
- "Mac mini is back.
  Its work on website caught up." and "api's next task started on Mac mini."
- an older HeyGM there: "api's next task waits for Mac mini.
  It takes no new work until it is updated.", a day later "Mac mini has taken no new work for a day. api's next task still waits." and "To run it here instead, set api to run on this computer."
  The wait updates Mac mini by itself, or raises its Update card again, even after Not now (`UpdateNudge.prompt.md`).
- a computer on an older HeyGM, for a task with no project: `Mac mini needs an update to run "Find why the disk is full". Update it in Settings → Devices.`, once, and the task starts by itself when it is updated.
- a computer with no sign-ins: "MacBook Air has no sign-ins yet. website's next task waits until it has one."
- a sign-in there a cut-off withholds (`SignInOnAMac.prompt.md`): "api's next task waits for Mac mini's own Claude sign-in." when the sign-in is lost or refused, and "api's next task waits for Mac mini's Claude plan's allowance, which resets 1:10pm." when the allowance is spent, with no day's line, then "api's next task started on Mac mini." once it serves again.
- running as another user: "Running as Builder is out of reach.
  It runs work only while Builder is logged in."
  After a restart: "Builder is not logged in since this computer restarted. api's next task waits for it." and "Log in as Builder once, then switch back."
  Then: "Running as Builder is back. api's next task started as Builder."

While its computer is out of reach a task's Tasks mark keeps its shape in `warn`, its Tasks row ends "out of reach", naming no computer, its status reason reads "Mac mini is out of reach" on its summary and its record; for a computer connected on an older HeyGM both read "takes no new work" and "Mac mini takes no new work" instead, and the GM neither nudges it nor calls it stuck (`../now/NowPanel.prompt.md`).
A computer that is connected while the app is still catching up with a task - after either side restarted - is in reach: the task's mark stays as it was, its Tasks row ends "catching up" in `--fg-3`, and its status reason, which the row's summary shows, reads "Catching up with Mac mini since 12:57 PM"; its cartridge stays in its place.
While HeyGM there is updated, the mark keeps its color, its Tasks row ends "updating" in `--fg-3`, and its status reason reads "Mac mini is updating"; after three minutes with no word of the update it reads out of reach.
For the first minute after the app starts, a computer not yet back reads "connecting".
Never the words away, offline, disconnected, assigned or placed for this, and never helper or runner for a computer (`copy/Vocabulary.prompt.md`).

**Why Automatic chose it.**
Task Details show the selected computer, then "Computer choice" with one short reason.
A native disclosure "Compared computers at start" keeps the candidate lines behind it, in the muted policy text, as saved readings from the start and never as live gauges; it keeps its open state and keyboard focus across updates.
A waiting Automatic task says it needs a compatible computer with room in Activity, never on a status card.
While it is not sure that the chosen computer is ready, the task says it waits for that computer and will not start elsewhere.
The confirmation of a project change names Automatic, and says the declared systems, architectures, required programs and allowance in words before it applies computer requirements.
