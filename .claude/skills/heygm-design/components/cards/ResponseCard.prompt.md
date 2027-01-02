How the GM and its helpers ask and report: a card, never a chat bubble.

```jsx
<ResponseCard kind="decision" title="Two ways to fix the flaky test" meta="just now"
  actions={<><Button variant="secondary">Mock the clock</Button><Button>Await the queue</Button></>}>
  <iframe title="Two ways to fix the flaky test body" sandbox="allow-scripts" srcDoc={bodyDocument} />
</ResponseCard>
```

The component is `src/renderer/src/design/cards/ResponseCard.tsx`, and `src/renderer/src/app/stage/StackedCard.tsx` draws a live card with it.
What an author writes in a body is owned by `docs/card-authoring.md`; this page says how it looks.

## One card, one thing

A card shows one thing at a time, in words a five-year-old follows (`docs/advanced-information.md`).
Its first words, first picture and question stay in sight, and everything else waits in Advanced information, behind a tab or behind Read more.
The model, the reasoning, the checks, the cost, the branch and the files a job touched never stand on a live card.
On Home a question or a problem comes forward as a card, and news waits in Finished under the board (`docs/renderer.md`, "The three facts").

There is one card shape, and its kind follows from what the card carries, never from what its author declares:

- `decision` has actions and asks the person to choose.
- `note` has none and states a fact.
- `attention` is the app's own card when no agent can act: a sign-in is needed, the GM is out of allowance or hit an error, or a helper stays stuck.
- `record` is a task's record (`TaskRecord.prompt.md`); it never carries card actions, and its footer is the host's.
- `ended` is a card its author ended after the person had seen it.
  It keeps its place, its body and its field, its choices give way to one primary Close on ⌘1, its corner minus reads Close too, and its thread ends with the line that says who ended it and why (`CardThread.prompt.md`, "An ended card's line").

A working preview is a decision whose body is interactive, not a kind of its own.

## Surface

The surface is opaque `--bg-2` with no backdrop blur, a 2 px outline, `--radius-l` and a hard shadow, all through the `--acrylic-*` tokens (`src/renderer/src/design/tokens/effects.css`).
It is the same in both themes.
A task record puts its own header and footer on this surface, with no thread and no reply row.
A card with its thread or Advanced information open is one column of a single container, never a surface of its own.
The air around the lower rows is `--card-foot-air`: `--space-3`, and `--space-2` in a window 700 px high or less, so a low window keeps its room for the words.

## The head

The head's padding is 12 px above and at its end and 20 px at its start, with 10 px between its parts.

- A decision opens with "Your GM asks" in `--fg-3` at `--text-sm`, in place of a chip.
- A note wears no chip, since its place says it is news.
- An attention card wears "Needs you" (danger), a record "Task" and an ended card "Ended" (both neutral).
- A review finding's card adds a "Review finding" badge in `warn`.

The work a card is about leads the head by its name, once: the task's title as a quiet button in `--font-ui` `--text-sm` `--fg-3`, `--fg-1` and underlined under the pointer or the focus, cut with an ellipsis.
A task's code never stands there; it is in the job's own record.
The task's priority mark stands before the name while the task is open (`../core/TaskPriorityMark.prompt.md`).
Resting on the name opens the task's summary, and a click or Enter opens its record in front of the card, which Hide returns to.
A card the GM writes is its own: before "GM" its head names the projects of the tasks it is about, `MOTH · LAMP`, the first two and then `+1`, each a quiet part that opens the project's summary on rest and the record of that task on a click.
On a question of the GM's, "Your GM asks" already names it, so "GM" is not said twice.
A card about no task draws no name.
The place its task runs, for a task on another computer, reads right after the name in mono `--text-xs` `--fg-3`, "· on Mac mini" (`../devices/RunsOn.prompt.md`); the name gives way first and the place keeps its words.
When the chips leave too little room, the whole line moves under them, so the corner keeps the top right and nothing is drawn over anything else.

### The Quick answer mark

A helper's card from a task sorted as a quick answer wears "Quick answer" right after the kind: `<Badge tone="outline">` in the UI face, never cut short, never a control and no Tab stop.
The app sets it from the task's recorded kind, never from the card's words (`docs/card-authoring.md`, "The Quick answer mark").

### Someone else's pull request

A card about a pull request someone else opened wears one more quiet outline chip, "@handle's pull request" ("@handle's merge request" on GitLab), after the Quick answer mark's place.
It is never cut short, and it is a Tab stop, since its rest words say who opened it and on which host.

### Who tells it

An attention card is told by a speaker beside it: the job's own helper as a small cartridge, or the GM's console when the card is about no job (`src/renderer/src/cards/HelperTeller.tsx`).
The speaker stands in a 104 px column with its name at weight 600 under it, and the title and body sit in a speech bubble: `--bg-1`, a 2 px `--line-2` border, `--radius-l` and a small tail toward who speaks.
A choice and finished work show their picture instead.

### The corner

The corner holds Point at, the ⋯ menu, the size control and the minus, in that order.
At rest it shows only the minus; the others and the reply field's key fade in over `--dur-fast` while the pointer or the keyboard is in the card, and always show on a touch screen (`src/renderer/src/design/cards/responseCard.css`).

## Under the title

The title is the pixel title face (`--font-title`, `--weight-title`) at `--text-lg` in `--fg-1`, with 20 px at its sides.
Quiet lines may follow it, in this order: the revised line, the You asked line and the unsafe data line.

### The revised line

A card revised since the person last saw it says so in one line in `--font-mono` `--text-xs` `--fg-3`, `--space-1` under the title: "Revised 2:02 PM · 2 parts new · 1 removed".
Each clause shows only when it is not zero.
Beside each new part the body draws a change bar: a 2 px `--accent` rule as tall as the part, 8 px before the start of the text, all bars in one column.
Nothing inside the part changes.
When more than half the parts are new the line reads "Rewritten 2:02 PM" and nothing is marked.
A playable preview gets the line and no bars.
The line and the bars stay until the next revision, there is no switch to an earlier version, and a card never seen before is simply new (`docs/card-authoring.md`, "What changed since you looked").

### The You asked line

A card about one of the person's messages names what they asked, `--space-2` below the lines above it.
It reads "You asked · 9:10 AM" in mono `--text-xs` `--fg-3`, then the person's words, without added quotation marks, in regular `--font-ui` `--text-sm` `--fg-2` inside a soft bubble: `--fg-1` at 8%, padding 3 px by 10 px, corners 4, 11, 11 and 11 px clockwise from the top left.
The label and the bubble share one row, `--space-2` apart on one baseline; the bubble moves under the label, `--space-1` below it, only when less than 240 px is left beside it.
A message that was only pictures reads "A picture".
The time has no leading zero, and the date stands in front when it was not today.
Other sources change the label: "You replied on “card title”", "You chose on “card title”", "Run by an automation", "You said" and "From MOTH-12".
When the source is a card, the label is an underlined link button that opens that card, `--accent` under the pointer or the focus.
Only the person's own words sit in the bubble; an automation's or a task's name sits beside the label without it.
A source on another task adds "· through 3 tasks" to the label.
A long message folds to two lines with an ellipsis, and then the bubble itself is the control that opens and folds it; there is no separate Show all link.
Its words select and copy, and a drag that selects them never opens or folds the bubble.
`QuestionBubble` owns the bubble; its callers keep the label and the time.

### The unsafe data line

A helper's card from a helper that reads words anyone can write carries one sentence, `--space-2` below the line above: "This helper reads words anyone can write, so a link or request on this card may come from a stranger."
It is `--text-xs` `--fg-3`, wraps rather than cuts, and is never a control or a Tab stop.

### A risky change

A card that adds a risky change to the game opens with a warning under its title, at the top of its body (`src/renderer/src/cards/RiskBand.tsx`).
The warning scrolls with the words, so it never takes their room: in a low window the whole body still moves under one wheel, and the title stays in sight.
It is a box with a 2 px border and `--radius-m`: a yellow sign row with a warning mark, "Risky change" and a three-step meter, then "If it goes wrong" and at most two reasons at weight 600.
A high risk reads "High risk change", turns the sign red and adds a striped line under it, so it never leans on its color alone.
When the card offers a second look it says "It is a good idea to let a second helper look first."

## The body

Every body is semantic HTML in a sandboxed iframe with the app's tokens and base styles.
The host owns the head, the title, the size control, the corner, the pager and the footer.
The body has 20 px at its sides, 12 px of air above its words outside its scroller, and 12 px under its last line.
Body text is `--text-base` in `--fg-2`.
Prose keeps a 66-character measure at any width, while tables, code, picture groups and figures take the room.
The body never scrolls sideways: a code line wraps, and a table wider than the body scrolls inside its own box.
Folded sections are `<details>` with a `--line-1` border and `--radius-m`, each `<summary>` naming what is inside.
The body's document carries `data-width` (`regular`, `wide` or `full`) for the size it is shown at.

### A long body

- **Advanced information.**
  A card about a job, or one that names a model, keeps at most 30 words, its picture and its questions, and the panel holds the rest under "The long version".
  Its button is quiet, stands at the row's left edge, and shows its picture alone, with its words on rest, when they would cost the body a row.
  The panel stands in the column beside the card, on `--bg-1`, and folds the thread meanwhile.
- **Tabs.**
  A body with something to try that also asks several questions or runs long shows one part at a time under tabs: "Try it", "Questions" ("Questions (2 left)") and "The long version".
  Until the person has opened the questions, the default button reads "Go to the questions" and opens them.
- **Read more.**
  In any other body a rest of 60 words or more waits behind one accent line, Read more, with no box around it.

Whatever a yes lets through stays in the open: the exact call, the steps after a merge, a demo to play.

### Figures and pictures

Each part of an explanation gets its own figure, never one crowded drawing, and a figure carries its own names and numbers, the deciding one at display size.
All of SVG renders, and no shape is prescribed.
Give each SVG a `viewBox`, 750 units wide with `width="100%"` when it takes the full width, or its pixel width when it is smaller.
Use `--accent` for the one most current or lit element in each figure, other tokens for the rest, and `--ok`, `--warn` or `--danger` only for real state.
A picture never reaches past the body's width and shows whole, letterboxed on `--bg-1`: the window's height sets how tall it may stand, from 160 to 560 px.
Finished work opens with its first picture, centered with `--radius-m`.
Several in a `figure.gm-pictures` are a group: the first leads, the rest are 88 x 60 thumbnails cropped to their top, five shown and a mono `+N` tile for the rest, with the `figcaption` under them.
A click on a picture, a drawing or the `+N` tile opens the picture viewer over the window (`PictureViewer.prompt.md`).

**A Before and After pair.**
Two still pictures of a changed view draw as one picture split by a line, Before on the left and After on the right.
The line is 2 px `--accent` with a 28 px round grip on `--bg-2`, ringed in `--accent` with two small chevrons; it follows a hover with no press, gliding to the pointer over `--dur-fast`, and stays where the pointer leaves.
The stage takes the `ew-resize` cursor and draws both pictures at one scale from the top; where one is shorter, a `--line-1` hatch on `--bg-1` fills its side and mono `--text-xs` `--fg-3` words say where it ends.
A header row holds Before at the start, After at the end and a pill switch between them, Slider and Side by side: the chosen one `--accent` on `--accent-dim` with an `--accent` border, the other `--fg-3`.
Side by side draws the two in columns split by a `--line-1` rule, with the switch where it was.

**A demo.**
A `figure[data-gm-demo]` is a recording of the app or the game in use, and the body shows only its poster, sized like any picture, with its caption under it.
Between the two stands one Play button, `Play · 12 s` with a small triangle before it, on `--bg-2` at its content's width.
A demo that keeps its sound says so before the press: `Play · 12 s · sound`.
Nothing in the body moves: the recording plays only in the viewer, and only on that press.

### Questions

A decision may ask questions in its body, each inside the section it is about and never gathered at the end.
They are ordinary named form controls: a radio group or checkboxes that show every option in the open, a select only for a long list of like names, or a text field.
The question is worded in its `fieldset`'s `legend` or its field's `<label>`.
They arrive unpicked, and a pick never sends anything.

- A plain `fieldset` is a 2 px `--control-line` box at `--radius-m`, its `legend` in `--fg-1` weight 500, and each option a row whose wrapped words start under the first word.
- An option marked `data-gm-recommended` gets the app's "Recommended" tag: `--accent` on `--accent-dim`, `--radius-pill`, mono `--text-xs`.
- On a question the person may skip, the same tag reads "Suggested", the option a skip sends, and while the question is untouched that option's control is a hollow 2 px `--accent` ring.
- An option marked `data-gm-current` gets an "As built" tag before it: outline only, `--fg-2` words and a 1 px `--line-2` border.
- A select shows these words as a label under it, such as "Recommended: …".
- Every radio group, select and group of checkboxes ends with a "Something else" row, unless its options are the only answers.
  Picking it opens a focused field of one to three lines, indented to the row's words, with the placeholder "Say what you want instead".
  Its words are sent only with the row, and an empty field is no answer.
- A question picked by looking takes `fieldset.gm-picture-options`: each option a tile with a `--line-1` border at `--radius-m`, its drawing edge to edge above its words, `--line-2` on hover and an `--accent` border once picked, up to three across.

**One at a time.**
A card with two or more picture questions asks them one at a time.
"Question 3 of 8" and a row of blocks stand above, and the question reads in the title's face at `--text-xl`.
Under it stand a box for the person's own words, a primary button that takes the choice and goes on, "Help me choose" and "Pick the rest for me".
The card's own buttons wait on the last page, "Your answers", where a press on an answer opens its question (`docs/card-authoring.md`, "One question at a time").

**The tradeoff chart.**
A `<table data-gm-tradeoff>` under a question's options is drawn as a chart where each option appears once, as a mark the person presses to pick it.
Two headings draw one plane, the first up and the second across: 1.5 px `--fg-3` axes, a 3 by 3 field of dashed `--line-1` cells, and each option a `--bg-1` mark with a `--line-1` border and `--radius-m`.
Three or more draw a small radar on each option, in tiles at least 210 px wide: three `--line-1` rings and the option's shape in `--fg-1` over a 20% `--fg-3` fill.
The recommended option takes the accent, and a pick fills the mark's 11 px ring and turns its border `--accent`.
The table folds under the chart as "The tradeoff as a table".

**Old and new wording.**
A `<figure data-gm-wording>` sets "Current wording" and "Proposed wording" side by side in columns of at least 20rem, stacked below that.
Removed words are struck through on `--danger-dim` and added words sit on `--ok-dim`, both in `--fg-1`.

### What the host adds to a body

The host draws these panels itself, so they always look the same and an author never repeats them.
Each is a `--line-1` box at `--radius-m`, headed by the micro label (`--text-xs`, `--fg-3`, uppercase) unless this page says otherwise.

- **What the click sends** (`.gm-call`): where it goes, the exact call in mono, and one quiet line.
  A merge past the branch rules lists each rule it skips and each failed check in `--warn`.
  The button names the act, such as "Merge, skipping the rules", "Merge with failed checks", "Send it to GitHub" or "Submit feedback", with "Not now" beside it.
  A check that cannot run names what goes ahead without live proof, with "The recorded gap" folded under it.
- **Filed while working on this** (`.gm-followups`, no box): one row per open follow-up, its key in mono, its title cut with an ellipsis and one word at the end, such as "must close first" in `--warn`, "starts once this merges", "queued" or "backlog".
  The full sentence shows on rest, and the word moves under the title when less than 8em is left for it.
- **When each part and step starts** (`.gm-plan-parts`): on a plan with parts, a chart whose rows hold the part's number, or "You" in `--person`, then its title and its start in words, then a track.
  The track has a 1 px `--accent` line labeled "You approve", 10 px bars of one length, a dashed outline for a part with a condition, a diamond for an outside wait and dashed `--fg-3` lines for what each part waits for.
  Under it a key names only the marks the chart draws, and one line says that every bar is drawn the same length.
  When everything starts at the approval, the rows are a plain list with no track.
- **Steps only you can do** (`.gm-plan-steps`): its lead in `--warn`, then each step's title and target in `--fg-1`, what follows from it in `--fg-2`, its "Why only you" line and when it asks.
- **Asks to use a connection** (`dl.gm-grants`, `.gm-ask`): Project, Request and Helper’s reason in a label grid, with the exact call folded under "The whole request".
  A two-column legend says how far each yes reaches: "Only this time", "Allow for this task", "Always allow here".
  Several asks are numbered rows with a ticked Allow box and a 3 px `--ok` edge; an unticked row loses its edge and is struck through, and a row that removes something takes a `--warn` edge.

### After merging

A merge card's strip ends its body as an `gm-panel`, inside the body's scroller, after the change's own account.
The person's own steps come first under "After merging, you need to…" in `--warn`, the only tinted words in the strip.
Each names its action, its target and what follows, with its "Why only you" line, and none is ever cut.
Under "After merging, helpers start" in `--fg-1` stand the steps the helpers take, each with its goal, who does it and what it waits for, "Starts once MOTH-12 merges too".
A card that merges nothing draws the person's steps at the start of its body under "Steps only you can do".
The strip draws nothing when there are no steps.
After the merge each of the person's steps gets a card of its own, with a named confirmation and "Not now" (`docs/required-actions.md`).

### A body's own script

A script may add a canvas, a toggle or a figure that moves on a press (`../viz/Viz.prompt.md`, "Motion").
When it stops answering, the body becomes one line, "This card stopped responding.", with a small secondary Retry on the same row; code that cannot be read gives "This card's code could not be loaded."
Neither takes an icon or a danger color, and the chrome does not change.

## Between the body and the buttons

These rows are host chrome, never the author's: they stay in view however long the body is, and none of them answers the card.
Each stands above the action row under a `--line-1` hairline, with `--space-4` at its sides.

### A refused press

When the app refuses a button's press, its reason reads in `--danger` at `--text-sm` with `role="alert"` at the top of this strip, so it stays beside the buttons.
The card keeps its buttons.

### A live attachment

A card may carry one door to its task's own browser (`TaskBrowser.prompt.md`, "From a card").
It is one row at `--text-xs`: the micro label `BROWSER`, the site in mono `--fg-1`, then in `--fg-3` who is driving or what stopped it, and at the end the author's label as a small secondary Button, such as "Try it".
The line gives way with an ellipsis; the button never does.
When that browser is gone the line reads "this card's browser has stopped", and the button still opens the view.
A page from the project reads its file's path in mono, then "opens in this task's browser".
When the page cannot open, the line says why until the next click.
A click brings the browser view to the front, and the card stays behind it, unanswered.
A past card does not draw the strip.

A card that asks the person to take over the browser (`TaskBrowser.prompt.md`, "Asking for help") is an ordinary decision whose own button opens the view, so its strip has no button.
While it waits the strip is `--warn-dim` with `--radius-m`, `--space-2` inside it, and reads "paused for your help"; while the person drives it is `--person-dim` and reads "you have control".
When a saved sign-in fits the site, it is the default, last in the row, with "Sign in myself" beside it.
A final payment names the step and the amount in its title, `Ready to pay €312.00 on aurora.example`, then lists in a two-column table what the person commits to.

### A sound strip

A sound clip in a body is its caption with a Listen button above it, `Listen · 2:10`.
A press plays it in a strip here, above any file rows: the micro label `SOUND`, a 28 px button for Play, Pause or Replay, the caption in `--fg-2`, a seek slider in `--accent`, and the time in mono `--fg-3` (`0:42 / 2:10`).
One sound plays in the whole window, and the strip goes, and stops, when its card leaves the front.
A clip that cannot play reads "This sound could not be played." in place of the time, with the controls off.

### Files for the person

Each file is one row at `--text-xs`: the micro label `FILE`, its name in mono `--fg-1`, its size in `--fg-3` after `·`, on a merge card where it came from in `--fg-2`, and at the end a small secondary Save.
The name gives way with an ellipsis; the button never does.
A PDF, recording, picture or sound adds a small ghost View before Save (`FileViewer.prompt.md`).
Save reads Saving while it works, then becomes Open, and the line says "saved in Downloads as" and the name the file took.
A failure reads its reason in `--fg-2` on the same line until the next click.
Five files or more show the first three and one counting row, "13 more files", with "Show all" and "Save all".
Where the rows would make the body scroll, two or more fold to one row that names them.
Opened, the list scrolls after six rows and the button reads "Show fewer".
"Save all" puts them in one new Downloads folder, and the counting row then offers "Open folder".
A past card draws the same rows from its latest version.

### The card's one field

Every card whose author can read a reply carries the app's own field.
It is the reply pill (`CardThread.prompt.md`) reading "anything to add?", with the clip beside it and no send arrow.
It shares one row with the buttons while it is empty and 220 px is left for it; it takes a row of its own above them while the person writes or when one row cannot hold them all.
Enter or Chat sends its words as a reply, and any other button carries them with the person's choice.
While a file, a picture or a pointed note waits, one `--text-xs` `--fg-3` line names what goes with the press, "1 picture and 2 notes go with your choice".
In a card too short for both, a long reply shrinks to one line and scrolls before the body gives way.
The app's own cards, the welcome, a record and a panel's card draw no field, and a card with a secret's masked fields has none until its thread opens.
While a helper works on its card before anyone wrote under it, a working row stands here (`CardThread.prompt.md`, "Working before a thread").

## The footer

A footer reads left to right: Advanced information, the count of answers, the quiet way out, the other choices, then the one default at the right edge, and Chat after it.
The footer draws the default last whatever order a card lists its actions in.

- The default is the only primary button, unless it is itself destructive, when `danger` wins.
- The other choices are secondary, and a destructive one is `danger`.
- A decision with two choices or more offers "Other choices", which asks for new ones; one with a single choice, or with a choice that runs a step, offers "Decline".
  Both are ghost buttons before the choices, and a card whose author gave its own way out has neither.
- Chat reads Chat on a card with buttons, and Send on a card with none once something is typed.
- A merge card, and a card of finished work, adds a secondary "Play" before the choices when there is a build to try.
- Every action closes the card: a change is asked for in a reply, so there is no Revise, Later or Keep button.
- A note carries one primary button at the right.
  It reads "Done" when the click closes its task, and "Got it" otherwise.

**One press.**
A pressed Button turns pending before the next paint and the whole row is off until the host answers (`../core/Button.prompt.md`).
The card then closes; closing is a receipt for the choice, not proof that the work succeeded.

**Asking once more.**
A press that ends or costs something asks first in the footer itself: the question in `--text-sm` `--fg-2` at the left, Cancel focused, then the yes.
It does so for Discard, a risky change ("Add it anyway"), No limit ("Take the limit off"), Other choices, and Review first on work its author's own record already covers ("Review again").
Escape cancels, and neither button has a number key.

**Keys.**
Each choice shows its key inside the button, quiet mono at `--text-sm` near the right edge on the label's baseline.
The default is always ⌘1, and ⌘2 to ⌘4 take the others from the right edge leftward.
A footer that offers Discard with no default leaves ⌘1 free.
A fifth choice, a past card and a button inside the body show no key.

**The count.**
A body that asks questions shows its count at the left in mono `--text-xs` `--fg-3`: "1 to answer" while a required question waits, else "2 of 3 picked", then "· 2 suggested" and "· 1 changed".
Once every question has its answer the count is only heard by a screen reader.
The count is a quiet button that goes to the next open question, with a 24 px ghost arrow on each side from two questions on (`docs/keyboard.md`, "Moving between a card's questions").
Until every required question has an answer the default is muted (`--bg-2`, `--fg-3`, `--line-1`) but focusable, and a click goes to the first open question.

**Wrapping.**
The choices are one group in a right-aligned row that moves down together, so the default never sits alone on a line.
A group wider than the row wraps onto more right-aligned rows, and a label breaks only where a row cannot hold its button alone.
In a window 700 px high or less and at least 900 px wide, up to three choices and Chat keep one row and wrap their words instead.
When the count, the way out and the choices need two rows, the count and the way out move beside the field while it keeps 280 px.

**A model menu.**
Critique on a plan and Review first on a merge card are split buttons (`../core/Button.prompt.md`, "A split button"): the words are the choice, and the chevron opens the models.
A pick reads in the button, "Critique with" and the model's name in `--accent`.

### A merge card

Its button says what the click does.

| Words | When |
| --- | --- |
| Add it to the game | a game kept on this computer |
| Merge the pull request | the checks pass |
| Merge in the next batch | the project merges in batches |
| Merge when checks pass | the checks are still running or cannot be read |
| Merge after fixing errors | the checks failed |

"Review first" stands beside it when the work can still be reviewed.
That the merge closes the task shows on the button's rest; only "The task continues after this merge" stands in the open, before the buttons, in `--text-sm` `--fg-2`.

The status line shows on the card only while a check fails, warns or is still running; otherwise it waits in Advanced information.
It starts the buttons' row when it fits there on one line, and otherwise takes the card's full width.
Each state is a `StatusDot`-language mark, its label and one word, at `--text-sm`, sorted failing, warning, running, passed.
A failing or warning state is `--fg-1` at weight 500, the rest `--fg-2`, with its age in `--fg-3`.
Counts, durations and versions wait for rest or focus.
The reference stands at the far end in mono `--text-xs` `--fg-3`: the project, the pull request link, the lines as `+316 −13`, and the rigor when it is not the default.
What needs the person stands under the line, with one quiet disclosure row per failed check: its verdict first, then the check's name, the evidence one click deeper.
A window 560 px high or less hides the strip.

### The risk chart

A live card shows a risky change's warning ("A risky change"), and Advanced information lists every rating under "Risk".
A past merge card draws the ratings as a radar at its title's top right, flush with its content edge.

- It is 128 px tall and as wide as its labels need, 216 px, with rings 80 px across.
- Seven axes run clockwise from the top: Blast radius, Behavior, Undo, Evidence, Sensitivity, Novelty, Dependencies.
- Rings and axes are `--line-1`; the shape is filled `--accent-dim` and stroked `--accent` at 1.25.
- Each vertex is a 4 px dot in its level's color, low `--ok`, medium `--warn`, high `--danger`, with a 1.5 px `--bg-2` ring.
- No word sums it up.
- The title gives way by the chart's width plus `--space-4`; the first lines flow around it, and from the body's third heading on everything takes the whole width.
- Each dot is a Tab stop with a 20 px target.
  Resting on it or focusing it grows it to 6 px, lights its label and opens a 236 px note 10 px left of the chart: `--bg-2`, a `--line-1` hairline, `--radius-m`, `--shadow-2`.
  Leaving it, Esc or a scroll closes the note.

## Size

### Width

| Size | Width | When |
| --- | --- | --- |
| Regular | 560 px | text only, under 600 visible characters |
| Wide | 800 px | the default |
| Full | up to 1,040 px | a table of 6 columns or more, or a picture 1,600 px or wider |

A table of 4 or 5 columns, a code line over 60 characters, a picture 900 px or wider, a picture group or a preview needs at least wide (`docs/card-authoring.md`, "Card width").
An author's hint only widens.
Each card keeps its own width while paging, and width never tweens.

The person drags either edge, from 480 px to full, and the card grows from its centre.
The drag holds while the card is up, and a double click or Enter gives the decided width back.
Each edge is a 12 px `role="separator"` strip, "Resize card"; its grip, a 4 by 32 px `--accent` pill, shows only while the edge is under the pointer, held or focused.
Arrow keys move an edge by 16 px, and Home and End go to the ends.

A card stands in the middle of what the side place leaves (`docs/renderer.md`, "The side place").
When the card needs the whole window the side place folds away, unless the person is in it, and comes back once the card gives the room back.

Settings → Look and sound holds "Card size" with Usual, Wide, Full and Maximized.
Wide and Full only set the least width a card opens at.
"Keep cards maximized", under More options there, makes one maximize or restore carry to every card, and lasts through a restart.

### Height

A card is at most the stage's room for it, and only its reading space gives way to a short window.
The rows below the body take their compact forms first: files fold to one row, and the count and the way out move beside the field.
Then the body shrinks and scrolls.
Then the title scrolls up out of the body's way, so the head and the rows under the body are never cut.
Two lines of the body always keep their room; when many answers or fields leave less, the whole card scrolls.
In a window 480 px high or less, the text keeps at least 150 px and the whole card scrolls under its head.
A scrolled body fades its top 12 px, and so does the reading area once the title has scrolled up; a focused body drops the fade so its ring draws whole.

### Maximize

Every card on the stage carries one size control right before its minus: outward arrows, "Maximize card", then inward arrows, "Restore card".
Maximized, a card runs from 16 px under the top bar to 16 px above the window's foot, less a 40 px lane when the pager or the view switch shows, and 16 px from each side.
An open side place stays beside it while that leaves 1,040 px, and folds away under that.
The main message, the peeks and the edge grips go; the pager and the view switch stay in their lane.
Nothing scales.
The body reads as a centered 66-character column, a drawing keeps its own width, tables, code and pictures there grow to at most 2,400 px, and a preview stays at 1,040 px.
An open thread keeps its column and its width.
It is the same card, never a copy: its answers, open sections, reply and reading place stay as they were.
Restore, or an Escape that nothing in the card used, gives its width back; a click outside does nothing.
A change of size is a cut, with no tween and no blur.
Focus lands on the size control after it, and Tab goes round the card, its thread and its pager (`docs/keyboard.md`, "Cards and frames").
Paging, closing or a jump ends a manual maximize; the next card follows "Card size" unless "Keep cards maximized" is on.

## The corner's controls

### Point at

A card that takes a reply carries Point at first in its corner: an `IconButton` with the pointer arrow, "Point at" with its key hint (⇧⌘A) on rest.
While it is on, its face is `--accent-dim` and its arrow `--accent`.
It shows wherever the card's field does, and on a card docked beside a browser page it sits alone at the head's top right.
What it does is in `docs/card-threads.md`, "Pointing at a card".

### The card menu

A 28 px `RowMenu` kebab, "Card menu", stands after Point at.
"Find in this card" comes first, then the card's own rows with their key hints.
On a card that can be shared it adds "Share…" (⇧⌘S), which opens the Share panel (`SharePanel.prompt.md`), and "Copy link" while a link is open.
While sharing takes no links it holds one dim line, "Sharing links is closed for now".
A card that signs in, pays, opens a secret or grants a consent offers no Share (`docs/card-links.md`, "Which cards offer Share").
A panel's card and a task's browser draw no menu.

### Find in this card

⌘F, or the menu's first row, puts a find field where the head's name line was; nothing under the head moves.
It is 28 px tall on `--surface-input` with a `--line-1` hairline and `--radius-m`: the search icon, the words, a count such as "2 of 7" or "No matches" in mono `--text-xs`, then Previous match, Next match and Close find as 26 px buttons.
Every match is lit in `--accent-dim` and the current one in `--accent` with `--bg-0` words, drawn over the words and never into them.
Enter goes to the next match and ⇧Enter to the previous one, and a folded section that holds a match opens.
One Escape closes the field and gives focus back.
Cards, past cards, a task's record, its helper tab and the conversation can be searched.

## Links in a body

### Task keys in a body

A task key written as text, such as `MOTH-12`, is a link to that task with no markup from the author (`../core/TaskKey.prompt.md`).
It draws in two parts on one line, the project and the number, each a Tab stop with the row hover surface (`--bg-3`, `--radius-s`).
The same rule links the keys in a card's title, its error line and its thread.
Resting on the number opens the task's summary and on the project the project's, outside the card, level with the key and 14 px clear of the card's edge, with a `--line-2` hairline from the edge.
Where neither side has room, the summary stands 14 px under the key's line and never covers the key.

### Knowledge references in a body

In a build that shows Knowledge, an entry's id written as text, `f-ejtt2f`, is a link to that entry.
It stays in mono in `--accent`, led by a 6 px dot in its standing's color: `--ok` for checked with evidence, `--warn` for one to check again, `--fg-3` for the rest.
A click opens the Knowledge browser on that entry (`../knowledge/KnowledgeBrowser.prompt.md`), and Hide returns to the card.
An id that names nothing stays text.

### Pull request numbers in a body

A pull request's number is a link only when the author gives its page: `<a class="gm-mono" href="its page">PR #42</a>`.
It is mono in `--accent`, underlined only under the pointer, and opens in the browser.

## Past card

A closed card can be read again, exactly as the person last saw it, and does nothing.
It is a held view like a task's record: one per saved card, shown at once, never saved as a card, and gone on Hide or Esc.

- **The strip.**
  The first row is mono `--text-xs` `--fg-3`: `PAST` in `--accent`, the task's key, how the card ended and when, "You chose Approve and build · 2 Oct, 18:14".
  Other endings read "Closed without choosing", "Withdrawn by its author", "Taken down when the task ended", "Taken down by the app", "Closed as a duplicate" and "Decided automatically: …".
  "You chose" is only the person's own click; a choice the body's own script made reads "Your GM chose …" or "Its helper chose …".
- **The body** is the version the person last saw, with their answers filled in and every control disabled.
  Its scripts run, but nothing they raise is heard.
- **The buttons are history.**
  Each action shows in its place, disabled, in `--fg-3` with a `--line-1` border; the chosen one is marked `✓` with an `--accent` border and `--fg-1` words.
  Only Save and Open on its files, a block's Copy and a starter that puts words in the message box still work.
- **What went with the choice** stands under the buttons: "Sent with your choice:" and the words in `--text-sm` `--fg-3`, then the notes, pictures and files.
- **The model** that wrote a GM card is folded under "Advanced information", below the strip.
- **The thread** stands beside the card when it has messages, read only, with no reply row and no close.

While a past card is shown, what the person types reaches the GM with that card as context.
A record's Cards tab, the Tasks filter's results and the GM all open the same view.

## Put aside

Every card has one leaving control, the minus at the corner's end (⇧⌘M), and it only puts the card away.
`src/shared/cardLeave.ts` owns its label and rest words.

| What | Label | Rest words |
| --- | --- | --- |
| A decision | Put aside | Put aside · still waits on you |
| A note or an attention card | Put aside | Put aside · waits in Tasks, back when it changes |
| A task's record | Hide | Hide · the task goes on |
| Another held view or a panel's card | Hide | Hide · the view stays available |

It never decides, reads a note, refuses a consent or ends a task; ending is a named button, and no timer ends a card.
Unsent picks and words stay on a card put aside, with no warning question.
With ⌥ held the minus turns accent, reads "Put every card aside" (⌥⇧⌘M) and puts every card on the stage aside at once.
