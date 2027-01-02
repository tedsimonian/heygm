A task's own browser on the stage, where the person watches its helper use a page, and uses the page themself when it needs a person (the app's `docs/task-browser.md`).
The app names the helper by its kind, `the art guy` in the examples here, else `the helper`.

**Where it sits.**
It is a shell-held entry on the card stack, like a task record and a past card (`CardStack.prompt.md`): one per task, opened at the front and shown at once, paging with the stack, never persisted, never emitted as a card and never a feed line.
It takes the stage's full width, up to 1040 px, on the card's ordinary surface (`--acrylic-bg`, `--acrylic-border`, `--acrylic-shadow`, `--radius-l`).
It is not a window or a conversation of its own: while it is shown, the person's words to the GM carry its task.
Hide or Esc puts it away; the browser keeps running, and the helper is never told.

**The doors.**
The task's Browser tab opens it, and on the job's page `See the web page` beside who uses the page (`TaskRecord.prompt.md`, "The quest list").
A helper's card may carry the same door as its live attachment (`ResponseCard.prompt.md`, "A live attachment"), labeled by the helper - `Try it`, `View search`, `View booking` - and its click opens this view without answering the card.
Opening an open view focuses it, as a record does.
Hide or Esc on a view a card opened shows that card again while it is still on the stack.

**The card's top** is the task record's own (`TaskRecord.prompt.md`), as the helper tab's is (`TaskHelper.prompt.md`): the status pill and its reason, with the size control (`ResponseCard.prompt.md`, "Maximize") and Hide, the card's shared top-right minus, in its corner; the title under them; then the tab strip ("The tab strip" below).
Hide sits in that corner on every tab of the task's card, in every state of the view, and never beside the browser's own controls, so it reads as putting the card away and never as closing the page.

**One row of browser chrome** under the card's top, 44 px tall, `--space-2` at its sides, a `--line-1` hairline under it:

- Back, Forward and Reload, icon buttons (Lucide `chevron-left`, `chevron-right`, `rotate-cw`).
  Navigation belongs to whoever has the page, and watching is not using it, so while the person watches all three are marked off (`../core/IconButton.prompt.md`): dimmed, still Tab stops, their labels saying why (`Back · the art guy is using this page`).
  While the person has the page they are enabled and move it.
- The address field takes the rest of the row, like a browser's address bar: a `--bg-1` field with a `--line-1` border and `--radius-m` corners.
  In order it holds:
  - the control button at its start, a small Button carrying the status dot before its words: `Use it myself` (secondary) while the helper uses the page or no one does, `Use it myself` (primary) while the browser is paused for the person's help, `Give it back` (primary) while the person has the page, `Close the page` (primary) on a page the person's own click opened.
    While the helper's running command finishes, that place shows the `busy` dot and `the art guy finishes one last step…` with no button.
    Its accessible name and label on rest say who has the page (`You are using this page. Give it back`); it is its own Tab stop, and pressing it never focuses the address;
  - on a website over plain http off the page's own computer, `Not secure` in `--text-xs` `--warn` before the host, also leading the field's description;
  - the address: the host in mono `--fg-1` (`localhost:5173`), then the rest of the address in mono `--fg-3`;
  - what the helper just did in `--fg-3` after `·`, while it uses the page; while the browser is paused for the person, the helper's reason takes that place.
    It is one line and never wraps: the action gives way first with an ellipsis, then the rest of the address; the host never does.
    While the person watches, the field is read-only, its label on rest saying why (`Address · the art guy is using this page`), and a click selects the whole address for copying.
    While the person has the page, a click or ⌥⌘L focuses it with the whole address selected in mono `--fg-1`; Enter opens what it holds, Escape puts the page's address back and gives the keys back to the page.
    No suggestions or history.
- Point at, an IconButton after the address field, the card's own control and key (`PointAtButton`, the same arrow glyph, ⇧⌘A), offered where a note has somewhere to leave from: a card docked beside the page or the helper's column.
  While it is on, its two tools sit before it as in the picture viewer (`PictureViewer.prompt.md`): the box and the freehand line, the chosen one pressed.
- More, a small ghost Button, last in the row.

**What the helper just did** is one short line at a time, replaced by the next, never a list: `read the page`, `typed into "Email"`, `typed into "Email" and pressed Enter`, `clicked "Create account"`, `chose "Economy" in "Class"`, `pressed Tab`, `scrolled down`, `photographed the page`.
A name is the control's own accessible name, cut at 40 characters; what was typed is never shown.

**A line under the row.**
One 32 px line under the row says what is wrong with the page, `--space-3` at its sides and a `--line-1` hairline under it, one sentence in `--text-sm` `--fg-2` that gives way with an ellipsis, whole on hover.
One shows at a time, the first of these that holds:

- An address the person typed that did not open: `Type a web address, such as example.com or localhost:5173.` for words, or `HeyGM did not open 192.168.1.1, an address on a private network. …`, naming the host alone.
- Nothing answers at an address on the browser's own computer: `Nothing answers at localhost:5173, so its helper was asked to start it again. The page shows here once it answers.`, `…, and its helper is working now. …` while it works, or `…, so HeyGM is starting it again. …` while HeyGM runs the start the helper saved.
- The page is blocked: `HeyGM blocked example.com: task browsers open websites over https only.`, `HeyGM blocked 10.0.0.5, an address on a private network. …`, `HeyGM blocked localhost:1455, a program on the browser's computer. Give the page back, and the helper can let the page reach it.`, or `Your organization blocked example.com in task browsers.` It names the host and port alone, never the rest of the address, and goes once the page moves on.
- Google refuses a sign-in in the built-in browser: why, and that Google Chrome on that computer helps.
- A card's browser is no longer the task's ("From a card" below).

Where the person has the page and it can open over plain http, the line ends with a ghost small `Open over http` Button, after `HeyGM blocked example.com, a website over plain http, which anyone on the network between can read or change.` or `example.com did not answer over https. Over plain http, anyone on the network between can read or change the page.`; the words give way with an ellipsis before the button does.

**From a card.**
A card's door names the browser the card was emitted with.
When that browser has stopped and a newer one took its place, or HeyGM has quit since, the line reads `This card's browser has stopped, so this is the task's newer one, which kept nothing from it.` or `This card's browser stopped when HeyGM quit; only what you signed in to for a sign-in request stays.` Under it the view is in whatever state the task's browser is now, so nothing pretends the card's page is still there.
When the task's browser has stopped and may be opened again, the same press also opens it again, so the view shows the stopped panel only until the fresh page arrives.

**A page from the project.**
A card's door may name a page from its task's project instead, such as a finished game's `Play` (the app's `docs/task-browser.md`, "A page from the project").
Its click opens this view at the front with that page loaded and already the person's, on a closed task too.
A browser the click started is the person's own: its control button is `Close the page` in place of `Give it back`, with no question under the row, and its foot line reads `temporary · the helper never sees this page`.
`Close the page` stops it, and the view shows the stopped panel; no helper is told.

**Taking control.**
`Use it myself` is the only way the page becomes the person's: never a click on the page, a sign-in, Hide, a card closing or a timer.
The helper's new browser commands refuse from that click on, and the one it is running finishes first.
Then the row tints violet, the person's own color (`--person-dim` behind the whole row, a `person` dot in `Give it back`).
While the person has it, the page takes the person's pointer, wheel and keys: a click on it puts the keyboard there, its cursor is the pointer's own, and Escape, Tab and every other key go to the page rather than the app, while the app's own window commands stay the app's.
The system's editing keys reach the page as its editing commands - select all, undo, redo, cut, copy and paste - so the person pastes on the page itself.
Nothing the person types is shown, logged or kept, and the helper sees none of it.
The foot line's caption reads `temporary · giving it back shares this page`, or, in the kept profile, `what you sign in to here stays on this computer`.
Command search includes `Take or return browser control`, which presses the same button.

**Returning control.**
`Give it back` hands back with one press, without another confirmation; Hide and Escape never do.
While the person has a helper's browser, a `--person-dim` block under the chrome, at least 44 px tall, says in `--text-sm` `--fg-1`, wrapping at narrow widths, `The art guy cannot see this page now. Once you give it back, the art guy can read and use this page, and pages you signed in to.` Below it stand up to two lines in `--text-xs` `--fg-2`, 28 px more each:

- In the kept profile, the site's rule for later tasks: the legend `Your aurora.example sign-in stays on this computer. Later tasks:`, then two radios, `Use it without asking` (first, and checked for a site not yet listed) and `Ask me each time`, `--space-3` apart, each radio in `--accent` and `--space-1` from its words, the chosen one's words in `--fg-1`.
  A site already listed starts at its rule there, and a small ghost `Manage` button follows, which opens Signed-in sites in Settings.
- `Hide this page from the art guy · for a page that shows a new key or code`, a checkbox in `--accent`, unticked at each take and cleared when the page moves on.

A failed or unsupported save says why under the foot line even if the page went back.
The row then reads `fresh look at the page` once the helper's turn runs, or `did not read the page` where the page was hidden, and the caption reads `temporary · keeps what you signed in to until it stops`, or, from the kept profile with no site listed, `what you signed in to here stays on this computer`.
Returning gives the task the signed-in page, never authority to spend; the helper asks on a card before anything that matters.

**Asking for help.**
A helper that needs a person on the page - a sign-in, a code, a payment - asks on an ordinary decision card that names the site and why, with an action such as `Open browser and sign in` (`ResponseCard.prompt.md`, "A live attachment").
From that card on, the browser is paused for the person: the row tints ember (`--warn-dim`, a `warn` dot), shows the helper's reason after the address, and offers `Use it myself` as the primary button.
The card's open-browser action opens this view with the page becoming the person's at once; its Browser line has no button, so that action is the card's one way in.
Leave waiting, closing the card or Hide leave it paused.
The card does not leave at that press: it docks beside the page ("The request beside the page" below) until `Give it back` takes it down, so the person comes back to no card.
When the person takes the page another way, or hides the view, the request card stays on the stack, its line saying the page is the person's, and `Give it back` takes it down the same way.
When the browser that card names is gone, the action still opens this view, with the line from "From a card" over whatever the task's browser is now, and its helper is told, so it can ask anew.

**The request beside the page.**
While the task's request card is still up and the page is the person's, it docks as a column at the view's inline end, however the view was opened, under the card's top and beside the row, the page and the foot line, so the steps stay in sight while the person acts.
The column is the thread column's width, 40% of the stage held between 288 and 360px, with a `--line-2` hairline inside its start; it takes the page's height and scrolls inside, never making the view taller.
The column is added beside the page rather than taken from it: the page keeps the width the view would have alone, up to 1,040px, and the pair is centred as one, folding an open side place first when it needs the room, as a card and its thread do.
It holds the helper's own card on top - its head, title and body, with no "You asked" line, no choices, no browser strip and no size or leave buttons, taking the room left and scrolling - then the thread's head with its Collapse thread, and, once anyone has written there, the card's thread (`CardThread.prompt.md`) under a `--line-2` hairline, which takes the larger share while the card keeps up to 40% of the column and scrolls whole, head included, then the card's one field at the foot under a `--line-2` hairline, as in a thread column.
Where the page would keep under 720px beside the column, as on the narrowest window, the column folds to its latest line: one row under the page, above the foot line and a `--line-1` hairline, that is a collapsed thread's latest line (`CardThread.prompt.md`, "A collapsed thread"), or the request's title before anyone has written, with no field, so the page keeps its height and the view's whole width.
A click or Enter on that line, ⌘\ or ⇧⌘L opens the column, ⇧⌘L with the caret in its field; Collapse thread or ⌘\ folds it again, and the person's choice holds over the window's width while the request is up.
`Give it back` is the card's closing choice: the words still in the field ride the return to the helper, once, and the field empties.
A reply sent from the field is answered in the column while the page stays the person's; the helper may revise the card, which redraws in place. ⇧⌘L goes from the page to the field, and `Go to the browser page` in command search goes back.
A request naming an older browser never docks; the line from "From a card" says why.

**A card beside the page.**
A card whose own door opened the view (`Try it`, `View booking`, a project page's `Play`) docks in the same column, drawn the same way, so its checklist reads beside the page.
Its choices stay off the column behind a `Back to the card` link under the body, in `--accent` at `--text-sm`, which brings the card to the front of the stack with its buttons; `Back to the card` in command search does the same.
A card the same task's helper puts up while its Browser tab shows arrives in the column instead of in front of the view, and the newest replaces an earlier one; while a request stands, the request keeps the column.

**When no card is docked.**
A helper's page has one line for the helper under it, showing its newest words or report headline if there is one.
The line opens the same width column as a request, with the helper tab's transcript and message box (`TaskHelper.prompt.md`, "Beside a page"), not a card thread. ⌘\ opens and folds it; ⇧⌘L opens it and focuses the message box.
A docked card takes the column instead, and a page the person's own click opened has no column.

**A final submission.**
The person makes the final payment, or any other submission that commits them, personally, on the site's own page.
The helper fills in everything up to that step and stops, then asks on a review card (`ResponseCard.prompt.md`, "A live attachment"): an ordinary decision that names what the person commits to, with the change since the person's last choice in a `<mark>`, and `Open browser and pay` beside `Stop here`.
From that card on the browser is paused for the person's help, as for a sign-in; `Open browser and pay` opens this view with the payment page already the person's, where a bank's check may open as a second page.
The person pays there and gives the page back, and the helper reads the confirmation and leaves a note with what it kept, such as the reference, whose door reads `View booking`.
When the site never confirms, the helper asks again on a decision that says the outcome is unknown, with `Open browser and check` beside `Treat as not booked`; it never pays again.

**A site's asks.**
While the person has the page, what it asks a person for waits in one row under the chrome, above the page, until the person answers (the app's `docs/task-browser.md`, "A site's asks").
The row is 44 px tall, `--space-3` at its sides, `--warn-dim` behind it and a `--line-1` hairline under it: one sentence in `--text-sm` `--fg-1` that gives way with an ellipsis, whole on hover, then two small Buttons, `Allow once` (primary) and `Not now` (secondary), `--space-2` apart.
It asks for the camera, the microphone, notifications or the clipboard, as in `127.0.0.1:52011 asks to use your camera.`; to reach a program on the browser's computer, as in `aurora.example wants to reach a program on the browser's computer at 127.0.0.1:8769, such as a sign-in app.`; or to open another app through its link, whose row is 76 px tall and holds up to three lines.
One ask shows at a time, and the row goes when the person answers, when the page stops asking, or when the page goes back, which answers it `Not now` and takes back everything allowed once.
A passkey the site asks for in Chrome, with the person's window on the computer Chrome runs on, takes the same row with `Use passkey` (primary) and `Not now` (secondary), and the words `aurora.example asks for a passkey. Using it brings Chrome's window onto your screen.`; Use passkey brings Chrome's window to the front for the system's own prompt, and the row then reads `aurora.example asks for a passkey. Chrome shows its prompt in its own window.` with one primary Button, `Show Chrome window`.
Anywhere else a passkey request, and a move to another app the browser never opens, ends at once, and a 32 px line in the notice style tells the person why and the way on, as in `aurora.example tried to open another app, which this browser never does. Sign in another way, such as a code.` That line shows while the site is on the page, gives way to the next ask, and goes when the page goes back.
While the helper uses the page, nothing shows: every ask is answered no.

**A page's dialog.**
While the person has the page, its `alert`, `confirm` or `prompt` waits over the page's picture for the person's answer (the app's `docs/task-browser.md`, "A page's dialog").
A scrim of `--bg-0` at 60% covers the page's area, which takes no press while it shows, and keeps the picture in sight under it; `Give it back` stays usable and answers the dialog Cancel.
On it, `--space-4` from the top, sits a panel `5 × --space-9` wide at most: `--bg-2`, a `--line-2` hairline, `--radius-l`, `--shadow-2`, `--space-5` inside and `--space-3` between its parts.
It reads `127.0.0.1:52011 says` in `--text-md` at weight 500, then the page's message in `--text-sm` `--fg-1` with its own line breaks, scrolling inside the panel when long; a prompt adds an Input labelled `Your answer` holding the page's own filled-in answer.
Its foot, at the end, holds `Cancel` (ghost, with its `Esc` key) and `OK` (primary), `--space-2` apart; an alert has `OK` alone.
Enter is OK and Escape is Cancel; the panel takes focus from the page (the prompt's field, else OK) and gives it back to the page when it goes.
An answer the page no longer waits for says why in one `--text-sm` `--fg-2` status line above the buttons (`The page no longer shows that dialog.`).
While a dialog waits, a press on the picture does nothing, and a key or input the page cannot take is refused in words (`Answer the page's dialog first.`).
While the helper uses the page, nothing shows: the page's dialog is answered Cancel and the helper is told.

**A move the browser refused.**
The browser never sends a form twice, so Reload on a page that answers a form that was sent - a payment's confirmation or its error - is refused rather than sent again.
The refusal says why in one line under the foot line, `--space-2` by `--space-3`, `--fg-2`, as a status.
The line goes when the page moves, when the person presses another of Back, Forward and Reload, or when the page changes hands.

**Signed-in sites.**
Each computer keeps the person's website sign-ins in one browser profile of its own, the kept profile; nothing copies a sign-in to a file or to another computer (the app's `docs/task-browser.md`, "Signed-in sites").
A helper's sign-in request opens its page there, and the person picks the site's rule as the page goes back (above).
Any other browser starts signed out, and uses a site only after the person's click on its request, or by the site's rule `Use it without asking`.
When a helper asks for help on a site the computer lists and its browser may not use it yet, its card's default is `Use my aurora.example sign-in`, beside `Sign in myself` and `Leave waiting` (`ResponseCard.prompt.md`).
That click hands the signed-in page to the helper and opens this view; the person types nothing.
`Sign in myself` is the ordinary handoff above.

Settings → Privacy and data → Keys and sign-ins lists them last, under the micro label `Signed-in sites`, after Protected secrets (`../secrets/SecretsTab.prompt.md`, "Signed-in sites").
One `--text-sm` `--fg-2` line leads: `They stay in that computer's browser profile, not in protected storage.` With other computers, each computer's list has its own `--text-xs` `--fg-2` heading, this computer first, then `On Mac mini`; a computer that could not be asked shows one `--fg-3` line saying so in place of its list.
A row shows the site, when the person signed in there (`signed in today`, `signed in yesterday`, `signed in Oct 4`) and the site's rule at the end; opening it offers `Later tasks` in `--text-xs` `--fg-2` with a select of `Ask me each time` and `Use it without asking`, and a small secondary Button `Remove`.
Below the lists a `--text-xs` `--fg-3` line says that a rule covers every project on that computer and never a payment or a final submission.
Remove takes the row away at once and signs that computer's kept profile out of the site; there is no undo.
Under each computer's list, one row, with an empty list too: `--text-xs` `--fg-3` words saying what Remove all does there, and a small `Remove all` that is held (`../core/HoldButton.prompt.md`); a click asks on itself first with `Keep everything` (secondary, takes focus) beside a danger `Remove all`.
With none, the box holds one `--text-sm` `--fg-3` line: `None yet. A site is added when you sign in to it in a task's browser and give the page back.` It never lists the person's own browser's sign-ins, the GM's subscription sign-ins, or anything typed.

**More** opens a `RowMenu` under its button (`../core/RowMenu.prompt.md`):

1. `Actual size` while the page is fitted, `Fit` while it is at its own size.
2. `Stop browser`.
3. `Copy page address`.
4. `Report a problem`: puts "This task's browser has a problem: " in the GM's message box, focused at its end, so the person says what is wrong.

It may sit over the page: the page in the view is a picture the app draws, so nothing native covers the app's own menus.

**The page** sits under the row at its own size, 1280 by 800, the size every check is made at.
Fitted, the default, it scales to the view's width, whole, never cropped and never past 1:1; at its own size it is one pixel per point and scrolls inside the view.
Maximized, the page lays itself out afresh at the size of its place under the row, so it fills the view at one pixel per point with no bars beside it, and it follows the window's size while the view stays maximized.
Restored, it is 1280 by 800 again.
The sharing notice and a refusal line take room from the page without resizing it; it fits under them.
It is a live picture of the task's page, redrawn whenever the page changes, so the person watches exactly what the helper's browser shows.
While the person watches, the pointer and the keys do nothing to it, and its cursor stays the default.
Until the first picture arrives the page's place is an empty `--bg-1` block at the page's proportions, with no spinner.

**The tab strip** (the task card's own, `TaskRecord.prompt.md`, "Tabs") sits under the title and above the row, 32 px, with a `--line-1` hairline under it.
It holds one `Browser · <page title>` tab per page the task's browser holds, after the task's other tabs, in `--text-sm` weight 400, `--space-1` by `--space-2` padding, one line that gives way with an ellipsis at 45% of the strip.
A page with no title reads `Browser`, and a stopped browser's one tab reads `Browser`.
The site is never in a tab: nearly every page is a localhost port, so it stays in the row.
The shown tab is `--fg-1` with a 2 px `--accent` line under it; the others are `--fg-3` on nothing.
When a page opens a second one, the second becomes current, and when it closes itself the first does again.
Picking another page is navigation, so it is the person's only while the person has the page, like Back and Forward; while the person watches, the other pages' tabs are disabled and the current page's tab is selected.

**The foot line**, 36 px, `--text-sm`, `--space-3` at its sides, a `--line-1` hairline above it: the task key in mono `--text-xs` `--fg-3`, the task's title in `--fg-2` with an ellipsis, then on the right `Task record` as a link, which opens the task's record at the front, and the sign-in caption in `--fg-3`.
The caption says what this browser holds of the person's: `temporary · none of your sign-ins`, or, while it uses a signed-in site, `signed in on aurora.example · kept on this computer`.

**States.**

| State | The address field | Under the row |
| --- | --- | --- |
| Watching | `busy` dot · `Use it myself` (secondary) · site · what the helper just did; read-only | the page |
| No one uses it: the helper's turn has ended and its browser stays open | `idle` dot · `Use it myself` (secondary) · site; read-only | the page, still |
| Paused for the person's help: the helper's card asked | ember row · `warn` dot · `Use it myself` (primary) · site · its reason; read-only | the page, still |
| Taking control: the helper's command finishing | `busy` dot · `the art guy finishes one last step…` · site | the page |
| The person has it | violet row · `person` dot · `Give it back` (primary) · site; typable | the sharing notice and its lines, then the page, taking the person's input |
| Returned | `busy` dot · `Use it myself` (secondary) · site · `fresh look at the page`; read-only | the page |
| Stopped | no browser row: the card's top names the task, with Hide in its corner | one centred sentence of why, a second line, Open again and its caption; no foot line |
| Unavailable | as Stopped | why it cannot open now, Open again still offered |
| Waits for an update on another computer, too old to send its pictures | as Stopped | what to update and where, with no Open again (`../devices/RemoteControl.prompt.md`) |

The stopped sentence says what stopped it, in `--fg-1` at `--text-base` weight 500: `You closed this page.`, `The art guy closed this page.`, `This page closed because no one used it for 30 minutes.`, `This page stopped working.`, `This browser stopped when HeyGM quit.`, or `This page closed when the job ended.` The second line is `--text-sm` `--fg-2`: `Sign-ins you were asked for stay. Nothing else was kept.`, or on a closed task `Its pictures are kept with the job.` Then comes `Open again` (small secondary Button), which starts a fresh browser at the last page, and under it `A fresh browser, with only the sign-ins this task may use` in `--text-xs` `--fg-3`; a closed task has no Open again.
Unavailable says why in the same place, such as `This computer could not open a browser for this task right now.`, and keeps Open again for a later try.

**Never.**
The view never takes the page by a click on it, never sends what the person types to the page while the person watches, and never resumes the helper but by `Give it back`; Hide, Esc and paging away change nothing about the browser or who has it.
Watching keeps the browser from stopping for being unused: its half hour starts again when the view is put away.

**Point at** holds the newest picture of the page still and marks it, while the person watches and while the person has the page (`docs/task-browser.md`, "Pointing at a page").
The held picture stays where the live one was, at the same size; a surface over it takes the pointer and the keys, so nothing reaches the page, and the foot line's title gives way to the hint `The page is held still · press a spot, drag a box or draw · arrows step through the page, Enter writes the note`.
Marks are drawn as on a picture (`PictureViewer.prompt.md`, "Pointing at a place"): the same two-colour box, spot and line, the same numbered badge, the mark being written lit, and the queued marks of the held picture shown on it.
The arrows step through what the page's outline names, in its order, lighting each thing's box; Shift with an arrow makes that a box of its own, which the arrows then move and Shift sizes; `Enter` opens the note popover; `Esc` ends Point at and returns focus to its control.
The note popover is the card's own (`docs/card-threads.md`, "Pointing at a card"), anchored at the mark, with the page's title as its excerpt.
Under the excerpt it shows the exact picture that will be sent, a small copy at most 220 by 160px with the mark's number, captioned `The picture that will be sent` in `--text-xs` `--fg-3`; while the person has the page a second line reads `Sending shows this picture of the page to the helper.` Queue or Cancel ends Point at and the live pictures resume; the folded column opens when a mark is made, so the note is written and waits where it will leave from.
Beside a docked card the note joins that card's queued notes and leaves with its reply; with no card it waits above the helper column's message box, drawn as a queued note is (`Not sent`, its small marked copy, Edit and Remove), in a list at most 13rem tall that scrolls inside, and the box's caption reads `Send 2 notes · ↩`.
In a column too short for both, the list gives up its room first, down to one note's first lines, so the message box stays whole.
Nothing leaves before that send.

In the app this is `src/renderer/src/cards/TaskBrowserView.tsx`, with its address in `TaskBrowserAddress.tsx`, its dialog in `TaskBrowserDialog.tsx` and its words in `src/shared/taskBrowser.ts`.
