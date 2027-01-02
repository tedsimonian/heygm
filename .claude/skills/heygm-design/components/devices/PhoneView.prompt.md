# HeyGM on iPhone and iPad

The phone and tablet apps show one computer's GM: its cards, tasks, Activity and panels (`ios/`, `docs/ios.md`; `android/`, `docs/android.md`; Android's differences are at the end).
They draw a look of their own: the shared dark and light colors, Space Grotesk for words and JetBrains Mono for data, and the GM as a slowly turning wireframe figure with eyes, not the desktop's console.
Native controls keep Dynamic Type, VoiceOver, hardware-keyboard focus and platform-sized touch targets of at least 44 points.
The screen is opaque, with the shared void background, raised cards, hairlines and one accent for what is selected.
Native colors, spacing and radii are generated from the shared tokens; cards use the card radius and fields the control radius.
The launch screen is the shared void in each appearance, so the first frame is already the app's own surface, never pure white or black.
Every sheet title is inline in Space Grotesk at the headline size, never the system's large bold title.
Sheets sit on the system's glass on iOS 26, and before it on the panel color with a hairline at their edge.
The phone's buttons stand in one row: rounded rectangles at the control radius, each its own width, drawn 37 points tall inside a 44-point touch area, at the trailing edge with the default last and filled with the accent, a danger choice in a red outline and the rest in a hairline outline; no button fills the width.
Where a choice is a way in or a thing to pick rather than a decision, it is a row in a list instead.
A plain field, such as the task search, a helper message or a computer's link, is the app's field: the panel fill, a hairline and the control radius.
A card's reply row is shaped like the message capsule: one shape with the message box's 32-point send circle inside at its right edge, muted until there is text, on the field's fill and hairline.
That shape is a pill at one line and a rounded rectangle with the same 22-point radius when it grows.
Every lit mark inside it, such as Point at while it is on, is a 32-point circle, so nothing sticks out of its rounded ends.
A note being written is a raised panel inside the card at the reply row's width, at the card radius on the raised fill with the strong hairline, its comment a plain field beside buttons of the control radius.
Queued and sent notes share one row, a 2-point bar, what the note points at on one line, then its comment, the bar in the accent only while the note waits to be sent.
The app follows the device's appearance unless this device's own Theme in Settings says Dark, Light, a built-in color theme or one of the person's own.
Its read-only Conversation sheet follows `../cards/Conversation.prompt.md`.
One soft tap of haptic feedback confirms that the computer accepted something, or came back after it was out of reach; with Swipe to decide on, one light tick plays each time a throw crosses the decide line, and nothing else taps.

## Joining and the computer

At first launch the GM greets once above the centered headline "Welcome aboard HeyGM", over one line: "Your GM lives on your computer.
Join it to read your cards and Activity here."
The three ways in are rows in one list on the panel fill inside a hairline, a hairline between them: Scan the code, Paste its link and Join by its address, each with its Lucide symbol in the accent, one caption line of guidance under its name and a chevron at the trailing edge.
Nearby is one plain line under the list, with no box: the way to find a computer, or each computer announcing HeyGM as a status dot, its name and Scan its code; a press opens the scanner, never trusts the announcement.
Join by its address is for a Mac or Linux computer away from this network, or one here that does not run the phone's link.
It opens a sheet titled Join by its address: one callout line saying to type the account and computer as when signing in to it, with Remote Login on for a Mac or the SSH server on for Linux, a field with the placeholder `you@desktop` and an optional Port (22) field.
Under them, a micro label On this network heads the computers here with Remote Login on.
While it finds any, a Your account field and one caption line come first, then the computers as rows in the same list shape: the Lucide computer, its name and its address in the data face; a tap fills the whole address and its port.
While it finds none, one caption line says it is looking, that iOS has not let it look (in the warning color, naming Local Network in Settings) or that it could not look, each ending that an address can still be typed.
Under the list, a plain caption line in the accent offers to look at every address on this network (its words begin “Not listed”), and asks first in an alert.
Continue ends the sheet's typing, fitted at the trailing edge.
While the phone signs in, the sheet shows only “Signing in to <computer>…” with a native progress indicator.
The first sign-in asks once in the same sheet: the heading “Is this <computer>?”, one line, the fingerprint in the data face on the field's surface, a caption that the phone asks once and stops if the fingerprint changes, then one row: Not this one, then Trust <computer> as the default.
When the computer has not let this phone's key in, the sheet says so in one callout line; where it takes a password, a secure field “Your password on <computer>” comes first, then a caption offering the key instead.
The phone's public key line follows in the micro face on the field's surface, with the copy mark at its trailing edge (VoiceOver hears Copy this phone's key, then Copied).
A refusal is one callout line in the warning color above the step's buttons, in plain words, and the sheet closes as the phone joins.
The key step's row is Try again, then Sign in once as the default where the computer takes a password; a stopped join shows its reason, then Try again as the default.
An alert names the computer address reached through the link, with Cancel beside Join, before the phone starts showing it.
A permission refusal says how to allow the camera or local network, and the clipboard is never read by itself.

Once joined, the top bar is one row: a Settings button at the left, the Home, Tasks, Activity and, while the computer has panels to draw, Panels strip in the middle and, while the computer has two projects or more, the Filter button at the right.
The strip is Apple's segmented control of three or four icons, a house for Home, a checklist for Tasks, a pulse line for Activity and three stacked panes for Panels, with VoiceOver reading each tab's name; on iOS 26 the system draws it on glass, and it carries no unread dot.
The Filter button is the system's filter symbol, line.3.horizontal.decrease.circle, in the text color, and filled in the accent while a project is focused.
It opens the Filter sheet: titled Filter, just tall enough for its rows and never past half height, with a Project section label over one list in the shared list shape, All projects first, then each project with "N waiting on you · N working" under its name and an accent check at the trailing edge of the focused one; a pick applies at once and closes the sheet.
While a project is focused, one row sits under the top bar on every tab, under the reach line, across the sidebar and the stage on the wide layout: the project's pill, its name and counts in mono inside an accent hairline capsule 32 points tall in a 44-point touch area, which opens the sheet; a muted 44-point × for Show all projects; then "N waiting elsewhere" in muted mono while tasks in other projects wait.
While a project is focused, Home's row holds back the cards about other projects' tasks as the desktop's stack does (`../cards/CardStack.prompt.md`, "Held back by the project focus"), and the row's tail is the one notice.
In reach the bar says nothing more, and VoiceOver hears the computer shown and "Live" on the Settings button.
Coming back after the words said out of reach, the line under the bar says "Catching up on what was missed" or "Catching up, reading everything again" until what was missed is shown, then goes.
Out of reach is said once, by one line under the bar on every tab with its dot, state and "since" the last-heard time, with its day when that was not today; nothing else repeats it.
The message capsule and a card's reply row dim, and one line under the message box says only "Changes are off until <computer> is back."
A press on the line under the bar while the computer is not in reach opens Settings at its first page, Your computer, whose body is one list in the shared list shape.
Its first row is the computer shown, the computer glyph at the name's height, the name in the headline face, "Current connection" in the caption size, and under them one micro mono line with the reach dot and words, then the address reached in the muted color, which wraps under the reach when both do not fit.
A small Leave in the hairline outline, Forget while out of reach, sits at that row's trailing edge beside the name, and drops under the row's lines when the name does not fit beside it; the red is kept for its alert.
Each other kept computer follows as a row, the computer glyph, its name and one line, Answers now with an accent dot before the glyph, Not answering from here, or Looking… while the phone checks; a tap shows it.
The last row is Add another computer with a plus glyph, which offers the first screen's three ways in.
While the computer is out of reach, the first row also offers "Reach <computer> at another address" under its reach line, a link in the accent color in the callout face at a 44-point height.
Pressed, it opens in that row the address field in the shared field shape with "host or host:port" as its placeholder, one caption line in the muted color, then a choice row of a secondary Cancel and a primary Try it, Trying... and off while a try runs or the field is empty; Return in the field tries too, and Escape or Cancel closes the field and gives the link back its focus.
One caption line above the field says what the try found, in the text color when that computer answered and in the warning color when nothing was kept.
The arrows, Return and Space reach every row.
The Settings button, the Lucide gear, opens a sheet at full height whose list shows one of two sides under a two-segment switch at its top, in the system's segmented control: **GM**, the computer's settings, and **This phone** (**This iPad** on a tablet), this device's own.
GM opens first, with the computer's row, then Projects, Intelligence, Runbooks, Usage, Automatic jobs and Integrations; This phone lists Notifications, Appearance, Secrets approvals and About.
The computer's row carries the computer glyph, its name as the title and one line with its reach, then how many other computers the phone keeps, such as Live · 1 more computer; every other row has no icon: its section name, one current-state line and a trailing chevron, in the shared list shape.
Notifications says On or Off, and Secrets approvals On, Off, Confirm on Mac mini, or Set up approvals again.
A row opens its page in the same sheet, on iPad as on iPhone.
The computer's page holds its computers, then a callout line of what this phone can do there and that the conversation stays there, then HeyGM on the computer with its update, then Tailscale in this app.
Integrations holds Google on the computer.
About shows HeyGM and the version, Privacy policy and, on iOS, HeyGM on the App Store; Appearance shows Theme, Text size, Language, Swipe to decide (off by default, saved on this device only), Group helper animation (three pills, By computer, By project and No grouping, saved on this device only), Split at the fold on a device that folds, and Move the message box for Apple Pencil on an iPad that has seen one; Secrets approvals shows the existing Approves secret uses switch when the computer offers it.
Sections with nothing to show stay off the list.
Back returns one page, to the side the page sits on, with Command-[ from the keyboard, and Done closes from any page.
The list starts focused on the computer's row; up and down move between rows and bring the one they reach into view, left and right (mirrored in a right-to-left language) move between the sides, and Return or Space opens one.

Projects, Intelligence, Runbooks, Usage and Automatic jobs are the computer's own pages: every word, figure and tone on them is the computer's (`docs/ios.md`, "Settings pages in the computer's words").
A page is one column of the shared list shape under the sheet's title, at the sheet's margins: a quiet line that says what the page is where it needs one, groups under the uppercase micro section label, and a last quiet line that says where the rest is done, by the computer's name.
A page under a section (a rule, a draft's review, a project) leads with its own name at the title size, wrapping in full, and the bar above it carries only Back and Done.
That last line is the page's only mention of what the phone leaves out; a control the phone does not offer is never drawn dimmed in its place.
A row's state is the status dot before its name, in the computer's tone for it, never a colored row or a badge.
A page asks at most one thing of a row: one button, one switch or one choice, at least 44 points tall, with the row's opening beside it where it has a page.
The filled accent button is the one that moves something forward (Turn on… on a draft, Turn on in its review, Resume on a rule's own page); Pause and Pause all are outlined.
On a phone the computer lets only read, the same rows show with every switch and button off.
A change shows what the computer kept when it answers; one the computer refused says why in the warning color under the control that asked, in the computer's words.
On these pages a 1.5 point accent ring marks the row or control the keys are on, and shows only after a key is pressed: the up and down arrows and Tab walk every row and control in order and keep the ring in view, Return or Space presses it, the left and right arrows step a choice, and Esc goes back one page.

Intelligence only shows.
Its first line is the accounts' count and how many need a sign-in, with the reading's time opposite in mono.
An account row leads with its dot and provider, then the marks for the helpers' preferred account (the accent ✱) and the GM's (a hairline capsule), with the row's one verdict opposite in mono in its tone.
Under it sit the account's name, plan and identity in mono, then one line for each allowance window: its name at micro size, a 4 point capsule bar of what is left with the reset clock as a 1.5 point tick across it, the percent left in mono, and when it resets under the bar.
The bar and the figure take the computer's micro meter tones, and a reading the computer could not refresh is drawn in the idle color.
A row with no window says its one sentence instead, and a row that waits for a sign-in says where to sign in, in the primary color; the phone draws no Sign in button.
Where other computers run work, each computer's accounts sit under its name, with its out-of-reach note opposite in the warning color.
The two marks are explained once under the list, each beside its mark.

Automatic jobs leads with what an automatic job is, then each as a row: its dot and name across the row's width with the chevron opposite, then two caption lines under the name, its schedule and its next run.
The next run is the computer's own words for it, in the rule's time zone, beside its term in the muted color (Next run), and under the term when a date with its zone is too long for the line; a rule with none says its state there instead (Paused, Draft, Done).
A rule's button sits beside those two lines at the row's trailing edge: Pause on an active rule, Resume on a paused one, Turn on… filled on a draft, and none on a finished one.
Pause all sits alone under the list and asks once in a confirmation that names how many it pauses.
A rule's page leads with its name, then its dot and state, then its facts as term over value, with the prompt in its own surface box as the GM gets it, the rule's one button, and its runs.
A fact whose value is a list, such as a draft's next runs, is drawn one entry a line.
A run is its dot and outcome, when it ran in mono, what it led to, and a folded "prompt as sent" that opens in a surface box.
Turn on… opens the computer's review: its question as the page's name with the rule's name under it in the secondary color, then the same facts with Back outlined beside Turn on filled.

Usage only shows.
Period and unit are two segmented controls over the reading's label in mono.
The total stands alone at display size under its label, with the two counts under it as a pair of hairline panels of one height.
Daily usage is one accent bar a day on a hairline floor, 72 points tall, against the period's largest day, today last at 45% because it is still filling, with the first and last dates under it at micro size.
Each model is a row with its share as a line under its name and its figure opposite in mono, and where it went is a list with each project's tasks indented under it in the secondary color.

Projects lists each project as its name over the quiet words that say how it differs from a new one, with a chevron.
A project's page leads with its name and its folder in mono under it, then its four standing choices, each a headline over one caption sentence: where changes go as a list of rows with a radio mark, merging as a switch beside its current state, rigor and cost limit as segmented controls, and an amount as a field with its own Save because the number pad has no Return.
A choice the project's setup fixes shows as its words in the muted color in place of the control, with the computer's reason.

Runbooks lists the built-in ones and the person's own under their labels, each as its name over one caption line with Apple's switch tinted with the accent; a runbook the computer could not read says why in the warning color.
Theme is one group of tiles like the computer's, Device, Dark, Light and the built-in color themes under their makers' names, then the person's own under a Yours heading when the computer has any, each a small window in its own colors, under one secondary line saying it is set on this iPhone only and the computer keeps its own.
Command-1 to Command-4 switch tabs in the strip's order, Command-Comma opens Settings, Command-I opens it at Your computer and Shift-Command-P opens the Filter.

**Taking over.**
Out of reach, while another computer can run your GM (`DevicesTab.prompt.md`, "What it can do"), the computer's page adds a section under its list, headed "Take over" in the headline face, with one callout sentence in the secondary color: "Another computer that can run your GM can take over while MacBook Pro is out of reach."
Each computer that keeps a copy is one box on the surface fill inside a hairline, at the control radius: a 6-point dot, in the accent while it can take over and the warning color while not, then its name in the headline face.
Under it, its own words in callout lines: "Its copy is from 9:05 AM.", "It cannot reach MacBook Pro either."
(or that MacBook Pro said it was going to sleep, or that HeyGM quit there), each other copy ("Mac Studio's copy is from 9:01 AM."), with a micro "may be newer" in the warning color under one that held more changes.
While it is being read the box says "Asking..."; one the phone cannot reach says so.
A secondary Take over ends the box, disabled while that computer cannot take over; the press asks in an alert, "Take over on Mac mini?", with the detail "Your GM starts on Mac mini from its copy, once you confirm it is you.
If MacBook Pro comes back, it stops running your GM and keeps a copy instead.", a destructive Take over and Not now.
Take over then asks Face ID or the passcode; while that computer starts the GM the button reads "Taking over...", and its answer reads in place in the primary color.

**Leaving.**
Leave on the computer's row asks in an alert that keeps Keep it beside a red Leave and explains that a new link is needed to return; VoiceOver hears the button as Leave <computer>.
Out of reach, Forget replaces Leave in the same place and shape, asking in the same kind of alert, which says that the computer may still list this device.
Removed clears the computer's data from this device and takes the first screen's shape: the GM above “Removed from your computer”, a line saying a new link is needed, and one Join again filled with the accent, fitted and centered under the words.
A saved connection that cannot be read says why joining cannot go on, and offers another attempt.

## Panels

Panels is the computer's own side panels, one under another in one scrolling column, in the computer's own order, Tasks and Activity left out.
Each sits under a header row: its title in micro capitals in the secondary color, the status mark's dot right after it on the title's line when the computer has something to say about the panel, an added panel's maker in the muted color (the person's own panels carry no owner word), and a chevron at the trailing edge that folds it; a fold is kept on the device.
The panel draws below in its own frame with the computer's panel stylesheet, as tall as it draws, or most of the column's height when it fills.
A tap on the dot opens a popover with the desktop's sections: stopped background work with Retry, paused code with Update panel, an integration ask waiting or turned down with Ask again, and reads that keep failing with Ask the GM.
A panel whose page stops answering and one that could not be opened each show one callout line in the secondary color, with a secondary Retry where there is one.
The tab shows only while the computer has a panel to draw.

## Stage and rails

The compact shell switches between Home, Tasks, Activity and Panels with the strip in the top bar; there is no bottom tab bar.
A window with room for two columns, an iPad on its side or an iPhone Duo open like a book, uses two columns: a sidebar with Tasks, Activity and, when it shows, Panels as a segmented control at its top, opening on Tasks, each scrolling alone, with the stage alongside and no strip in the bar.
The window's room decides, regular in width and height and wider than tall, never the kind of device; a large iPhone on its side keeps the strip.
On a foldable the card keeps to one side of a fold that runs down the window, never across it: the sidebar fills the page left of it, with the message box at its foot, and Home the page right of it.
Split at the fold, a switch under Settings → Appearance on a device that folds, starts on; off, the open Duo lays out as an iPad does, its card centred across the fold.
A Duo open on its side puts the panel on the page above the fold and Home below it; half folded, the card stays on the upright half and the panel and the message box sit on the flat half.
On a foldable's pages a task's record opens in the Tasks panel's place under a "‹ Tasks" way back, never as a sheet.
The bar is one row on a foldable too, with no vertical rail, except on a closed screen held upright, where the status bar shares the row.
Portrait and narrow multitasking return to one column with the strip.
The message box, Tasks, Activity and Panels share one centred reading column of 560 points with its gutters; the card takes the stage's whole width less 16-point gutters.
Activity has its newest line at the bottom, opens there and follows new lines while the reader is there.
A line is one row: a kind dot, an optional task key in micro mono, the words cut with an ellipsis, and a relative mono age; a tap opens the whole words with their exact time, and an empty Activity says "No activity yet".

Home shows one card at a time in a row of cards, with the previous and next cards' own edges 8 points wide at its sides, 8 points away, and a quiet pager below it: two chevrons around the count; an arrival never replaces the card being read.
The count opens a menu of the current titles; the next chevron carries a dot while an unread card lies ahead.
With no card to page the pager hides; a card put aside waits in Tasks, and its row there brings it back.
On a phone, upright or on its side, or a narrow tablet window, with a card shown, the pager is a glass pill at the bottom left, 8 points from a narrower message capsule whose placeholder is "Ask GM", with no photo glyph and one line until it is focused; focused, the capsule takes the whole row and the pill fades.
In the pill "N new" has the same space on every side, about 14 points, measured from the arrow as drawn.
Reading a long card steps the top bar, the bottom row and the card's pinned foot aside (out over --dur-med on --ease-out, back over --dur-quick, a fade with Reduce Motion), and the card runs from the status bar to 8 points above the screen's edge, its head showing the count, while the words being read keep their place on screen; at the end of the words the foot and the row ride back in with the scroll.
The peek stays within the shorter of the foreground card and its scrolling viewport, never filling the empty space beneath a short card or reaching the pager.
A sideways swipe anywhere on the card moves the row with the finger, the dragged card leaning up to 3 degrees about its own foot and the others two thirds as far; past 35% of the width or a quick flick it slides to the next card (swiping left brings the one after), and anything less glides back.
On release the row carries on from the finger's speed on a spring with no bounce that settles over `--dur-page` and never overshoots, and the card it brings arrives with its body already drawn.
A swipe that starts on the body's own slider, canvas, dragged drawing or sideways scroller stays the body's, a mostly vertical drag scrolls, two fingers never swipe, and while the keyboard is up only the chevrons change cards.
The chevrons slide the row one card as a swipe does; under reduced motion the row stays still, the card dims toward a chevron at the side it heads to, and the next card fades in over `--dur-fade`.
With Swipe to decide on, Home draws the cards as a deck, up to two peeking edges 8 points apart above the shown card at 97% scale, and a sideways throw moves the card with the finger and leans it up to 8 degrees about its foot.
A bookmark behind its trailing edge slides out to stay on screen, the choice's label at 20 points semibold with a notched ribbon tail, outlined while dragging and filled at the decide line (40% of width, 160 points at most, or an 800 pt/s flick); a throw that cannot decide shows its reason in a dashed pill in the tab strip's place.
Throwing toward the main button presses the default or a note's button, throwing the other way puts a note aside, presses one non-danger other button, or opens a popover menu above the pager's centre (danger rows first and set apart, the card's no lowest); a 4-second Undo capsule (revert icon, choice label, draining ring) then takes the count's place.
Wherever the sidebar shares the window, the card's head carries Maximize card, outward arrows just before the minus: the card takes the window, and the control reads Restore card.
A card is a raised surface: a solid fill, a thin edge, a light line inside its top and a hard edge below it, and the cards beside it in the row are raised the same way.
The head, footer buttons and reply field are native controls outside the body’s web view.
The head holds the kind chip (Attention in red), the task's key in mono, which opens its record, where the task runs, the model chip and the risk, then the title and the revised line.
The minus at the trailing end of the head, on the card's face and its thread alike, is the card's only leave control: it puts a card aside or marks an ordinary note read, asks no question and never ends work.
A merge card's risk is a row of seven dots in the levels' colors, and a tap opens a sheet with each dimension's name, level words and the helper's why.
A review-finding card shows Review finding in the warning color on its head's first line.
The default choice is filled with the accent, with the accent's own ink; while a required question waits it is drawn muted, and a pressed choice shows a pending mark.
Above the choices sit the fact strip, ending with the line on what the merge does to the task, the actions to take after merging, one written out or more folded under their count, and the reply field, which reads "anything to add?", takes photos from the library or camera, and whose words go with a choice too.
The body uses the desktop's card stylesheet and fonts and fits the available width; it never zooms or scrolls on its own, since the card has one scroller.
Its type sizes are the desktop's times the device's Text Size factor, the body 17 points at iOS's default and 23 at most; words inside a drawing keep their own sizes.
A tap on a picture or a diagram opens it full screen, fitted, titled Card picture or Card diagram, with its caption under it and Done at the top.
There a pinch zooms from fitted to eight times fitted, a double-tap goes to its own size centred where tapped (twice fitted when that is no larger) and back, a drag pans a zoomed one, turning the device refits it, and a swipe down while fitted closes it.
A diagram stays a drawing there, sharp at any zoom; its recordings offer playback in a sheet of their own.
Form answers and reply drafts stay while paging; choosing a form value sends nothing, a footer press sends the answers, and a failure keeps the draft with an explanation.
The thread opens below the card, with plain messages labelled you, helper, GM or app with their times, a person's settings folded on one line and a working line, never message bubbles; it opens when a new message arrives.
A body's links open in the device's default browser, its task keys open their records and its draft buttons fill the message box, unsent.
Past cards show their last body, the answers given and the chosen button at full contrast with an accent edge, the words sent with it, Hide instead of Close and no reply field or working actions.
A helper's browser shows as a strip naming Browser, the site and who is driving.
A Settings or browser door says to do it on the named computer and keeps the card open.
While out of reach, the shown body stays readable, and no change waits to be sent later.
A body that stopped answering leaves the card's controls usable, says that choices use the last saved answers, and offers Retry in its place.

**The helper scene.**
An empty stage shows the GM with the helpers circling it, where the desktop shows its table; its numbers are `docs/studio-orbits.md`'s.
One orbit widens as helpers arrive and a second opens inside it on another tilt, with no orbit outlines; the orbits are a little smaller on a phone, so eight helpers fit the narrowest iPhone held upright.
The computer's own formation stands at full size and other computers at half, panned continuously rather than paged or shrunk to fit.
Each helper keeps its level's color, whether it works or rests, and its computer; programs show their parts, and a computer out of reach shows frozen, unknown activity.
A helper opens its summary in the system's standard sheet, in the desktop's words and order at 14 points, with Open task leading to the task's record.
While the sheet is open the scene stands still, the helper wears corner brackets, and every helper of another project keeps a quarter of its light, eased over `--dur-med`, a cut under Reduce Motion.
Shift-Command-C, Browse helpers, starts browsing with an accent outline around the scene: arrow keys pan it, Tab selects and reveals a helper with an accent outline, Space opens its summary, and Escape ends it.
The GM drifts slowly at rest, with eyes that blink and wander, speeds up with an ember, shimmer and halo while it works, and holds a still listening pose during a call.
It greets once when the app opens or joins a computer, and reacts to a reply when that turn finishes.
Motion runs up to 120 frames a second, stops off-screen and in the background, and is one settled still pose under Reduce Motion.

**The message box.**
One capsule sits at the foot of Home under the card's pager, or beside its pill on a phone with a card shown, and grows with the message, photos, last turn and problems; no panel sits behind it, and Tasks and Activity run to the foot with nothing over them.
It is 48 points tall at one line; on iOS 26 it is native glass, on iOS 18 the field's fill and hairline.
It keeps its text and photos when the tab changes or the phone turns.
On an iPhone on its side the card gets the height: the last turn and the notice wait until it is upright, and one row holds the removable photos and the capsule, whose field shows at most two lines.
With an Apple Pencil in hand the box and its last turn move to the top of Home's column, with room for four lines, and a finger or a keyboard puts them back.
While the keyboard is open, a native Done button takes the Settings button's slot and supports Shift-Command-K without sending or clearing the draft, and a keyboard-down circle the size of Send's stands just before it.

## On the computer

On the computer, Settings → Devices → Add a computer → A phone opens the link panel in two steps, one code at a time.
Under the panel's label a step row reads "1 Get the app", a 24-pixel `--line-2` rule, then "2 Join": each step is an 18-pixel round mark with its number in `--text-xs` and its name in `--text-sm`.
The current step reads `--fg-1` with an accent mark on `--accent-dim`, a step behind it reads `--fg-2` with an `--ok` check in place of its number, and a step ahead stays `--fg-3`.
The row is one tablist and one Tab stop, as a task card's tab strip is; the arrows, Home and End move to the other step and show it.
Get the app says "Scan this code with your phone's camera to get HeyGM from the App Store.", shows a locally encoded code of the App Store listing, and ends with the primary I have the app and a ghost Cancel.
Where HeyGM is listed on Google Play too, Get the app says "Scan a code with your phone's camera to get HeyGM: the App Store for an iPhone or iPad, Google Play for an Android phone." and shows two codes side by side, 32 pixels apart, App Store first, each over its store's name in `--text-xs` `--fg-2`.
Join is the link panel (`DevicesTab.prompt.md`): the phone's words, a locally encoded scan code of the one-use link, a Copy link alternative, the clock and Stop it.
The panel opens at Get the app, and at Join when the computer's list already holds a phone, whose person has the app; the GM's Connect your phone card opens it by the same rule.
Join makes the link, so its clock starts there; going back to Get the app stops that link, and the next Join makes a fresh one.
Each code has a white margin in both themes, so the phone's camera can read it.

## Talk and tasks

Above the message box stand the conversation's last two rounds: the person's words in a grey bubble on the right and each reply beside the GM's mark on the left, the older round at half strength and only the newest while a card is up.
The rows are 15 points, one line each, the bubble up to three quarters of the column; a tap opens the Conversation sheet at that round.
A card round is one row with the card mark and the card's title beside the answer at the trailing edge, the row's first 24 pt kept for the GM's mark (`docs/ios.md`, "Talk and tasks").
The message field, Photos and Send sit inside the one capsule, Send at its right edge.
While the box is empty, Send's place holds Call where the computer offers calls, and during a call the box grows by the call's row.
Dictation is the keyboard's own.
Photos opens the system library picker, and selected photos appear as removable thumbnail chips above the field.
Send submits words and photos once; a refusal keeps the draft and says why, and an unconfirmed send asks the person to check the computer before sending again.
Out of reach and a read-only connection retain the view but refuse every change, without sending it later; the one line under the message box says which.
When the computer still hears words while reading only (`messages-while-reading`, `docs/view.md` "Read only"), Send stays on for words alone, Photos is disabled and dimmed, and the line reads "Your GM still hears your messages.
Buttons come back once HeyGM on this phone is updated.", or "on your computer" when that is the older side.
Where the computer can be updated from here (`docs/ios.md`, "Updating the computer"), the same place under the message box carries its update while the versions differ, an update moves or the last one failed: one centered `caption` `secondary` line, "Mac mini has 0.7.2-alpha.590 ready.", over one secondary choice button (`PhoneChoiceStyle`), Update Mac mini; while it saves, "Saving work on Mac mini." with whose running work it waits for, over Update later.
Update first asks in the system's confirmation sheet, titled "Update Mac mini to 0.7.2-alpha.590?", whose message names the running work that finishes first, the background jobs that stop, and that nobody can undo it from the phone; its buttons are Update Mac mini and Not now.
The computer's page in Settings always carries the same line and buttons as a row titled "HeyGM on Mac mini".
The Tasks tab follows the desktop’s five groups: Waiting on you, Working, Queued, Backlog and Done, with search across its current list and earlier tasks.
Only groups with tasks show, Pinned first; a group header is a micro uppercase tracked label, and Backlog and Done start folded with their counts.
A row holds its status mark, its priority mark where it has one, its mono key, its title and one dim word on where it stands, and names no project; dividers start past the mark, and a task's parts stay under it.
A queued task adds a quiet mono line below its title on what it waits for, wrapping in full, and its record carries the same line.
The search waits above the list until it is pulled down from the top; Shift-Command-F opens it, and VoiceOver always shows it.
Where the shown project has tags, a tag row sits under the field: a horizontal scroller of capsule chips in `PhoneFont.mono`, `secondary` words on a `line` hairline, each 44 points tall to press, All tags first, each tag with its open-task count in `muted`, then No tag.
The pressed chip turns its words to `text` on the `raised` fill and reads as selected; it narrows the list as words do and keeps the search shown.
A task opens its record: goal, the person's words, progress, outcome and timeline, plus a Helper section with its own message box.
Its Tags row sits under Project once the task's project has tags or it carries one: the names comma-separated in `text`, or No tags in `muted`, with no way to edit them.
The timeline's events sit on a hairline rail in caption size, with each time right-aligned.
The record's heading is the task's own title, with its key in mono at the start of the line below; the bar above it carries no key.
The actions sit at the record's foot like a card's footer: Start or Continue last with the accent fill, Interrupt outlined beside it, and above them a capsule message box whose arrow is Steer.
A closed task stays readable without a message box or actions.
New cards and answered replies announce themselves while the phone is open.
The notice is a quiet pill at the top of every tab, under the top bar and over the stage beside the landscape sidebar: a mono New card or Reply label in the accent, then the card's title, on the raised surface with a hairline.
On Home a new card is counted beside the pager instead, in the desktop's badge look (the accent mono Badge, kept 44 points tall to press), and only a reply's pill shows there.
A press on it shows the first new card in the pager's order; the chevrons go round past either end and carry the new-card dot at the arrow's top corner.
A tap opens the card on Home and a swipe dismisses it; a reply notice leaves after a few seconds, a new-card notice when its card is read, and VoiceOver offers Dismiss.

## Android

The Android app is the same view of a computer in Jetpack Compose, and every rule above holds on it unless a line here replaces it; where a rule names an Apple control, Android draws the Compose control that does the same job in this look, never Material's Dynamic Color or its type scale.
The screen draws edge to edge under transparent system bars, on the shared void, with the launch window already that void in each appearance.
Touch targets are at least 48 dp, Android's size, around the same 37 dp button and 32 dp circles the iPhone draws.
Text sizes follow the phone's font scale, and the layout holds at 200%.
Back is the system's back gesture or button: it closes the open sheet, then a card's thread, then leaves the app; there is no back arrow in the top bar.

The iPhone's Liquid Glass surfaces (the top strip, the message box, the pager's pill, the notices and sheets) are frosted on Android 12 and later: the content behind blurred at 24 dp, under the panel color at 72% and a hairline.
Before Android 12, while window blur is off, and while the helper scene runs below its Light level, they draw the solid panel with its hairline that the iPhone draws before iOS 26.
Both looks keep the same size, radius and words, so nothing moves when one replaces the other.

The joining screen is the iPhone's: the greeting, the headline, the line under it, and Scan the code, Paste its link and Join by its address as rows in one list.
Scan the code opens the camera full screen with a square guide at the card radius and one line under it; a refused camera says how to allow it in Android's settings, with Paste its link as the other way.
Paste its link opens a bottom sheet titled Paste its link on the panel color, with the app's field and Continue at the trailing edge, and fills the field from the clipboard only when the person taps Paste in it.
A join link opened from anywhere on the phone shows the same Join alert as the iPhone.

Once joined, the top bar is the Settings button at the leading edge and the Home, Tasks, Activity and Panels strip in its middle, as segmented buttons in the panel fill with the accent on the one shown.
Settings is a bottom sheet with the iPhone's two sides, GM and This phone, its rows and pages; the computer's row opens its computers with Leave or Forget.
A card's picture or diagram, and a part that opens live such as the map, opens in a full-screen dialog and its recording and proof log in bottom sheets, each headed by its title with Done at the trailing edge; Back or Escape closes each as Done does.
A sound clip's strip and a recording's controls use the Material slider in the accent, with the time in JetBrains Mono, and a caption or log takes its direction from its own first letter, so English words stay left to right in Arabic.
The one soft haptic is Android's confirm feedback, played on the same moments as the iPhone's.
