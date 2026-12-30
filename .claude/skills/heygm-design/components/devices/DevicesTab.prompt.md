Settings → Devices: the computer the GM lives on, every other computer and phone, and the link, command or address that adds one.
It is the seventh of Settings' eight pages, and it opens as a short list whose rows each open a page of their own.
How a device joins and what keeps it out are pairing's rules, in the app's `docs/devices.md`; this page is how they look and read.
Adding a computer is `AddAMac.prompt.md`, signing in on it `SignInOnAMac.prompt.md`, and giving it a project `RunsOn.prompt.md`.
The code is `src/renderer/src/settings/DevicesTab.tsx` (what it reads), `DevicesTabView.tsx` (what it draws) and `devices.css`.
The examples name the GM's computer "MacBook Pro", other computers "Mac mini" and "MacBook Air", and another user "Builder"; the app always uses the real names.

**The picture.**
The GM lives on one computer.
Every other computer the person adds can control that GM while HeyGM is open on it, and can run the work of a project set to run on it.
Running as another user on this computer runs work with sign-ins of its own, and controls the GM only once the GM moves there.
Like every user on the computer, it can read files in the person's home folder outside private folders such as Desktop and Documents, and the page that adds it says so (`AddAMac.prompt.md`).
Adding a computer changes nothing by itself.
Every computer on the list can act as the person, so the person adds only their own computers.
A phone joins the same list, only controls and never runs work (`PhoneView.prompt.md`).

**Your devices.**
The page is one list of setting rows, each a title, one line and a secondary "Open" on the right, named "Open Mac mini" for a screen reader:
- The GM's computer first: "This computer" over "Your GM lives here."; in a window that controls the GM, that computer's name in its place.
- Each other computer and phone by the name the person chose for it, else its own, drawn as text because the computer chose it; its line is its status, or its progress while it updates, restarts, downloads or is set up, or "View progress" while it is being removed.
- Each computer being added, as its working row (`AddAMac.prompt.md`, "By its address").
- "Add a computer" over "It can control your GM, or help with work."
- Behind More options, "Another GM" over "Control a GM on a different computer.", then "Network" over "How your computers find each other.
  Most people never change this."

Open shows that place alone: a small ghost "Back to Devices", its name as a heading, one line under it, then its box.
Focus lands on Back, and going back returns it to the row that opened the place.
A question that a card, a row or an update asks opens the page that holds it, whoever asked; Back closes the question, and leaves work already under way going.
The open link or command panel, a refusal's two lines and "Two GMs" stand at the top, above the list and above each of these places except Another GM.
On a computer that controls the GM, the `CONTROLLING` section leads the list (`RemoteControl.prompt.md`).

Every box on these pages is `--bg-1` with a 1px `--line-1` border and `--radius-m`; its rows are padded 14px by 18px with a `--line-1` hairline between them.
A row's dot is 7px: `--ok` with a glow, `--warn` or `--idle`.
Names are `--text-base`, weight 500, `--fg-1`; the line under a name is mono `--text-xs --fg-3`; other lines are `--text-sm --fg-2`.

**This computer's page.**
Its row is an `ok` dot, "This computer", the mono line "Your GM lives here", and a ⋯ that holds Rename alone, never Remove.
Under it stand What it can do, Work hours and While it works, as below.
Then the label "Other users on home" and a full row for each other user on this computer: the name "Running as Builder", the mono line "another user on this computer · runs work only, while Builder is logged in".
While the GM's computer cannot answer a controlling window, that window's own computer adds a row, "This computer" over "Your other devices show once MacBook Pro answers.", with "Tailscale on this computer" under it, since built-in Tailscale is how it reaches the GM from another network.

**The row.**
A device's own page holds one row, always the same shape: a head, plain facts, switches, and strips.
- The head: the dot, the name, one mono status on the right, and a ⋯ `RowMenu` whose label is "Mac mini actions".
  The status is the one word for where it stands - "1 task" in `--accent`, "idle", "connecting", "setting up", "no new work", or since when it is out of reach - and never repeats on the facts below.
- The facts, inset under the name: the mono line that says what the device is and where; the summary; any version line that is only a fact; and the phone's or computer's approvals.
- What it can do, Work hours, While it works, Restart HeyGM, and Tailscale, each only where it applies.
- One strip per thing that needs the person, each a `--text-sm` sentence with its one small secondary button on the right, over a 1px `--line-1` rule.
  A strip in `--warn` says something is wrong; the rest read `--fg-1`; the button drops under a long sentence.
  The strips stand in this order, and a row shows only those that apply: work being saved before an update, with "Update later"; work that could not join, with no button; a removal waiting, with "Keep it"; a stopped SSH connection, with "Try again"; the old address, with "Make a command"; work not set up, with "Fix it"; held on the local network, with "Add it by its address"; automatic startup, with no button; another version, with "Match"; an earlier entry, with "Carry its tasks on here"; tasks waiting on a computer out of reach, with "Move its tasks to…"; an app behind this computer's, with no button; and the step that app is at, with "Update app".

The mono line reads "a computer · joined today 14:06", "a computer · sam@mini.local" when it was added by its address, or "a phone · joined today 14:06"; it can add how the device was reached, and ends "HeyGM 0.8.4" when every copy on it runs this computer's version.
A line too long for the row wraps between its parts; only a part wider than the whole line, such as a long address, wraps inside itself.
The summary is "Runs website and api" or "Runs no project yet", then "Signed in to Codex, Claude and GitHub" or "No sign-ins yet"; it leads with "Controlling your GM now" while HeyGM is open on that computer.
The dot is `ok` while the device answers, `idle` while its connection is being made or it updates, and `warn` while it is out of reach or takes no new work.
Out of reach, the status reads "out of reach since 14:02"; a user who has not logged in since a restart reads "not logged in since this computer restarted".
A phone or a computer that only controls reads "seen just now" while it answers.

The ⋯ holds the rare actions, in this order: "Rename", "Change address", then a separator and "Remove" in the danger tone.
Moving the GM and keeping a copy are switches, never menu items.
Change address stands only on a computer added by its address, and Remove goes while a removal waits.
The ⋯ is a Tab stop; Enter or Space opens it, the arrows walk its items, Escape closes it without touching a question open beside the row, and focus comes back to the ⋯ after a pick or when the question an item opened closes.
Every question below opens in place, in the row or under it: one with a field focuses the field, any other its safe answer, so Enter never does the other; Escape closes it and gives focus back to what opened it.

**Rename.**
Rename is the first item in every row's ⋯, phones and This computer included; the GM renames the same way when asked, and the phone offers no Rename.
It turns the row into one question: "What to call Mac mini", always by its own name, over "Every place in HeyGM shows this name." and "Its own name stays Mac mini.
Leave it empty to go back to it.", then an `Input`, not mono because a person typed it, holding the name it shows now with its text selected, a small primary "Save" and a ghost "Cancel".
Save is disabled while the field holds the name already shown; an empty field saves, and sends the device back to its own name.
A refusal, such as a name another device already shows, stands under the field in `--warn` and keeps what was typed.
A renamed row adds "its own name Mac mini" to its mono line, before its version; another user on this computer adds nothing.
This computer's row keeps "This computer" in its own window, and once renamed its mono line adds "shown as mini" and "its own name MacBook Pro".

**What it can do.**
The label "What it can do" (`--text-xs --fg-3`) stands over the switches, each its name in `--text-sm --fg-1`, one `--text-sm --fg-2` line under it, and the core `Switch` on the right, named for a screen reader as "Mac mini can control your GM":
- "Can control your GM", with "HeyGM open there shows your GM and its cards."
- "Can take work", with "New tasks can start there."
- "Can run your GM", with "It keeps a live copy of your GM, so it can take over if the computer that runs it is out of reach."
- "Runs your GM", with "Turn on to move your GM here.
  Only one computer runs it."; a controlling window names the computer instead of saying here.

The last two show in every window that can move the GM; an older pairing shows the first two.
On This computer's row they read "It holds your GM's record." and "Your GM runs here.
Only one computer runs it.", both on.
Under Can run stands where the copy stands ("Keeping a copy"), beside a small ghost "Ready to take over".
A switch the device lacks the part for stays a Tab stop, off, with its reason in place of its line, such as "A phone only controls.", "HeyGM opened as Builder is Builder's own.", "Joined before computers could do both.
Add it again to change this.", "The computer that runs your GM always takes work." or "No other computer could run your GM yet."
Can run and Runs are fixed the same way on a computer being removed, "It is being removed, so your GM never moves there or keeps a copy there.", and on one that is settling, "Wait until it finishes updating or being reached again."
No switch waits on another.

Turning Can control, Can take work or Can run on happens at once and asks nothing.
Turning Runs on for another computer opens the move's Ready list ("Moving your GM"), and the switch turns on only once the GM runs there.
Turning one off opens one question under that switch, in a `--line-1` box with `--radius-m`, with a small ghost "Keep it on", focused, and a small danger "Turn off":
- "Stop Mac mini controlling your GM?
  HeyGM open there stops showing your GM at once.
  It keeps taking work.", adding "It also stops approving secret uses." for one that approves them, and "You are using it now." in its own window.
- "Stop giving Mac mini work?
  Tasks already there finish there.
  No new task starts there.", adding "New tasks for website and api start on MacBook Pro instead." when projects run there.
- "Stop keeping a copy on Mac mini?
  It can no longer take over while MacBook Pro is out of reach."

Turning off the last of these three asks instead "Mac mini would have nothing left to do.
Remove it?", with a ghost "Keep it", focused, and a danger "Remove", which opens Remove's own question.
On This computer's row, turning off Runs, Can run or Can control asks "Your GM runs here.
Move it to which computer first?" over what this computer keeps, with "Keep it on", focused, and a small secondary "Move to Mac mini" for each computer that could run it.
A refusal stands under the switches, such as "What each computer may do cannot be read right now, so nothing changed."
A row with only one of the three on leads its summary with "Takes work only", "Controls only" or "Keeps a copy only".
A card from the GM opens this page on that row: one to turn a switch on turns it, and one to turn a switch off arrives with its question asked.

**Work hours.**
Under What it can do, on every computer that runs work, one `--text-sm --fg-2` line says when it takes work the app sends it on its own: "Takes work the app sends it on its own at any time", or "Takes work the app sends it on its own only every day from 2:00 AM to 8:00 AM", naming the time zone when it is not the window's own.
A small secondary "Change hours" ends the line and opens the editor in its place: "When should Mac mini take work the app sends it on its own?", what happens outside the hours, and the time zone, then for each set of hours seven day checkboxes and core `Input` times "From" and "To", with a ghost "Remove" once there are two or more.
Under them stand a small secondary "Add hours", the primary "Save hours", a small secondary "Any time" once hours are saved, which clears them, and a ghost "Cancel".
Opening it moves focus to the first day; closing it any way gives focus back to Change hours.
A set with no day is refused in `--warn`, "Pick at least one day for each set of hours.", and nothing is saved.
The words never name the setting Automatic.

**While it works.**
Under the work hours, the label "While it works", in What it can do's shape, holds what that computer does while its helpers work: its awake line, such as "Stays awake while it works", then one switch, "System resource scheduler", with "Your helpers' heavy runs wait their turn so Mac mini keeps enough processors and memory."
The switch is off by default; a group with neither an awake line nor a switch stands nowhere.
Turning it on, or off while nothing waits, happens at once.
While runs wait there, turning it off asks "Turn off the System resource scheduler on Mac mini?", "3 runs waiting there start at once." and "Runs already going keep going.", with a small ghost "Keep it on", focused, and a small danger "Turn off".

**Built-in Tailscale on a row.**
The GM's computer has its own "Tailscale" row on the Network page.
Every other connected desktop computer's page adds the same row, over a `--line-1` rule, titled "Tailscale on MacBook Air", with its switch, sign-in, status and Sign out, set on that computer through the GM's computer.
A controlling computer's own row draws "Tailscale on this computer" in its place, set on that computer itself; it never stands under `CONTROLLING`, which holds only what happens on the other computer.
Waiting for sign-in, its dot is `warn` and its line follows Tailscale:
- with a link, "Sign in on Tailscale's page to add this computer to your network." and a secondary "Sign in to Tailscale";
- with no link yet, "Waiting for Tailscale's sign-in page…" and nothing to press;
- with an error, "This computer could not reach Tailscale's sign-in service.", a `details` "What Tailscale said" with Tailscale's own words in mono `--text-xs --fg-3`, and a secondary "Try again".

Another computer's row names it in each line.
While its switch is off, one line says where its device stands: "Not on Tailscale.
On another network, Mac mini cannot reach this computer." or "On another Tailscale network, …" in `--warn` with a `warn` dot, or "On Tailscale through the Tailscale app.
Built-in Tailscale is not needed there." in `--fg-2` with an `ok` dot.
A phone's row is titled "Tailscale on iPhone" and has no switch, since only the phone turns it on: "On Tailscale in HeyGM.", or the gap line followed by "Turn it on in HeyGM on iPhone, on the page for MacBook Pro in Settings."

**Approving secret uses.**
While Secrets are set up and open, the row of each phone, and of each computer that controls this one, adds under its summary the core `Switch` "Approves secret uses", then one `--text-sm --fg-2` line that says where it stands; off, there is no line.
Turned on, it reads "Waiting for Sam's iPhone.
Open HeyGM there to show its code.", then "Sam's iPhone offered its key.
Check that the card's code matches the one Sam's iPhone shows." with a small secondary "Compare codes", which shows the code card.
That card stays the one confirmation; once confirmed, the line names what each Allow there asks for and the code.
Turning it off before the card is confirmed takes the card down; after it, the switch stays on and a question opens under it: "Stop approvals from Sam's iPhone?", with a small secondary "Keep approvals", focused, and a small danger "Stop approvals".
What a secret use card offers on each kind of device is in `docs/secrets.md`.

**Bringing a computer back.**
After this computer's address changes, a computer added by a command stays out of reach until it hears the new one (`AddAMac.prompt.md`, "Finding this computer again").
Its row adds the strip "It still looks for this computer at its old address.
A new command run there brings it back." with "Make a command"; for another user on this computer the second sentence is "A new command run as Builder brings it back."
The strip goes once it is back in reach, and never stands while this computer is on no network, or on a computer added by its address.

**Held on the local network.**
A computer a command added, that macOS keeps from reaching this one until someone there allows it, reads "out of reach", with no time since, because it never was in reach.
Its strip reads "It has not reached this computer since it joined. macOS lets HeyGM on Mac mini use your local network only once someone there allows it.
Added by its address, this computer reaches it with your SSH key instead.", with "Add it by its address".
The button turns the row into one question, Change address's shape: "Where to reach Mac mini" over "The address you use with SSH for it, as sam.
Remote Login must be on there.", a mono `Input` with the placeholder "sam@mini.local", a small primary "Add it" and a ghost "Cancel".
It stays the same computer on the list, and the strip goes for good once its work reaches this computer.
An old address is mended first: that strip takes this one's place.

**A Mac that has not finished setting up.**
A computer that joined with its window sets up its background work by itself at every connection.
While its window is connected and its work cannot start, a strip names why, such as "Its work cannot start: HeyGM on iMac is not allowed to run in the background.
On a Mac, turn it on there in System Settings › General › Login Items.", with "Fix it", which asks that window to check again now.
While its work is starting the strip reads "Its work on iMac is starting.", the status "setting up", and there is no Fix it.
Held on the local network keeps its own strip instead of a second one that says the same.
The joining window says the same from its side, in the quiet strip under the message box (`voice/VoiceInput.prompt.md`, "Under the pill"): one line naming why, a small ghost "Not now", and one small secondary "Try again", which reads "Trying again" while the check runs.
Not now folds it into a quiet ghost line at the top bar's left, a 6px `--warn` dot and "No new work here", whose press opens it again; a new reason shows it whole again.

**Reached over your SSH.**
A computer added by its address says in its status where that connection stands while it is not in reach: "connecting using SSH…" until it has been seen once, "reconnecting using SSH…" after a connection it had before, "starts the next time sam logs in there" while nobody is logged in there, and "could not start" when that user's session holds no background work.
In reach, its status is its tasks or "idle", like any computer's.
When only the person can mend it, the status reads "out of reach since 14:02" and the reason stands as one strip in `--warn`, such as "sam@mini.local does not answer as the computer this computer reached before.
If you did not set it up again, someone may be in between.
Check it, then try again.", with "Try again".
A computer that left your GM for another never offers Try again or Change address: its ⋯ holds only Rename and Remove.
"Change address" turns the row into one question: "Where to reach Mac mini" over "The address you use with SSH for it now.
This computer checks it is the same computer first.", a mono `Input` holding its address, a small primary "Change it" and a ghost "Cancel".
While this computer looks there the summary reads "Reaching sam@studio.local with your SSH key…", with no status and no Remove; a refusal's two lines stand at the top of the page.
The feed says each change of the connection once, never each try.
There is no setting for SSH and no dashboard of connections: the row is the whole surface.

**Automatic startup on Linux.**
A computer stays joined when HeyGM cannot set up automatic startup there.
Its mono line ends "automatic startup not set up", with "This setup does not start work at login." as a strip with no button; an unreadable check reads "automatic startup not checked", with "HeyGM could not check automatic startup here."
Both are separate from reach: a worker someone started can answer while automatic startup is not set up.
Never offer removing and adding again, or updating, as a remedy.

**Add a computer.**
Its page opens with what adding means, in `--text-sm --fg-2`, starting "Your GM lives on this computer.
Its tasks and conversation stay here.", then a box whose foot holds the chips: "A computer", "A phone" and "Running as another user", each with a plus mark.
A phone stands once a store lists the phone app or a phone has already joined; an organization's rule can leave any chip out.
**+ A computer** opens its form under the chips at once, with the caret in the address field: the address is the default way, because a computer added by its address never needs a visit after setup.
The form starts with What it can do's first two switches (`AddAMac.prompt.md`, "What it can do"), then "The other computer's address" over "The one you use with SSH.
Remote Login must be on there." and "This computer then keeps it updated and reaches it by itself.", a mono `Input` with the placeholder "you@mini.local", beside it a narrow mono `Input` labelled "Port" with the placeholder "Port 22", a small primary "Add it" and a ghost "Cancel".
On a Linux computer the second sentence reads "SSH must be on there, so I can sign in.
On a Mac it is called Remote Login."
Under the fields stand the computers on this network (`AddAMac.prompt.md`, "Nearby"), then, after a `--line-1` hairline, "Can’t turn on Remote Login there?" and the two other ways, each a small secondary button with its line beside it:
- "Paste a link into HeyGM there", "You’re at that computer, or it is a Windows PC.": opens the link panel (`JoinAnotherMac.prompt.md`).
- "Run a command there", "You can type in Terminal there.": opens the command panel.

A refusal keeps the address in the field and shows its two lines above it in `--warn`, and Add it reads "Try again".
A Windows computer adds no computer by its address: its form holds the switches, the two other ways and Cancel.
A computer whose user runs another GM's work asks once (`AddAMac.prompt.md`, "Another GM's Mac").
**+ Running as another user** makes the command for a user on this computer at once.
**+ A phone** opens the scan-code panel (`PhoneView.prompt.md`).

**The link and the command.**
A link or a command exists only after the person's own click, here or on the GM's card, and it lives in its panel alone: never in a card, a thread, a feed line, a task record or a helper's notes.
It works once, for ten minutes, or thirty for a command that downloads HeyGM on the other computer.
The panel stands at the top of the page: `--bg-1`, a 1px `--accent` border, `--radius-m`.
The press that opens it scrolls to it and moves focus to its first control, with the focus ring when a key made the press.
In it a micro label, one `--text-sm --fg-2` line, the link or command on one line in a mono `--text-xs` box on `--bg-0`, cut with an ellipsis, and a small primary button:
- a link: `NEW LINK`, "Your GM stays on this computer.
  Your other computer will show it and can run work for it.
  Paste this link into HeyGM on your other computer, at its first launch.", and "Copy link".
- a command for another computer: `NEW COMMAND · ANOTHER COMPUTER`, "Run this once in Terminal on the other computer, as the user who should run its work.
  It gets HeyGM from this computer, so both need the same network.", and "Copy command".
- a command for another user: `NEW COMMAND · RUNNING AS ANOTHER USER`, "Log in as the user who should run the work, and run this once in Terminal.
  Switch back when it says it joined.", and "Copy command".
- one made with a switch off opens with "It adds a computer that takes work only and cannot control your GM." or "It adds a computer that can control your GM and takes no work."

Under them the mono `--text-xs --fg-3` count "works once · 9:41 left" stands beside a small ghost "Stop it".
Copy reads "Copied" for 1.5 s; a copy that fails says to select the text and copy it yourself.
When a device uses it the border turns `--line-2` and the panel says, with an `ok` dot, what joined, over "Give it a project in Projects when you want it to run work." for one that runs work, with a ghost "Done".
Unused, it reads "The link expired before any computer used it."
(or "The command expired…") over "Make a new one when the other computer is ready.", with a secondary "Make a new one".
A restart of this computer forgets an open link or command, and the panel is simply gone.

**Remove** works for every device but This computer, as one question in the row's place, with a ghost "Keep it", focused; in a controlling window every sentence that says this computer names the GM's computer instead:
- One that runs no work: "Remove MacBook Air?
  It is cut off at once." over "To come back, it needs a new link.", with a danger "Remove".
- One that runs work: "Remove Mac mini?
  Its unmerged work comes to this computer first." over "Its task on website stops.
  HeyGM then removes what it set up there, with its sign-ins." and "website and api run on this computer after.", with a danger "Remove"; the row then reads "Bringing website's unmerged work to this computer…", then "Removing what HeyGM set up on Mac mini…", and leaves the list.
- Out of reach: "Remove Mac mini?
  It is out of reach." over "Its unmerged work on website is still there.
  Wait, and it comes to this computer before Mac mini is removed.", with a secondary "Remove when it is back" and a danger "Remove now"; waiting adds the strip "It is removed when it is back.", with "Keep it".
- Taking no new work: "Remove Mac mini?
  It takes no new work.", with a secondary "Remove once it is updated" and a danger "Remove now".
- One that left your GM: "Remove Mac mini?
  It runs work for another GM now." over "Its unmerged work on website stays there.
  Nothing changes there for the other GM.", with only a danger "Remove now".

Only the person's own click removes a device; the GM never does.

### Joined again

A computer that joined again under a new key is a new row, and its earlier row stays out of reach with its tasks.
The new row adds the strip "An earlier entry with this name and user is out of reach, with 2 tasks waiting.", with "Carry its tasks on here".
A row out of reach that still holds a started task adds "Its 2 tasks wait until it is back." with "Move its tasks to…".
Either one turns its row into one question: from the new row, how many tasks continue there, from which commit, and what stays behind; from the row out of reach, "Where should the tasks of Mac mini continue?" over grouped pills, one per computer in reach and This computer, unpicked, with the same lines once one is picked.
Its buttons are a ghost "Cancel", focused, and a primary "Carry them on", disabled until a destination is picked.
After the yes the row reads "Moving its tasks to Mac mini…" and offers nothing, then leaves the list.

**Moving your GM.**
Turning on a computer's Runs your GM, or choosing it when This computer's switches ask where the GM moves, opens an aside under the row, the Ready list.
It holds "Move your GM to Mac mini?" over one `--fg-2` sentence on what happens, then what the switches will be.
While that computer is checked it says "Checking Mac mini…".
Then one line per gap, a plain list at `--text-sm`: a gap that keeps the move from starting in `--warn`, a note about what differs after it in `--fg-2`; with none, "Nothing stands in the way."
What it checks, and every gap's words, are `docs/devices.md`'s, "The Ready list"; what a gap can carry under it:
- too little disk space: a small secondary "Look for space to free", which asks the GM for a read-only look, then stays a Tab stop but off, with a status line.
- no address answered: one row per address, in mono `--text-xs --fg-1`, beside why in `--fg-2`; the firewall's command in its mono box where one was reported; and a small secondary "Give another address", which opens a labeled mono field and "Check".
- a sign-in missing there: one small secondary "Sign in to Claude there" per account, which starts that sign-in on its own page (`SignInOnAMac.prompt.md`).

Under the lines, `--space-3` apart, stands one ticked native checkbox, "Start the GM when Mac mini signs in", left out for a computer that cannot set it.
The actions are a primary "Move now", disabled while any gap blocks, and a ghost "Not now", focused.
A note says before the click whether the Secrets go along; where they do, Move now asks for confirmation once, on the computer in use.
A refused confirmation starts no move, and says so in `--warn` above the actions.

Once moving, the Ready list gives way to the move panel: a `--bg-2` box with a `--line-2` border and `--radius-m`.
- Its head: "Moving your GM to Mac mini" in `--fg-1`, with the whole move's percentage in mono at its right; the percentage never goes down.
- One bar 6px tall of six segments 2px apart, each as wide as its share: "Move started tasks", "Pack and send projects", "List the record's files", "Copy the record", "Last copy" and "Start on Mac mini".
  A segment fills in `--accent`, in `--warn` while its step waits or after it failed, and all turn `--ok` once moved; a start with no count shows a moving stripe, held still under reduced motion.
  The bar is a `role="progressbar"` whose value text names the percentage, the step and the time left.
- A `--text-sm` line: "Started 2:14 PM" in `--fg-3` at the left, and at the right in `--fg-2` "About 3 h 10 min until your GM pauses", "Time left shows after a minute of copying", or "Waiting for Mac mini" in `--warn`; from the last copy on, "Started 2:14 PM · paused at 5:31 PM" beside "Paused 4 min so far".
- One row per step: its plan mark, its name, its count in mono `--fg-2`, and its time in mono at the right.
- The foot, in `--fg-3`: "Your GM keeps working until the last copy.
  The move pauses while either computer sleeps.", beside a ghost "Cancel the move" until the GM stops for the last copy.

When Mac mini goes out of reach before the last copy, the move waits rather than failing: its step turns `--warn`, and a `role="status"` line says the copy carries on where it stopped.
A move that fails or is cancelled heads the panel "The move to Mac mini stopped" with no percentage, shows the question again above it and says why, with Move now and Not now in the foot; a moved one says so at 100%, with how long it took.
When Mac mini stays out of reach after the last copy, a secondary "Start my GM here again" turns the actions into a warning in `--warn`, a primary "Start it here", and a ghost "Keep waiting", focused.
Nothing moves the GM by itself; only this click does.

**Keeping a copy.**
A computer whose Can run your GM is on keeps a live copy of the GM's record and never opens it itself.
Under that switch one `--text-sm --fg-2` line says where the copy stands: "Taking a full copy of your GM" with a mono percentage, "Copy in sync", "Copy catching up" with its count, or, out of reach, "Copy from 9:05"; "Update HeyGM there to keep a copy" is in `--warn`.
The ghost "Ready to take over" beside it opens an aside like the Ready list: "Could Mac mini take over your GM?" over what the copy is for, then one line per gap, the copy's own first, then each other copy it can or cannot reach.
A secrets gap that waits on the person carries a small ghost "Keep Secrets there", and a sign-ins gap the same buttons as the Ready list's.
Its actions are a ghost "Stop keeping a copy", which deletes the copy there, and a ghost "Close", focused.
Taking over is not offered here; this list only says how ready each computer is.

**Taking over.**
On a Mac or Windows PC that keeps a copy, while the computer that runs the GM is out of reach, Controlling (`RemoteControl.prompt.md`) adds a section labeled "Take over"; one whose Can control is off shows the section alone, centred in its window.
One `--fg-2` sentence says "This computer can run your GM and keeps a copy of its record, from 9:05.
It can take over while MacBook Pro is out of reach."
A box holds one row with a `warn` dot: "MacBook Pro is out of reach.", that it said it was going to sleep, or "HeyGM quit on MacBook Pro."
Under it, one mono line per other copy says when it is from, with a small `--warn` "may be newer" after one that held more changes.
A secondary "Take over" ends the row, disabled with a line saying to update HeyGM there first while that computer never said what taking over needs.
The click asks in place: "Run your GM on this computer instead?
It starts here from this copy, after Touch ID or your password."
(Windows Hello or the Windows password on a PC) and "If MacBook Pro comes back, it stops running your GM and keeps a copy instead.", with a ghost "Stay", focused, and a danger "Take over", which reads "Taking over..." while the GM starts.
Once it started, the window starts over as this computer's own GM.

**Two homes.**
When a second computer answers as the same GM after a takeover of its own, Controlling shows a box with a `danger` dot: "Mac Studio also says it runs your GM, after a takeover of its own." over a status line that this computer stays with MacBook Pro.
On the GM's own computer, a section labeled "Two GMs" stands above the list, one row with a `danger` dot: "Mac Studio also says it runs your GM, with this one's number." over "Merges, pushes and secret uses wait until you keep one.
The one you do not keep stops running your GM and keeps a copy of the other.", with a ghost "Keep Mac Studio" and a secondary "Keep this one".
A controlling window names both computers in the sentence and on the buttons.

**Stepped down.**
On a computer that ran the GM until a copy took over, Controlling adds a section labeled "Stepped down": one `--fg-2` sentence on which computer took over and from when its copy was, then a box with one row per feed line this computer saved after that copy, each with a `warn` dot, the task's title as the name, and the line and its time in mono under it.
With none, one row with an `ok` dot reads "Nothing: Mac Studio had everything this computer saved."
A last sentence says this computer keeps its own record of that time set aside.

**Another version.**
A computer connected on another version of HeyGM says so on a strip: "Has HeyGM 0.1.20, older than this computer's." or "Has HeyGM 0.1.31, newer than this computer's."; one too old to say its version reads "Has an older HeyGM than this computer."
While it still takes work its dot stays `ok`, and its status is its tasks or "idle".
One that takes no new work adds "It takes no new work until it is updated.", the strip and the dot turn `warn`, and the status reads "no new work" in `--warn`.
The strip's button is "Match", older or newer, since it brings that computer to whatever this computer runs; its accessible name is "Match Mac mini to this computer".
A computer that only its own person can update ends its line "Install the newer HeyGM on that computer." and has no Match.
The app updates it by itself as it connects and raises a card when it does not (`UpdateNudge.prompt.md`), so the row is not the only place it is said.
Which way Match takes, and what it says for a Linux package or a computer that runs from code, is in `docs/devices.md`, "Another version, and updating"; one too old to update from here opens the command panel instead.
Any address, check line or password an update asks for opens in an inset directly under that computer's row, `--bg-2` with a `--line-1` border and `--radius-m`, on that computer's page.
Out of reach, a row says nothing of its version: this computer cannot tell it.

**Each copy's version.**
When every copy on a device runs this computer's version, that is one mark at the end of the mono line, "HeyGM 0.8.4", and no sentence.
Otherwise a `--text-sm --fg-2` fact says each, the app first: "Its app has HeyGM 0.8.4, as this computer does.", or "Its app has HeyGM 0.8.3, older than this computer's.", then "Its work runs HeyGM 0.8.4, as this computer does."
A phone's app has versions of its own, never compared: "Its app has version 0.1.0 (212)."
An app behind this computer's turns the line into a strip in `--warn`, and a strip after it says each step as that app updates itself while nobody uses it there: "Its app updates to HeyGM 0.8.4 by itself: 40% downloaded.", "Its app has HeyGM 0.8.4 ready and starts again on it once nobody uses it there.", then "Its app starts again on HeyGM 0.8.4."
One that cannot, or that failed, says so in `--warn` with what to do there.
Where it can be hurried, the strip's button is "Update app", named "Update the app on Mac mini" for a screen reader.

**Restart HeyGM** (small secondary, named "Restart HeyGM on Mac mini" for a screen reader) sits on its own line under While it works, on a computer that runs work while a route reaches it and nothing settles it.
It asks nothing first, since its helpers' work is saved before it.
Restarting, the summary reads "Restarting HeyGM on Mac mini…", and the save's strip offers Restart later in place of Update later.

**Updating** starts with the summary "Updating HeyGM on Mac mini…", with no version line, no status and no Match or Remove until it is done.
While helpers' work there is saved first, the top strip reads "Saving work on Mac mini.
Waiting for website and docs to finish what is running.", with "Update later", which lets the update go before anything there is replaced.
After it, until each turn it paused has started again, a status line under the summary reads "Mac mini is resuming work the update paused."
The summary counts in place, at most once a second: "Mac mini is downloading HeyGM… 200.6 MB of 401.1 MB" (or "200.6 MB so far"), or "Sending HeyGM to Mac mini… 42.3 MB sent" when this computer sends its own copy, then "Starting HeyGM on Mac mini…".
It has no bar, percentage or time remaining, and a slow transfer that keeps moving is never called out of reach.
A stop says what stopped it and what changed there, such as "Updating HeyGM on Mac mini stopped at its 30-minute time limit." and "Nothing changed there.
Ask again.", and stays at the top of the page until the next action.
A finished send never means the app started: if the end is unknown, say it may already have updated and to check Devices first.

**The Network page.**
It holds the map, then one box with how other devices find this computer.
The map's bar reads "3 of 4 connected · 3 of 4 on Tailscale", the second part in `--warn` while any device is off, beside a "Map" and "List" switch; both draw the same devices as ordinary buttons, and pressing one opens that device's own page.
- Map is 480px high and centers the GM's console mark, with quiet wireframe devices at fixed seats around it: up to eight, then six, four or two as the page narrows, with "Previous", "1 of 2" and "Next" for more.
- A line's shape says contact: solid for connected, dots for an attempt, and a capped gap for out of reach.
  Its words sit on it in a small box, mono `--text-xs` on `--bg-0` with a `--line-1` border: "Connected" or "Signing in" in `--accent`, "Connecting" or "Out of reach" in `--fg-2`, "No Tailscale" in `--warn` with a `--warn` border.
  Words longer than the run between two tiles stand beside the line; a line that cannot use Tailscale is `--warn` at 1.75px whatever its shape.
- Tiles keep a picture and a name, with only a longer status under it, such as "Updating", "Connected · no new work" or "Reconnecting via SSH".
- A legend under the map shows each shape and the `--warn` line.
- List, where a map too narrow falls back, puts each line's words on the tile's status.

Under it, each way this computer is found is a row: a dot, a name, its address in mono, one plain line, and a mono state on the right.
"Preferred address" comes first when there is one, then "Local address", "Tailscale" and "Over the internet".
A way this computer has reads a green dot and "ready", or "1 computer" in `--accent` when a device reached it there; a way it lacks reads idle, with what gives it, and "off".
Over the internet is always off: "Never.
HeyGM does not open this computer to the internet.
A private network covers that."
A foot line says a link or command carries every way at once, over the small secondary buttons "Copy a link" and "Copy a command", which make one, copy it and open the panel at the top reading Copied.
On no network, one row "Address" says a link works only on this computer, and the copy buttons go.
A computer that keeps a copy shows its own saved addresses on its own page, labeled "Last reported for takeover", never as a live status.

**Addresses your devices gave.**
Under the ways, after a hairline, a home that a window gave an address shows that `--text-sm`, weight 600 label, one line on what they are for, then a row per address: an `ok` dot, the address in mono, "added by MacBook Air today 14:06" under it, and a small secondary "Remove" named "Remove 10.0.0.5:47623"; with none, nothing shows.

**A home's firewall.**
A Linux or Windows computer whose own firewall may keep devices out says so in one place, as one `--text-sm` line in `--warn` with the way to let them in under it, in a mono `--text-xs` box on `--bg-0`: "The firewall on this computer may keep your other computers out.
To let them in, run this once in a terminal:" over the one command for that firewall (`docs/devices.md`, "A home's firewall").
It stands in the open link or command panel for another computer while one is open, otherwise under the ways on the Network page.
A command for another user on this computer never takes it, and a Mac never shows it.

**Your GMs.**
Another GM holds the label `YOUR GMS`, the line "The window shows one at a time.
Switch at the top of the window, or here.", and one box with a row per GM this computer keeps: its own first, then each other in the order it was added.
A row is a dot, the computer's name, and a mono line: "Shown now", "On this computer", "Answers now", "Not answering from here", "Cannot control it" or "Checking…", joined by " · " with "This computer takes work for it" for the one whose work runs here.
The shown row keeps its full look and the one glowing dot; every other row is gray, its name `--fg-3` and its dot `--idle`, except a GM that does not answer from here, whose dot stays `--warn`.
Every row the window does not show has a small secondary "Switch", named "Switch to MacBook Pro", unless it cannot be controlled from here; every row that is another computer's has a small secondary "Leave", which asks in place as the Controlling row's does.
A row that can take over adds a `warn` dot, why, when this computer's copy is from, and a secondary "Take over", named "Take over from MacBook Pro", which asks in the row as Taking over does.
Under the box, "Add another GM" as a micro label stands beside "Paste its link" and "Join by its address" (`JoinAnotherMac.prompt.md`), aligned to the box's left edge with no hairline above.
A computer that keeps only one other computer's GM shows only Add another GM here, and `CONTROLLING` on the list.

**Asking the GM.**
Each card's button is the person's own click on the card; it opens this page and acts on arrival.
- "connect my MacBook Air so it can control you" yields "Connect your MacBook Air", with "Make a link here, then paste it into HeyGM on your MacBook Air." and "It works once, for ten minutes.
  Only your click can make it, so I never see it.", a primary "Make a link" and a ghost "Not now".
- "add my mini by a command" yields a card with "Make the command here, then run it once in Terminal on that computer.", and "Make the command".
- "remove the mini" yields "Remove Mac mini?", what stops and what comes back, "Only your click can remove it.", with a danger "Remove Mac mini" and a ghost "Keep it".
- The cards for another user and an address are in `AddAMac.prompt.md`.

The link, the command and the removal stay out of every card: a card carries only the button.

**Feed lines** say each change once, by the device's name: "MacBook Air joined.
It can control your GM and run its work.
Your GM's tasks and conversation stay on this computer.", "Mac mini found this computer again.
It runs work as before.", "MacBook Air left."
A switch changed in another computer's window adds where, such as "Changed on MacBook Air."
Never the words pair, grant, client, server, host, primary, machine, helper for a computer, runner, socket, port, key, pin, certificate or QR code (`copy/Vocabulary.prompt.md`); an address stays in mono where it is the thing itself.
