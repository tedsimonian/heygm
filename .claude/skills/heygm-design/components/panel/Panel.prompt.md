The panel primitives: the five looks every side panel is built from - `Row`, `FeedLine`, `MicroLabel`, `Empty`, `Disclosure`.
They live in `src/renderer/src/design/panel/`, and `@heygm/ui` serves them to every panel; `components/now/NowPanel` and `components/gm/ActivityFeed` are the specs they came out of.

**Row** - one list row: a `StatusDot` (or a task's `TaskStatusMark` in its place), the title on one line (ellipsized, `--text-sm`, `--fg-2`), and one trailing datum in `--text-xs` `--fg-3`, its digits in line.
A blocked or held row carries exactly one dim word after the title; a child row indents one step (12px) per level.
Hover lifts the background one step (`--bg-3`); the row whose detail is open beside the panel is accent-tinted (`--accent-dim`) with the title at full strength and no border at all.
A click is a POINTING gesture - bring something to the front, open a record - never a write.

**FeedLine** - one line of a chromeless log: a semantic kind dot at the far left, the text (`--text-sm`, `--fg-2`, ellipsized on overflow), and relative age in dim mono (`--text-xs`, `--fg-3`) at the right.
The age never breaks: its column is 32px, and grows to a language's longer age (`59 Min.`, `maintenant`), which the text gives way to.
The dot carries the only color: `--fg-3` by default, `--fg-2` for information, `--ok` / `--warn` / `--danger` for real state and `--person` for the person's own activity.
A line about a task leads with its key in dim mono.
Stack oldest to newest, newest at the bottom; no container or background.

**MicroLabel** - the uppercase tracked label that names a region (`--text-xs`, weight 500, `--tracking-label`, `--fg-3`), with an optional count beside it in dim mono.
It is how a panel labels a group without giving it a heading.

**Empty** - one quiet line where a list would be (`--text-sm`, `--fg-3`), in sentence case: "No open pull requests".
Never a box, never an illustration, never an exclamation.
It is for a SECTION that is empty inside a panel that is not.

**Disclosure** - a region that shows only its count until it is pressed: a `MicroLabel` header with the mono count and a caret that turns a quarter on open, over `--dur-fast`.
Its body reveals with opacity and a 4 px settle down from the header over `--dur-fast`; an initially open one is static, and closing is a cut.
The collapsed state is the calm default.
Everything richer hides behind a click.

```jsx
<MicroLabel count={3}>Working</MicroLabel>
<Row title="Fix the double jump" tone="warn" trailing="MOTH-9" />
<Row title="Add the wing sound" tone="ok" trailing="MOTH-10" depth={1} />
<Empty>Nothing working</Empty>
<Disclosure label="Done" count={7}>{...}</Disclosure>
<FeedLine kind="report" tone="ok" time="4m" taskKey="MOTH-9">The first level plays from start to end</FeedLine>
```

One accent per panel; `--ok` / `--warn` / `--danger` / `--idle` only for real state; keys, counts and ages in mono; sentence case; no emoji.
The subject panel of the lessons guide alone uses the lesson's warm voice and exclamation points (`docs/lessons.md`, "The subject panel").

## Where a panel stands

On the studio every panel is a tab of the side place, the one spot on the right (`src/renderer/src/app/side/`; `docs/renderer.md`, "The side place").
It is 380px wide, 310px in a window of 1100px or less, on `--bg-1` with a 2px `--line-1` edge, under the top bar.
Its tabs are Chat, Activity, Tasks, the panel opened from More, and More, which lists every other panel and "Create your own panel".
A tab is 40px high, `--text-sm` in `--fg-2`, `--bg-3` on hover; the one shown is `--fg-1` with a 3px `--accent` line under it.
It shows one panel, or two that share the height with Show two at its foot.
The tab names the first panel, so only the second draws its title; neither has a chevron, collapses or can be dragged.
A panel with nothing to show says "Nothing in {title} yet." there, in `--fg-2`.
Panels in the top bar opens and closes the place, and so do Esc and its ✕.

With "Keep everything open on the studio" on (Settings → Look and sound, More options), the panels stand on two rails instead, `--rail-width` wide (300px, or a fifth of a wider window).
There each has a header with a chevron, can collapse and be moved, and is absent while it has nothing to show, which is data (its `presence`, or its own code's `rail.show`), not something drawn.
Settings → Look and sound → Keep a list open → More options lists every panel, with a switch for each.
The sections from The collapsed summary on, apart from The status mark, are about the rails.

A panel's title, collapse and attribution are the HOST's chrome, rendered from the manifest - a panel never draws its own title bar, border or card.
That chrome has no fill or border either, so it clips the panel to a plain rectangle, never rounded corners.
A panel added from elsewhere is attributed by its maker's name in the header; the person's own and the app's own name no maker.

**Header buttons.**
A panel may name up to three buttons for its header.
On a rail the host draws them beside the chevron: a button that names one of the panel's cards while the panel is expanded or collapsed, one that names none only while it is expanded.
Each is a 24 px `IconButton` at `--fg-3` wearing one of the app's own 14 px Lucide icons, never the panel's: `open` (maximize-2), `search`, `add` (plus), `list`, `note` (file-text), `filter`, `clock`, `chart` (bar-chart).
Its words and the key of the panel's command that does the same show on rest, as on every icon button.
A button that names one of the panel's cards puts it up at the front of the stack (`components/cards/PanelCard.prompt.md`) and leaves the panel as it was; one that names none opens the panel and is pressed into it, which then puts focus where the button points.

**Pointing at a task.**
A panel that lists the person's tasks draws each row with the app's own `TaskStatusMark` and status words, and its rows act as a Tasks row does: a click opens the task (its waiting card forward, or its record), and resting on it opens the helper's summary beside the panel - or, in one of its cards on the stack, beside the row itself, as on the task board.
A row whose task is open on the stack takes the open row's tint.

**When a panel stops.**
A panel whose code throws, or will not load, is one quiet `--fg-3` / `--text-sm` line in its body, "This panel stopped drawing.", and the host's chrome stays.
A panel that stops answering altogether is torn down to "This panel stopped responding." with a `secondary` `sm` Retry Button on the same row: no icon, no danger color, chrome unchanged.

**The status mark.**
What the host knows about one of the person's panels that its code cannot say - background work stopped or paused, reads that keep failing, an integration call waiting on the person or turned down, a newer version that asks for more - is one 6 px `StatusDot` right after the title, vertically centered on it, open or folded; nothing is drawn above the panel's body.
Its press area is 20 px, with the header's own gap between the name and the dot.
Its tone is `warn` for stopped or failing, `person` for what waits on them, and `idle` for paused or declined.
Rest or Tab focus shows the most urgent line in the app's rest label ("Background reads failing since 9:05 AM"), in the order stopped, failing, waiting on the person, paused, asking for more, declined.
A press, Enter or Space opens its details as a popover under it, the `UpdatePanel` look: `--bg-2`, a 1 px `--line-1` border, `--radius-m`, `--shadow-2`, 340 px wide, one section per thing to say, most urgent first, each its host sentence at `--text-sm` / `--fg-2` and one `secondary` `sm` Button.
A failing read's newest answer sits under its sentence in mono `--text-xs`, after a 2 px `--line-2` rule; once asked, the button is off and "The GM is looking into it." stands beside it.
Focus lands on the first button; Esc or a press outside closes it, focus back on the mark.

**The collapsed summary.**
A collapsed panel keeps running and says what it holds, from its own code; the host draws it in the header, after the title, its status mark and the maker's name and before the buttons.
Mono `--text-xs` `--fg-3`, right-aligned, one line of a few short parts joined by a `·` with 4 px each side, and the part that needs the person in `--fg-1` - "2 waiting · 1 working", with the waiting count lit only while it is not zero.
The header draws whole parts only, in the panel's order: a part that does not fit is left out whole with every part after it, and only a lone first part too long for the room ends in an ellipsis (`SaidParts.tsx`).
A part the panel marks `onRest` is never drawn, such as a zero that would push the news off a narrow rail.
While any part is left out, resting on the summary, or Tab to it, shows every part whole in the app's own label; assistive technology always reads every part.
A count or two, never a sentence; nothing at all rather than "0 items".
A panel whose news is a stream (Activity) may instead say its newest line, which takes the title's place: a `FeedLine` row, and the short parts after it at the right.
The header stays one row tall; the line is a chromeless button that opens the panel, and resting the pointer reads it whole.
The title, the line's words, its age and the short parts each centre their letters on the dot and the chevron (readme, Type: one line beside a dot or an icon).
A new line rises in over `--dur-med` by `--move-stack` as the one it replaces lifts out over `--dur-fast`; with no line, the title is back.

**The create-your-own-panel slot.**
The one place the app draws an EMPTY outline on a rail: the invitation to make a panel, at the top of the left rail, once three of the person's helpers have finished their tasks and while the person has no panel of their own.
In the side place, More has the same words as its last item instead.
It is the app's chrome, not a panel - no title row, chevron or attribution - so it never reads as a panel with nothing in it.
A panel wide and 88 px tall, a 1 px dashed `--line-2` outline at `--radius-l`, no fill; centered, a 14 px plus in `--fg-3`, then "Create your own panel" (`--text-sm`, `--fg-2`) over "Tell your GM what this should show" (`--text-xs`, `--fg-3`).
Hover lifts it to `--bg-2` and makes the outline solid; the keyboard draws the focus ring.
A 24 px `IconButton` Hide, an `--fg-3` x, sits in its top right corner and says "Hide" on rest.
It fades in with opacity over `--dur-med`, a cut under reduced motion, and leaves as a cut.
A click starts the ask in the message box; it never opens a card or a tip.
It reserves card room as an expanded panel does, so a card never covers it.

**Moving a panel.**
On a rail, every panel's header is its handle, and there is no arrange mode to turn on.
Pressing anywhere on a header and moving 5 px picks the panel up; a press that moves less stays a click.
While it is held, the cursor reads grabbing, the panel stays in place at 40 % opacity, and a ghost of its header follows the pointer: the header's height and width, `--bg-2`, a 1 px `--accent` border, `--radius-m`, `--shadow-2`, its title at `--text-sm` / `--fg-1`.
Each place it could land is the gap between two headers, the end of a group, or an empty group, on either rail; only the nearest is drawn, a 2 px `--accent` line at the rail's full width, so one accent shows at a time.
A rail with no panels shows its top and bottom as two header-high outlines, 1 px dashed `--line-2` at `--radius-l`, only while a panel is held; the one it would land in turns solid `--accent`.
Letting go on a landing place moves the panel there and saves it (`docs/ui-plugins.md`, "Where a panel sits"); letting go elsewhere, or Escape, puts it back.
The drop is a cut; nothing animates.
From the keyboard, on a panel's chevron, ⌥↑ and ⌥↓ move it one place along its rail, crossing between the top and bottom groups, and ⌥← and ⌥→ move it to the other rail's same group at the end nearest the middle.
Focus stays on its chevron, which names the keys to assistive technology.
A move never changes the panel's collapse choice.

**Removing a panel.**
A panel the person's helpers built, or one they added from elsewhere, can be removed; the app's own panels and a guide's panels can only be hidden.
On a rail, holding a removable panel shows a remove zone above the message box, `--space-3` over its top edge: as wide as the message box and 40 px high, a 1 px dashed `--line-2` outline at `--radius-l` with no fill, and centered in it a 14 px Lucide trash-2 and "Drop here to remove", both `--text-sm` / `--fg-3`.
With the pointer inside, its outline turns solid `--danger` on `--danger-dim`, its icon and words turn `--danger` and read "Remove {title}", and the ghost and the rail line go, so one lit color shows at a time.
Letting go on the zone puts the panel back in its place and asks.
A panel takes its saved data along, which nobody can bring back, so the typed box asks (`../core/AgreeDialog`): "Remove {title}?" and "Its saved data goes too."; for a panel added from elsewhere, "Remove {title} by {maker}?" and "Its saved data goes, and adding it again asks you again."
Go back or Escape closes it with focus back on the panel's chevron.
Where the saved data stays with another panel, the zone's place shows the question as a quiet bar of the same width: `--bg-2`, a 1 px `--line-1` border, `--radius-l`, `--shadow-2`, its sentence at `--text-sm` / `--fg-1` and, at its end, a `secondary` `sm` Cancel and a `danger` `sm` Remove.
Its sentence is "Remove {title}?
Its saved data stays with the other panel."
Cancel has focus, so Enter never removes; Cancel, Escape or a press outside the bar closes it with focus back on the panel's chevron.
Remove reads "Removing..." while it runs; then focus goes to the next panel's chevron on that rail, else the message box.
A panel a helper is building right now is not removed: the bar says "{title} is being built by {task}.
Remove it once that task's turn ends.", the task's key a link to it, with one `secondary` `sm` OK.
From the keyboard, ⌫ or Delete on the chevron asks the same question.
In Settings the row asks for itself (`components/core/PanelsSettings.prompt.md`, "Removing a row").

**When a rail runs out of room.**
Expanded bodies keep four list rows (`--rail-body-min-height`, 124 px); a body whose complete content is shorter needs only its content height.
When their shares would fall below that, panels farthest from their anchored end fold to headers first: the lowest top panel or highest bottom panel, with top winning equal distances.
One the person expanded folds last.
Folds go when room returns, and a folded chevron reads “Expand [title] · folded for room”.
If headers alone cannot fit, the same order gathers panels into one header-height More row at the rail's foot: “[count] more”, the hidden titles in dim mono and a trailing chevron, with no card background.
Its `RowMenu` lists titles and their last summaries; choosing one brings it back to the rail and focuses its header.
Tab reaches the More control and F6 treats it as part of the rail, with the usual focus ring.
A rail with no room for its headers above the message box draws every panel as its header, stacked at its foot (`docs/renderer.md`, "The header-only fallback").
