# The home stage's crew

This page is the desktop's stage.
The phone apps still draw the first version's scene of circling crew; `docs/crew-orbits.md` describes it.

## The cartridge table

Home shows the GM and the crew as a handheld console and its cartridges on one table (`src/renderer/src/character/cartridge/`).
Nothing on it circles or orbits: a cartridge travels only when something happened to its task, and holds still in between.

| What happened | What the table shows |
| --- | --- |
| A crewmate starts | Its cartridge flies out of the console and clicks into the slot box of its kind of job. |
| It works | It stays in its slot, a small film plays on its little screen, and a light runs along the copper to the console. |
| Its work saves a step | One of its four lamps comes on: a pushed version, a passed review, green checks, landed. |
| It needs the person | It pops halfway out of its slot, its light and its area's name say so, and the GM's face asks. |
| Its work is checked | It stays in its slot, and its little screen shows a looking glass with a light going over it. |
| It rests | It lies in the tray to the left of the console. |
| It finishes | It shows a tick in its slot, and comes out of it while the case comes up to the right of the console; it is pushed in, the lid closes, the new count shows on it, and the case goes away. While a card covers the board, it waits for the card to close. From another computer it comes through the cable and the console first. |
| Its work is dropped | It fades where it stands and goes into no case. |
| It waits on or reviews another crewmate | An arrow runs from its cartridge to the other one, across computers too. |
| Another computer joins | A new circuit is etched from the console to the board's edge, a connector rises there, and the computer slides in and plugs its cable in. |
| Another computer goes away | Its screen goes dark, it turns gray, its plug comes out and its circuit loses its light. |
| A job goes out to it, or something comes back | A light runs along the circuit and the cable. |

- **Where a cartridge stands** (`places.ts`):
  a task tagged with an area's word (`design`,
  `story`,
  `levels`,
  `ui`,
  `sound`,
  `art`,
  `animation`,
  `code`,
  `tests` or `release`,
  in any case) stands there and a review stands at Tests.
  Every other task stands at its work area (`src/shared/workAreas.ts`): the one the GM named as it filed the task or its plan's part.
  In a game a filing with no area is refused with the areas to pick from (`src/core/orchestrator/namedArea.ts`), since a model leaves an optional fact out.
  A game's first version and a small change, which the app files itself, stand at Code.
  Work filed under a task, or found by a helper at work on one, takes that task's area when it names none, and work with no area stands at Code.
  The area only places the cartridge; it changes nothing about how the work runs.
- **What it looks like** (`figures.ts`), so it can be told apart at a glance:
  - The shell's color says the kind of job: orange for design, blue for sound, pink for art, green for building.
    Nothing else has a color of its own: yellow alone means it needs the person.
  - The little screen shows the job's area as a picture.
  - The sticker names the model in the words Settings uses, on two lines when it is long.
  - One to five plus signs say how hard the model thinks: low, medium, high, extra high, max (`runsOf` in `places.ts`).
    None is lit for a model that does not reason, or whose record cannot say.
    The board's row carries the level (`TaskView.reasoning`), and a cartridge keeps what it last knew while it leaves.
- **The case** is there only while finished work is put away in it, and nothing on the board opens it.
  It holds what the fact "finished" counts and its list names (`app/work/finishedCase.ts`), the last eight in view and all of them in its count.
  The person finds finished work at that fact, under the board.
  News that tells of no piece of work has a plain gray shell.
- **Alone**: with nobody out and the greeting up, the console stands in the middle with no table.
- **Reduced motion** lands every change at once and shows the GM's steady face: resting, listening or working.
- **Two owners**:
  `CrewRoster` (`crew/roster.ts`) says who is out,
  what each is doing and which group it sits with,
  and knows no positions;
  `CartridgeTable.arrange` (`cartridge/table.ts`) turns its frame into places.
  Pointing, summaries, labels, the camera and browsing by keyboard read the table's places.
- **For a journey**:
  the near canvas says each cartridge with its place and look in `data-cartridges`,
  where each stands in `data-cartridges-at`,
  the arrows in `data-crew-arrows`,
  what only a number counts in `data-piled`,
  and the case's count and whether it is away, open or shut in `data-case`.
- **Pictures**: `cartridge/art/README.md` says how they are made.

### The board and its areas

The GM's console is always the board's exact middle, and the board is as wide to its left as to its right (`cartridge/layout.ts`, `layout.test.ts`).

- **Ten areas in four families** (`src/shared/workAreas.ts`) stand in two rows, each under its name, a family always in one row.
  An area with nobody at work keeps its box, quieter.
- **It grows with the work.**
  Three cartridges fill a slot box; a fourth brings the area another, the area widens or deepens, its neighbours make room, and the board grows on both sides alike.
  The scene shrinks to stay in the window, and the letters do not: a name keeps its size on the screen however small the board is drawn.
- **A number counts the rest.**
  An area shows nine cartridges, six in a low window, and `+5` stands on it for the other five (`shownIn`).
  The tray holds eight, another computer's board six.
  Whoever needs the person is always among the ones shown.
  A press on a number opens the list of its place.
- **Quick to draw**: the board and its copper are drawn once and kept until a part moves (`board.ts`), and what is gray for a computer that is away is dimmed once and kept too (`dimmed.ts`).

### The list of an area or a computer

A press on an area, the tray or a computer opens its list beside it (`crew/CrewCloser.tsx`): who works there, whoever needs the person first, six rows and then Show all, fewer in a low window.
Each row says what the helper is called, "Art guy" or only "Helper" for work with no area (`cartridge/helperOf.ts`), and what it does now unless it rests.
A row opens that task's record, or the question itself of a helper that needs the person, as a press on its cartridge does; from the keyboard, focus comes back to the place once that card goes.
An area with nobody says whether its helpers rest, and offers to start a message to the GM about it, and a computer that is away says so and leads to Devices.
The rest of the board goes dim while a list is open.
Every area and computer is a Tab stop with a name that says how many work there;
Enter opens the list and puts focus on its heading,
Esc or a press elsewhere closes it,
and focus goes back to where it was.
The list ends above the line of facts.

## Coming, going and catching up

`crewSignal.ts` holds the one shared `CrewRoster` and feeds it from the task stream.

- **At start** the crew already at work are in their places, with no send-off.
  The window seats them from the first board it reads, whichever reader asks first (`followStageBoard`, `src/renderer/src/app/stageBoard.ts`).
- **After a gap** the window reads the roster again on each catch-up and each time its link to the GM comes back (`readBoard`,
  `src/renderer/src/app/store.ts`;
  `tests/browser/crew-link-back.test.tsx`).
- **The board has the last word.**
  A crewmate it no longer lists as active work is put away, once the board's `seq` has reached the `task_changed` that sent it out (`reconcileCrew`).
  A task a failed start erased closes with no event of its own, and leaves this way.
- **Starts at once** go out one after the other, 160 ms apart.
- **A departure is never missed**: it is handed out in at least one frame, however late that frame comes.
- **The GM answers** a crewmate going out or coming home, a report, and anything sent that reached a crewmate.
  The core announces the last as a `task_event` with `reached: true` (`announceReach` in `crewSteer.ts`), never when a message is only recorded (INF-759).

`crew/roster.test.ts` and `crew/crewSignal.test.ts` hold these.

## Arrows between crewmates

A crewmate that waits on another has an arrow to it, and a reviewer has one to the builder it reviews.
Both show at all times, on one computer or across two, in a color of their own (`--fg-3` for a wait, `--wire-hot` for a review).
Nobody moves for a relationship: each cartridge keeps its own place.

- `dependencyVisual.ts` says who waits on whom, for the stage and the Tasks panel alike.
  A blocker with no crewmate draws no arrow; the summary names it.
- A review is the host's own `reviewOf` on the task, never guessed from a title.
  A builder held on its own reviewer draws the review alone.
- A task with parts draws no mark of its own.
  Its running parts are crewmates like any other, and a part's summary names the task it belongs to.
- `crew/roster.test.ts` holds the rule; `tests/e2e/computer-clusters.spec.ts` reads the arrows across computers and `tests/e2e/crew-board-delta.spec.ts` through board deltas.

## Multiple work computers

Each other computer stands round the GM's table on a cable of its own:
right,
left,
behind,
in front,
and round again,
in pairing order,
so the table stays in the middle (`PORTS`,
`cartridge/peers.ts`).
A circuit on the board runs from the console to its connector, clear of the areas.
In a room narrower than the table is wide, all stand behind it and in front.
A computer with no crew stands there too while it is within reach.

Up to four each show a small board with their cartridges,
three in a low window;
past that every one shows its console alone,
whose face says whether work goes on or someone needs the person (`boardsOpenIn`).
A press on either opens its list.
Its name stands beside it and takes more room in a wide window; what does not fit is cut with an ellipsis, and the list's heading says it in full.
`CrewRoster.clusters` says which groups are on the page and `CartridgeTable.boards` lays them out.

**The crew layer.**
Two canvases hold the scene, one behind the GM and one in front (`crewCanvas.ts`); the table says their size (`CartridgeTable.box`).
They lie under the rails, their panels, the cards and the message box, and nothing in the app moves for them.
A crewmate under a panel or a card takes no pointer.
A rail's empty space is stage, so a crewmate under it opens its summary and its task as anywhere else (`tests/browser/crew-under-rail.test.tsx`).

**The room the panels leave.**
The room is the window less what each rail reserves (`--crew-stage-rail-left` and `--crew-stage-rail-right`).
A rail with an expanded or held panel, or the create-your-own-panel slot, reserves its width; a held panel is one folded only to clear the input (`docs/renderer.md`, "The header-only fallback").
A card can fold a rail out of sight to borrow its space without changing the crew room (INF-8767's approved plan, the captain's "Fit to the open panels" and "Slide the scene into the room").
A rail whose collapsed headers hold no held panel reserves nothing without that slot, and neither rail does while both fold to give the message box its width.
The scene's reach is kept per side from the first mate's center, from the boards on it, so it holds still while cartridges move (`CartridgeTable.reach`).
The scale is the smaller of the height fit and the room's width over the scene's,
never under the floor from the width;
then the first mate moves from the window's center the least distance that keeps the whole scene inside the room,
and the scene centers in the room when even the floor cannot fit it (`frameScene`).
While neither rail reserves room, the rails inset nothing: the room is the whole window.
Panels, cards and the message box never move for it; only the scene does.
The stylesheet holds the same rule (`frameSceneScaleCss`,
`FRAME_SCENE_OFFSET_CSS`) over registered lengths for the room and the reach (`scene.css`),
so opening or folding a panel,
or a crewmate going out or coming home,
glides the fit and the slide over the rails' motion token,
reduced motion lands them at once,
and a still frame keeps fitting.
The loop writes the reach and reads the room and the reach as the glide has them,
re-measures the scene on every pointer move while it glides,
and paints a fresh still frame under reduced motion when a panel opens or folds,
so hover,
summaries,
names and paging follow the moved scene.
One computer follows the same rule.

**Looking closer.**
On the bare stage the wheel and a pinch zoom at the pointer, dragging empty ground moves the board, and a double click zooms in one step; Shift with the wheel, or a sideways scroll, moves it sideways.
While the stage or the view's own buttons hold the keyboard, `+` and `-` zoom, the arrow keys move and `0` goes back.
The view stays between the whole scene in its room and twice its size (`CLOSEST`), and stops at the room's edges, without scroll bars.
Once it has moved, a small bar in the bottom corner shows zoom out, zoom in and Reset view (`design/core/ViewControls.tsx`); Reset view glides back over `--dur-med`, at once under reduced motion.
The bar is the one every zoomable view shares, and the camera's files hold no word of the board (`crew/sceneCamera.ts`, `crew/sceneCameraInput.ts`).
The view stays as the person left it, through a restart too (`crew/savedView.ts`, kept on this computer alone).
A still press opens what is under it; a drag opens nothing.
The pointer stays the arrow at rest,
since the bare stage is every empty spot of the window;
only while a press drags the scene does the whole window show the closed hand,
which goes on release,
when the pointer leaves the window or when the window loses focus.
`tests/e2e/crew-camera-cursor.spec.ts` reads the cursor at rest, during a drag, after release and after the pointer leaves mid-drag.
The panels, cards, message box and top bar keep their own input.
The untouched view follows the room; after an input, resizing or changing panels preserves the chosen point at the room's middle where the bounds allow.
Once moved, the camera no longer follows the message box's vertical lift, so opening or closing a card does not move it.
An untouched board rises with a growing message only until its top meets the top bar.
While the chat's last lines stand over the message box,
the board draws smaller above them (`--crew-lane`,
`crew/sceneFrame.ts`);
over a moved view they get a solid ground instead (`app/lastTurn.css`).
Tab to a place or a crewmate outside a moved view brings it in.
`tests/browser/crew-view.test.ts` holds the view and its bar, `tests/e2e/crew-board-lists.spec.ts` the lists, the numbers, the chat and Tab together.

**Placement arrives with the row.**
The core creates a placed task's row with its computer in the same write (`CreateTaskInput.deviceId`), so the crewmate starts on its own computer's board.
A placement that arrives later moves its cartridge there.
A control-only device has no place on the stage; a device explicitly known to be another user on this Mac counts as home.
The task board and `task_changed` carry `executionDeviceId`, the task's actual execution placement, with null meaning home.
Names and the project's current Runs on never determine identity.
A paired view of an older home that has not published placement keeps the existing stage rather than inventing groups; the computers come once the home supplies those facts.
An unreachable peer remains configured, so it never collapses a multi-computer scene into the single-computer path.
A computer keeps its side of the board while the window is open, also when it goes and comes back.
Its console dims and its plug comes out; what its crew do now is not guessed.
A board says why beside its name, and a console in its description and its list.
That word says why it is away with the word Devices uses (`awayWord`,
`docs/devices.md` "Updating"):
Updating while its update is followed,
Connecting while its connection is being made,
both in the name's quiet color,
and Out of reach in the warning color otherwise (`tests/browser/crew-remote-away.test.tsx`).
A removed computer that still owns active work keeps an unavailable place until those tasks leave.

Each page shows home and at most ten other computers, without limiting tasks or computers.
Previous computers and Next computers are Tab-reachable controls;
Previous work computers and Next work computers are commands in command search,
with no default shortcut (`tests/browser/crew-table-pages.test.ts`).
Every cartridge drawn on the page is keyboard-inspectable even when model names are hidden or unassigned, and the lists name the ones a console or a number holds.
While the crew is browsed from the keyboard, Tab to a crewmate the camera left outside the room moves the scene until it stands inside (`tests/browser/crew-table-browse.test.ts`).
A cartridge's keyboard target is at least 24 px,
which can cover a neighbour packed closer than that,
as in a full tray,
so the pointer over one reads,
focuses and opens the nearest painted crewmate (`crewHit`),
which is the target's own unless a neighbour's target covers it (`tests/browser/crew-packed-hover.test.tsx`).
Enter opens its existing task record; Esc releases the summary.
All boards and their controls hide with the character frame under cards.
`tests/e2e/computer-clusters.spec.ts` drives actual saved placement through boot,
keyboard inspection and record opening,
minimum-width fitting and overflow paging,
with every remote crewmate clear of the home crew and,
at the minimum width,
inside the window.

## Grouping the crew

Settings → Appearance's **Group crew animation** (the captain's INF-6955 and INF-14053 plans) seats the crew By computer (the default),
By project,
whichever computer runs each crewmate,
or with No grouping,
every crewmate at the GM's own table.
Each device keeps its own choice,
so different devices draw different groupings:
the computer where the first mate lives keeps its choice in its own settings row (`crew-grouping`,
kept only while it is other than By computer) for its windows;
a computer that controls the first mate from elsewhere keeps its own in its look (`docs/view.md`);
each phone keeps its own beside its Theme and never sends it (`docs/ios.md`,
`docs/android.md`,
"Grouping the crew").
The row's line reads "Which crew sit together in the crew animation" and then "Set on this computer only",
and the row shows with two projects of the person's own (the project pill,
`docs/project-focus.md`),
a second computer that runs work,
or a choice other than By computer (`useCrewGroupingShown`);
it is one Tab stop of three pills whose left and right arrows move the choice.
Command search's Group crew animation by computer,
by project and No grouping in crew animation (`crew-grouping.computer`,
`crew-grouping.project`,
`crew-grouping.none`,
no default key) and the first mate's `crew-grouping` appearance action set it on this computer too;
a key saved under the retired `crew-grouping.toggle` runs By project.
A computer or phone without `crew-grouping-none` is never sent No grouping and reads By computer (`src/shared/contract-changes/crew-grouping-none.md`).

The rule is `groupPlanOf` and `groupOf` in `character/crew/crewGroups.ts`, pure so the phone replays its own readings; `CrewRoster.setGrouping` hands it to the stage:

- A crewmate whose computer is away (out of reach, updating, connecting or removed) stays in that computer's frozen group, as above, whatever the grouping (the captain's answer A on INF-14053).
- With No grouping,
  every other crewmate sits on the GM's own table,
  which has no name (the captain:
  "everything grouped under the default first mate cluster");
  no board is needed,
  and the rest of this list is By project's.
- The built-in projects,
  Scratch and the app's own workspace (`builtInProject`:
  no repository,
  or a `personal` one),
  always sit with the first mate (the captain:
  "the default built-in projects should always stay with first mate").
- So does the middle project: the only project of the person's own with crew outside an away computer's frozen group, else the window's focused project, else none (the captain's written-in answer).
- A starting crewmate takes its project's group from its first frame:
  its start's change (`task_changed`'s `projectId`) names its project ahead of the board,
  which is pushed after it,
  and the stage prefers the change's word (`CrewRoster.setProject`).
- A crewmate whose project nothing names yet,
  as when an older core's change carries no project and its spawn arrives before its board row,
  keeps its computer's group until the row arrives;
  the others keep theirs.
- A crewmate the board has named a project for keeps the group it sits in,
  a project group or the GM's own table,
  when the board stops naming it,
  as when a closing task's row goes before it goes home,
  so it goes home from there (`CrewRoster.groupOf`);
  one the board has never named still follows its computer's group,
  so a late placement moves it.
- Every other crewmate sits in its project's group, `project:` and the project's id, named for the project and seated in the board's order.
- The GM's own table,
  which now holds crew from every computer,
  is named for the middle project while that project's crew sit there,
  and has no name otherwise (the captain's choice;
  `CrewRoster.labeled`).

A project group whose last crewmate is leaving stays on the stage until it is home, so its cue reaches the first mate (`CrewRoster.clusters`).
A group stands round the table as a computer does, with the same paging and names; the page controls and their commands in command search read Previous projects and Next projects.
With one group of the person's own, or No grouping, and nothing away, everyone sits on the GM's own table and the stage is the single-computer one.
Until the board names any project, as before the first board or with an older home, By project stays grouped by computer.
By project,
while a crewmate's summary is open,
the light falls on its computer's crew across every group (the captain's answer:
"Its computer's crew,
across every group";
`restedLight` with the stage's `computerOf`),
in place of its project's.
`crewGroups.test.ts` holds the rule and the stage:
one project across two computers in one group,
an away computer's frozen group,
a starting crewmate seated in its project's group from its start's change,
a crewmate whose project is not named yet and its late placement,
one the board stops naming as it closes in a project group or on the GM's own table,
a stage of one group,
a leaving group's way home,
switching off,
the rest light,
No grouping's single unnamed group beside an away computer's group,
and a seeded check of No grouping's rule over generated rosters on the real stage.

## The project focus

While the window is focused on one project,
or a pointer or the keyboard rests on a project's pill in the top bar's open row,
every crewmate of another project drops to a quarter of its light (`OUT_OF_FOCUS_LIGHT`,
the captain's staged level on INF-1091),
and its model name and state word with it (`docs/project-focus.md`).
The light eases over `--dur-med` each way and is a cut under reduced motion, where the stage repaints once for the change.
A crewmate whose project the board does not name stays lit.
While a crewmate's summary is open,
from a pointer rest or its focused name,
the stage lights that crewmate's project on every computer the same way,
in place of the window's own light (INF-6951,
`restedLight`).
The light follows the summary,
not the pointer,
so it changes after the summary's beat and a sweep across the crew does not flicker;
leaving,
Esc or a press puts back the held focus,
a pill's rest or no light.
A crewmate whose project the board does not name leaves the window's light as it is, and a Tasks row or an Activity line lighting a crewmate (its brackets) lights no project.
The light is the last thing the stage's frame passes through before it is painted (`lightFrame`, `src/renderer/src/character/crew/focusLight.ts`), so every painter and label reads the same alpha.

## Continuing-work posture

Tasks dots, the cartridges' looks, and the working/idle counts read one host-derived `workPosture` from the task board and `task_changed` events.
It is presentation only: `activity`, turn control, the idle clock and the supervision witness order are unchanged.
One reader beside the board: the quiet check refresh skips a task whose posture reads idle behind another task (`docs/forge.md`, "The check watch").
The card-thread Working badge still reads turn activity.

Active means a running turn, a live host/client job, watched checks, deliverable guidance (including retry backoff or a captured captain reply), captured settlement, or a finite automatic wait.
A decision card does not cool a worker while evidenced work continues.
Host jobs remain active past their two-hour inspection bound; that bound remains a supervision rule, not proof of exit.
An account cut-off or quota gate pauses queued delivery.
A question with no continuing work and a dependency with no continuation are idle.
So is a task only someone outside can move - a contribution once its checks finished,
a put-off until an event from something connected,
an owner its crewmate declared outside - and a put-off until the captain's word;
a put-off until a time is an idle timed wait,
and one until another task's close or an event the app tells of a task is a dependency.
Paused/unknown postures stay cool; the Tasks dot's tooltip carries the reason.

A background wait is working with a look of its own (INF-676, INF-1777).
Waiting on its checks (posture active, reason `checks`) or on a batch, a crewmate stays in its slot with the waiting light, and its label's film holds still.
Local work it left running (reason `job`: a host job, a heavy run, or the Claude client's background list) looks like work, because it is.
The Tasks row draws either as a dot inside a dashed ring, the accent for checks and ember for local work, still reading `Working · Waiting for checks` or `Working · Background work continues`.
Interrupted turns retain the danger dot unless continuing work is known.

Waiting on the person is the Tasks panel's one fact:
a crewmate whose task sits under Waiting on you (`nowGroupOf`),
a ready decision,
a required action or a put-aside card,
pops halfway out of its slot,
whatever its posture says (INF-1543).
`cartridge/table.test.ts` and `crew/crewSignal.test.ts` hold both looks;
`tests/e2e/task-wait-reason.spec.ts` and `tests/e2e/work-posture.spec.ts` read them off the stage,
and `crew/workingCounts.property.test.ts` holds that a cartridge looks at work exactly when the Tasks panel counts it as working now.

The host refreshes sequenced presentation changes after job membership, inbox, card/thread, account cut-off and task events, with reconciliation on the existing ticker.
Only active work has a live posture,
so its facts are gathered for active rows alone,
and the refresh walks only live rows:
a closed row's posture changes only with the write that closed it (`deriveWorkPosture`,
`TaskProtocol.refreshPresentation`).
One pass reads each live row's posture once, and the crew counts it announces reuse those readings (`WorkPresentation`, INF-1073).
The pass runs a quarter second after the first ask,
in an event-loop turn of its own,
and every ask before it runs shares it,
so its time never adds to the turn that asked (`PRESENTATION_WAIT_MS`);
a write's own row carries its posture at once.
A crew change,
such as a crewmate's turn ending or the next one starting,
asks for that pass instead of reading every active row's posture where it happens (`crewCountsPass`),
so a turn end that starts the next turn reads none of them,
and the pass after it reads them once.
That pass announces the counts even when no row moved, since a planned task claimed to start reads the same posture as before yet moves a count (`WorkPresentation.crewChanged`).
The pass publishes a row again only when the board or the row's last change lacks the posture and place it read,
so a write that moves only its own row sends one board push,
and a waiter its blocker's write moved is published for the stage,
which takes posture from the change alone.
The pass's own effects ask for no further pass: its republish write changes no posture (`TaskChange.republish`), and its own counts event is not a crew change.
Any other write or crew change, including one made while the pass runs, asks for the next pass; `workPresentation.test.ts` counts the passes and readings per change.
The pass stops with the core, so a write that lands after the quit, such as a background job's exit or a closed task's temporary-folder sweep, runs none (`core.wiring.test.ts`).
Boot derives the same answer; persisted job rows are history, not live jobs.
Claude's complete background list replaces membership on each signal.
Attachment/transport loss invalidates the previous membership.
Until the installed client supplies a valid list, absence of background work is unknown (the current SDK emits no startup list).
This does not change recovery or assume every installed client supports that signal.

## Crew labels

Each crewmate's label shows one thing,
the captain's choice in Settings → Appearance → Crew labels (INF-13224's plan,
the captain's words:
"a choice between a few options:
model name,
task key,
or a short max-3-word desc of the task"):

| Choice | The label |
| --- | --- |
| Short title, the default | the task's short title as its author wrote it, else its title's first three words with an ellipsis (`taskShortTitle`, `docs/task-record.md`, "A task's short title"), from the crewmate's arrival; a reviewer's reads `Review: ` before its builder's short title while the builder is on the task board, else its own |
| Model | the current model's display name; empty before a model is assigned |
| Task key | the task's key, such as `INF-12`, in the code font, from the crewmate's arrival |
| Off | no label |

The label stands over its crewmate’s cartridge while it is pointed at or holds the keyboard, on a plate that keeps its size on the screen.
It follows the sequenced task board (including reroutes,
title changes and a builder's new short title on its reviewer's label) and,
for Model,
the available catalog,
including by-name offerings (`crewLabelNames`,
`crew/useCrewBoard.ts`).
An unknown model falls back to its ID; before assignment a model label stays empty (captain: “when it's not assigned yet, just leave it empty”).
Known OpenRouter maker prefixes are removed for display by the namespace-keyed exact map in `src/shared/modelDisplayName.ts`.
Unknown/custom labels remain unchanged; catalog labels, provider/model identity and routing are untouched.

One label shows at a time, since the board carries the names of its areas; the list of an area names everyone in it.

Its text keeps its size on the screen however small the board is drawn, and a long one ends in an ellipsis.
A label is part of its crewmate:
pointing at it,
or focusing it from the keyboard,
opens that crewmate's summary - which carries the complete model name and title - and pauses the stage like pointing at the crewmate itself;
a click or Enter opens its task record,
and Esc lets it go.
The separate full-name plate under the formation is gone (captain, FI3-398: "fold it in").
The formation and choreography do not change for the labels.
Labels hide with the character’s mounted, inert frame behind cards and do not take focus there.
The last turn above the input is separate (`docs/composer.md` "The last turn").

Settings → Appearance → Crew labels is four pills, Model, Task key, Short title and Off, and writes the core-owned appearance record through ShellPreferencesService (`crewLabels`).
It reads Short title on a fresh install,
and Off where the older Crew model names switch was turned off:
the look keeps that switch (`showCrewModelNames`) false for Off and true for every other choice,
so an older build still shows or hides model names as the choice says (`crewLabelsOf`,
`docs/saved-data-compatibility.md`).
Short title is the default,
at the captain's ask "including swapping users who have been on the current default to the new default":
a look on Model,
chosen or never chosen,
moves to Short title once,
Task key and Off stay,
and a Model picked afterwards stays (`DEFAULT_CREW_LABELS`).
The choice takes effect at once and survives a restart with a fresh window profile; theme and wash writes preserve it.
A computer that shows another's first mate keeps its own choice, as it keeps the rest of its look (`docs/view.md`).
The first mate changes it through the `crew-labels` line when asked;
a panel reads and changes `crew-labels`,
and still reads and changes the older `crew-model-names`,
whose visible means anything but Off and whose turning on shows Short title after Off and keeps any other choice (`docs/ui-plugins.md`).
The phone apps draw no crew labels and have no such row.

A crewmate's state word ("Working" or "Idle") is a second line on the same anchors,
4 px under the cartridge,
drawn for someone new until each word has been seen in full (docs/first-launch.md "The crewmate's state words").
It shows only on a crewmate that has arrived and whose state is known, whether or not model names show.
It hides with the character's frame behind cards, hides while its crewmate's summary is open, and never changes a color, a motion or a summary.

`tests/e2e/crew-model-labels.spec.ts` verifies real catalog names,
complete-name access through the summary (pointer and keyboard),
task keys in the code font,
short titles written and cut,
default/off/restart behavior,
unscaled text and bounds in both themes and narrow/roomy windows.
It also sends one more crewmate out and brings it back, with labels off throughout.
Product captures are written by `crew-model-labels.spec.ts` into the run's own results folder.

## Slowing near the pointer and the crewmate summary

Captain's ask (FI3-398,
plan accepted 2026-10-01):
"when user mouse move close to the main view's character + crew animations,
the whole animation should slow down drastically,
and allow user to mouse hover on each crewmate to see a small HUD-style summary for what the task is and what it's doing";
then "when mouse actually hover on a crewmate,
let's pause the animation completely. also,
avoid text wrapping in the small popover if possible. we can ellipsis".
It replaces the earlier rule that inspecting never pauses or changes the animation.

**One stage clock.**
`character/stageClock.ts` is the one time source for the character and the crew:
stage time advances by real time times an eased rate,
both animation loops read it (asking twice for one frame answers the same),
and every stamp the stage animates is taken from it (`stageNow()`:
the boot roster,
crew events,
the character's sim and a tap).
So the GM's moves, cartridges in flight, their films and lights, and departures slow and stop together.
At rate 1 stage time is real time minus a constant
- bit-identical to the raw frame time until something first slows it - and at rate 0 it does not move.
  Theme re-reads and the pointer's rest stay on real time.

| Where the pointer is | Rate |
| --- | ---: |
| Away from the formation, absent, or nobody out | 1 |
| Inside the zone: within 28 px of a crewmate | 0.1 |
| On a crewmate, or its name has the keyboard | 0 |

The zone is 28 px round every crewmate there to point at, in screen pixels after the scene's fit (`inCrewZone`, `crew/hover.ts`), so the air between them runs at full speed.
Every drop eases with a 0.11 s time constant (settled in about a third of a second) and every rise with 0.23 s (about 0.7 s), integrated exactly so the result does not depend on frame timing.
A pointer that rests inside the zone for 3 s, on no crewmate, lets the stage go; its next move slows it again.
A pointer resting on a crewmate holds the pause indefinitely.
The rate is 1 whenever the pointer leaves the window,
the window loses focus or is hidden,
the character's frame is hidden under a card or record,
the view is not home,
or the pointer is over something that is not the stage (a rail,
the input,
the top bar).
Reduced motion has no rate: its one settled frame is already still.
During a pause the whole table stops, the GM's screen included.
The painted scene is stale by design while paused: a crewmate that arrives, reports or leaves meanwhile plays when the stage resumes.
While slowed, flights stretch, and the order of events is preserved because they are stamped in stage time.
Typing or talking does not by itself cancel the slowdown or the pause.

**Pointing.**
The crew canvases ignore the pointer,
so pointing is a hit test (`crew/hover.ts`,
pure) against the frames the table already returns,
run on pointer movement only:
a crewmate drifting under a still pointer triggers neither the pause nor the summary.
The pointer is on a crewmate within half its size plus 8 px of its painted centre (never less than 18 px);
the nearest wins;
it stays on that crewmate out to 1.6 times that radius,
and a neighbour takes over only once the pointer has left the held one's own radius.
A departing crewmate is not a target.
One packed among others is reached no further than its own middle (`reach`).
The near canvas publishes where each landed cartridge stands (`data-cartridges-at`), so a journey's `pointAtCrewmate` waits for the crewmate it wants and points there.
The pause begins the moment a crewmate is acquired.
It ends when the pointer leaves it, on Esc (which keeps it closed until the pointer has left that crewmate), under a card, or when the crewmate itself is gone.
It works at every crew size, independent of the labels' choice.
A click on the crewmate being read calls the shell's `openRecord(taskId)` - the record its Tasks row opens - and is not a tap on the character behind it.

**The summary.**
One DOM panel (`crew/CrewSummary.tsx`,
`crew/summary.css`),
130 ms after the pointer lands,
in the captain's instrument look:
corner brackets round the crewmate,
a hairline to the panel,
squarer corners,
and an uppercase micro label in a side column beside each line (the captain's pick from the FI3-427 mocks,
2026-10-01).
The model,
the task's Difficulty badge,
then its pull request with its checks as one state and its time,
sit in one row under a hairline,
each value under its own label (INF-2528,
the captain's direction B:
"the preview should remain concise and only the most critical information. more details should be shown in the task card");
the reasoning,
its footnote,
the check counts and every wait's times are the record's alone.
Its lines are the shared task facts (FI3-565 piece 2,
the design skill's NowPanel "Shared task facts"):
one projection,
`taskFactsOf` (`src/shared/taskFacts.ts`),
drawn by one component (`design/core/TaskFacts.tsx`),
which the task record shows too,
so one task reads the same values on both;
the record adds the details the summary leaves out.
The record places the fact strip just above its action bar, after its rows.
Once the record's read answers, the whole projection is that read's, the same one the record shows.

| Line | Content | Source |
| --- | --- | --- |
| first | task key, the shared status mark and word with its short reason, never a wait's recorded time, a lone wait naming where its line stops and that task's hold; wrapping when long | `tasks.board`, then `tasks.detail`: `taskStatusOf` |
| BLOCKED BY | each standing blocker's key; its recorded and end times are the record's | `tasks.board` `waits` (`dependency`), else `blockedBy` |
| TASK | the task's title, wrapping in full | `tasks.board`, then `tasks.detail` |
| PROJECT | the project's display name, wrapping, under Task; absent when the board has no name for it | the Tasks row's own lookup, `projectNameOf`: `tasks.board` `projects` by `projectId`, else empty |
| TAGS | the tags the task carries, by name, wrapping, under Project; absent when it carries none (`docs/task-tags.md`) | `tasks.board` `tags` |
| FIRST MATE | the first mate's verdict on a crew filing left for Start, wrapping in full, under Tags; absent on any other task (`docs/task-record.md`, "A task waiting to start") | `tasks.board` `crewFiling.verdict` |
| NOW | the crewmate's own newest doing - its own row, its newest action or its last sentence - and that doing's short age (`docs/task-record.md`, "The Now line") | `tasks.detail` `activityLog` and `said`, read only while that crewmate is pointed at, live while open |
| MODEL (strip) | the full model display name, ending in an ellipsis before the row would wrap; absent before assignment | the one model-name lookup (`modelNames`, `src/shared/modelDisplayName.ts`) the labels, the record and the core's `ModelSlots.nameOf` use |
| DIFFICULTY (strip) | how hard the task is, the level its routing asked for, as the `SlotBadge` Settings → Models draws it (On demand, Hard, Normal, Simple); the served level when the record cannot say; absent before routing | the routing decision's `asked` (`modelReason`), else `tasks.board` `tier`, the level the crewmate's solid shows |
| PULL REQUEST, REVIEW (strip) | the pull request (or branch) by its label as plain text, then its checks as the merge card's dot and one state with how long they have run or took (`running for 11m`, `passed in 14m`), and on a second row a review's verdict; absent until the task has a change or a checks reading, except that a task with no change shows the newest run it started by hand and the app watched in a CHECKS cell (`docs/forge.md`, "The checks cell's time") | `tasks.board` `delivery`, the state through `currentCheckState` (`not read for this version` for a reading of an earlier version) |
| PRIORITY (strip) | the record's word for a priority other than normal (Urgent, High, Low), first on the strip's second row before a review; absent at normal | `tasks.board` `priority`, through `taskPriorityWords` (`src/shared/taskFacts.ts`) |
| Reasoning, footnote, check counts, watch schedules (record only) | the reasoning its session opened at, why it is lower than its level asks, every check state's count, a refusal's reason and each watch's next read; the summary never shows them (INF-2528) | `tasks.detail` `reasoning` (`docs/routing.md` "Reasoning effort"), `delivery`, `waits` |
| Why this model (record only) | a disclosure under the strip drawing the steps that chose the model, kind then difficulty then model, with the allowance bars of the models weighed at that level and why each other model did not take the work; the summary never shows it (INF-1714, INF-11730) | `tasks.detail` `modelReason` and `modelChoice` (`docs/routing.md` "Why this model on the task record") |

The status, the task title, the project, the tags and the first mate's verdict wrap in full.
The other facts stay one line, the panel is as wide as its longest line up to 360 px, and a longer note ends in an ellipsis while the note's age stays whole at the panel's right edge.
360 px leaves every state the app can show whole beside its key (`crew-hover.spec.ts` checks that the shown state reads whole).
The strip's row never wraps:
a value the record cannot say leaves no gap,
a pull request's number and the checks' time are never cut,
and the rest gives way in the design skill's order (`components/mate/Crewmate`),
each part ending in an ellipsis inside its cell.
The status may wrap, to two lines at most, as may the task title and the project.
A cut-short line is not expanded in place; the record has the full text.
The panel sits beside the crewmate on the side away from the character, level with it; where that has no room, under or over it; and only then on the character's side.
It keeps inside the window between the top bar and the input, never under a rail's panel, and clear of the crewmate's own name.
If none of its preferred positions fits, it searches the remaining space along the panels' edges, keeping the same size and a hairline back to the crewmate.
When rail content leaves no clear place, the same summary, brackets and hairline use the window-wide layer above the rails, so sidebar rows never obscure the summary.
Only that no-room case may cover sidebar content; as soon as a clear place exists it returns to the ordinary layer.
Placement measures visible panels, the create-panel slot and the More row, and its coordinates stay physical in either text direction.
While a summary is open, its room source observes rail, control, top-bar and prompt geometry, including panel moves and newly mounted controls, independently of the animation clock.
Late panel resizing or folding repositions the same mounted summary under reduced motion without another pointer move.
It lives outside the fitted formation, so its type is never scaled, and it follows the painted crewmate with compare-before-write, so a paused stage with unchanged room touches no DOM.
It is read-only - no buttons - and never takes the pointer.
Under reduced motion the summary works against the still frame.

**From a Tasks row** (FI3-565 piece 3, the design skill's NowPanel "Row hover").
Resting on any Tasks row opens the same `CrewSummary` for that row's task,
after the same beat (`CREW_HOVER.dwellMs`);
a row the board no longer lists (the filter's `earlier` group) takes its first facts from the record's read instead.
The Tasks panel is a frame,
so it reports the row it rests on with the panel API's `point.peekTask` and the row's box (`src/panels/now/panel.tsx`),
and `null` when the pointer or the keyboard leaves that row,
presses it,
or Escs,
or the list moves under the pointer.
The keyboard's rest goes with its row instead: a focused row that moves reports its new box, and one whose task moves to another group keeps focus and its summary there (INF-902).
Leaving any other row lets nothing go:
focus leaving the row a click opened keeps the summary of the row the pointer rests on,
so an Esc in the window then closes that summary and not the record the click opened.
The host adds the frame's offset and keeps the row in a small view-state store (`plugins/point/taskPeek.ts`);
`plugins/point/PeekSummary.tsx` draws the summary in a window-wide layer above the rails and the cards.
A task board tile rests the same way from the board's card, and its summary sits beside the tile itself.
`placeRowSummary` (`crew/hover.ts`) puts it outside the Tasks panel on the stage's side,
centred on the row,
inside the window under the top bar and clear of the input and the other rail's panels (rising above what is in the way,
then the other side),
with the hairline from the panel's edge at the row's middle;
there are no brackets.
The host also lets it go when the pointer moves anywhere outside the frame,
on Esc (which then goes no further,
so a record open under the summary stays),
a scroll that carries the frame,
a resize or the window losing focus.
A scroll carries the frame only if what scrolled stands scrolled elsewhere than when the host measured the box:
the window hears a scroll at its next frame,
so a row or key the keyboard brought into view can report itself,
already in its new place,
before the scroll that brought it there (INF-1154).
Nor does a scroll carry the frame unless the frame moved with it:
the stage easing into place moves the frame with nothing scrolled,
and a scroll heard late would read that move as its own;
and a scroller that grows upward while scrolled to its end,
such as the Tasks panel's body when a panel above it shrinks,
has its scroll pulled back by as much,
so the frame and the row stay under the pointer.
A move the window receives aimed at the frame element itself is not outside it:
Chromium sends one as the pointer crosses into the frame,
often just after the frame has reported the row,
and the frame never reports that row again.
The pointer leaving the window lets it go too,
heard as the window document's `pointerleave`:
macOS hands Chromium's exit to the window's own page alone,
so a frame under the pointer never hears it and never reports `null`.
It never inspects a crewmate and never slows the stage; the lit task below puts brackets on that task's crewmate, and nothing else.

**From a feed line** (INF-1761, approved INF-1759 direction A).

Every Activity line opens a read-only line summary on rest, including the newest line in the collapsed header.
The panel sends `point.peekLine` with its recorded `feed.recent` line and box;
the host checks the line against the feed it presented and places it through the same `taskPeek` store and `PeekSummary` layer as a Tasks row.
`LineSummary` reads the recorded words in full, the kind dot and exact local time, then the task's title and project where the board or a task search knows it.
A task-less line has no task fact rows, and an unknown task keeps its recorded key alone.
The summary reuses the task summary's panel, beat, hairline, placement, width and motion; it lights its task but never pauses the stage.
Leaving, Esc, a press, scrolling, resizing or losing window focus closes it; after Esc or a press the same line stays quiet until the pointer leaves it.
Keys keep their own task summaries and clicks, and the list keeps its existing keyboard model: focus wraps every line and the arrows scroll it.
The collapsed header shows the line summary on keyboard focus too.
`tests/e2e/activity-line-preview.spec.ts` drives the line, short-line, key and collapsed-header journeys, while `point/linePeek.test.ts` owns recorded-line validation and read grants.

**The lit task** (INF-237, "hover a task anywhere, highlight it everywhere").
A rest on a task on any surface lights it on every surface that shows it.
`plugins/point/litTask.ts` is a second small window-view store beside `taskPeek`: `{ taskId, by }` or none, one at a time, the last rest winning, and a source lets go only of what it lit.
`taskPeek.set` and `taskPeek.release` feed it,
so every Tasks row,
board tile,
panel key,
card-frame key and window key publishes with no change of its own;
`CrewStage` feeds it the crewmate it inspects (a pointer rest or a focused name,
`by: "stage"`) and lets go when it stops inspecting.
It is lit the instant a rest begins and cleared the instant it ends, with no beat; the summary keeps its own 130 ms.
The stage follows it with the corner brackets alone:
for a lit crewmate that is not the one it inspects,
`CrewStage` draws the `.fm-crew-target` brackets round the painted crewmate (`placeLit`,
per frame with compare-before-write,
and once under reduced motion) and sets `data-crew-lit` on the formation.
There is no summary, no hairline, no pause and no slowing: `data-stage-rate` and the stage clock are untouched, as the 2026-10-01 ruling says a row's rest never moves the stage.
A lit task that is no crewmate here, or whose crewmate is leaving, draws nothing.
Its other followers are the Tasks row (`data-now-lit`),
the board tile (`data-board-lit`),
a panel's keys (`PanelView.litTaskId`),
a card body's or record's keys (`data-inf-lit`,
`docs/ui-plugins.md` "Pointing and the view") and the keys the window draws (`data-task-lit`).
Nothing is scrolled or paged into view: a lit row lights where it is.
It is window view state: nothing is saved and nothing crosses IPC.

**From a task key** (FI3-594, FI3-1271; the design skill's core rule "Task keys").
A card body's or a task record's frame reports the key it rests on (`cards/taskLinks.ts`),
and a key the window draws - a thread line,
a card's title,
the record's Now line,
a Settings row - reports itself (`cards/TaskKey.tsx`,
an `AnchorPeek`);
the same store and layer show the same summary for that key's task.
`placeKeySummary` (`crew/hover.ts`) puts it beside the card,
or the Settings section,
the way a row's sits beside its panel,
level with the key and with the hairline from the card's edge on the key's line,
or under the key's line (then over it) where neither side has room.
A key in a panel - Activity, Knowledge - points as a Tasks row does (`point.peekTask`), so its summary sits beside the panel.
The same window rules let it go, and also any other key press in the window, the card's frame leaving the window, the frame taking a new document, and a window key leaving the window.
`tests/e2e/card-task-keys.spec.ts` drives it:
the key's summary reads the same facts as its Tasks row's,
clear of the key and input in roomy and narrow windows,
a slide into the key from either side of the card with the synthetic mouse opens it,
and a key in a record,
a thread line,
Activity and Settings › Usage rests and opens the same way.

`stageClock.test.ts` covers the clock (bit-identical at rest,
one answer per frame,
the two easing constants,
an exactly still stage at rate 0,
the exact integral,
stamps between frames,
the rate rules);
`crew/hover.test.ts` the zone round each crewmate at every fit,
the hit test's acquire/stick/release radii and preferences,
and the summary's placement beside a crewmate and beside a Tasks row;
`crew/useCrewBoard.test.ts` the summary's facts,
`src/shared/taskFacts.test.ts` the shared projection and `design/core/TaskFacts.test.tsx` that the summary and the record show the same values,
with the record's model readout after its rows.
`tests/e2e/crew-hover.spec.ts` drives the real home view:
pointing opens the summary,
Esc closes it,
a click opens the record,
nothing opens under a card,
and the summary and record show the same task facts.
Stage-clock rates and easing belong to `stageClock.test.ts`; summary placement journeys use `expectClearOf` from `tests/e2e/layout.ts` rather than asserting a side, gap or hairline alignment.
Its second journey rests on a backlog,
an idle and a done Tasks row:
each opens its summary clear of the row and input inside the window,
the idle row's matches the summary its crewmate opens on the stage,
leaving,
Esc and a press close it,
the press still opens the record,
and a row's summary reads over an open record.
Its third journey slides into a Tasks row from the stage on its left and from the panel's edge on its right with Chromium's own synthetic mouse (`launchApp({ gpuBenchmarking: true })`),
because Playwright's mouse never sends the window that crossing move;
each slide opens the row's summary.
The slow rate itself is `stageClock.test.ts`'s, and the summary's look is judged by eye.

## Checks

- `cartridge/table.test.ts`: where a cartridge stands, its flight, asking, resting, the way into the case, a failed turn's shake, arrows, sharing a place and a packed one.
- `crew/sceneFrame.test.ts`: over generated rosters, computers and windows, every crewmate stays in the room the panels leave.
- `tests/browser/crew-table*.test.ts`: the painted table from the board's own rows, a cancelled crewmate, the still frame under reduced motion, both themes, the page buttons and browsing by keyboard.
  They open a window on a fresh home and replay the pushes the core sent (`tests/browser/crewWindow.ts`).
- `tests/browser/crew-planes.test.tsx`: 48 idle crew at the smallest window, all on the table, the table clear of the message box and a summary whole in the window.
- `tests/e2e/crew-table.spec.ts`: a move to a display of another density redraws the still table sharp (`onPixelRatioChange`, `src/renderer/src/character/pixelRatio.ts`).
  It is a journey because Chromium tells only a top-level page that the density changed.
