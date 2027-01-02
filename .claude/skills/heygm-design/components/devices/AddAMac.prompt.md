Adding a computer that can run work, and running as another user on this computer, from Settings → Devices, Add a computer (`DevicesTab.prompt.md`).
Every way adds the same kind of device; a computer the person sits at joins by pasting a link at HeyGM's first launch (`JoinAnotherMac.prompt.md`).
Its address is the default way: this computer then keeps it updated and reaches it by itself, so nobody goes back to it after setup.
The link and the command stay one click away for a computer that cannot turn Remote Login on: the link when the person is at that computer or it is a Windows PC, the command when they can type in Terminal there.
Pairing's rules - one use, ten minutes, the person's own click, and a yes on the joining side before anything is sent - are the app's `docs/devices.md`.
A Mac or a Linux computer adds either, with an x64 or ARM64 chip on Linux.
The examples name the computer where the GM lives "MacBook Pro", the added computer "Mac mini", its address `sam@mini.local` and the other user "Builder"; the app always uses the real names.
The code is `src/renderer/src/settings/DevicesAdd.tsx`; its words are in `src/shared/remoteLogin.ts` and, for Terminal, `src/core/workMode/words.ts`.

**What it can do.**
The form opens with a "What it can do" group above the address field, the link and the command, in the same `gm-device-abilities` fieldset a device's row uses: "Can control your GM", "HeyGM open there shows your GM and its cards.", and "Can take work", "New tasks can start there.", each with its switch, both on.
Turning off the only switch still on turns the other on, so the form never adds a computer that can do nothing.
Under them a `--text-sm --fg-2` line says "Can run your GM is set later, on its row."
Whatever the switches say holds for the address, the link and the command alike, and a link made with one switch off says so wherever it is pasted or run.
Asked for a computer that only takes work, the GM offers "Add your Mac mini to only take work", and for one that only controls "Add your MacBook Air to only control your GM", each with "Open the form here with only that switch on, then add it by its address, a link or a command.", a ghost "Not now" and a primary "Open the form".
Its feed line says the switch that is off, "Mac mini joined.
It takes work only and cannot control your GM.", and a computer that only controls gets no setup card.

**By its address.**
"add my mini at sam@mini.local" yields one decision from the GM, "Add the computer at sam@mini.local": "Your GM stays on this computer, and the computer at sam@mini.local runs work for it.
Once it is added, I can move your GM there instead.", "I set it up over SSH, with your own SSH key.
Nothing needs to be open on it." and "Only your click can add a computer, so I ask first.", with a ghost "Not now" and a primary "Add it".
An address with no account name adds a paragraph that says which user name it signs in with.
The card says SSH, never macOS's Remote Login, since the computer added is often a Linux server.
Asked to add a computer without saying how, the GM offers every way on one card and recommends the address; asked for the address way with no address, it offers "Add a computer by its address", whose "Open the form" opens the address form.
The address is the one thing the person supplies, with a port beside it only when its SSH server listens on another one than 22; that address is then written `ssh://sam@mini.local:2222`.
An alias from their own SSH settings works; the app reads no SSH settings.

While it works, a row stands in the list with an `idle` dot, from the press on: the address as its name until the computer says its own, and the mono line "a computer · sam@mini.local".
Its summary reads "Checking sam@mini.local…", "Reaching sam@mini.local with your SSH key…", "Preparing HeyGM for Mac mini…", "Sending HeyGM to Mac mini… 42.3 MB sent", then "Starting HeyGM on Mac mini…"; the form says the same line above its field while it holds that address, with Add it disabled.
The count is what was sent so far, in the words a file's size takes on a chip, and moves about once a second; nothing knows the copy's size before its end, so never show a percentage, a share of a total, a bar that fills or a time left.
The feed says each stage in the same words, with the count rewriting its own line, then "Mac mini joined your devices.
It has git and Claude Code, and no sign-ins yet."

A refusal is two lines, what happened and what to do, never a card: two feed lines with `warn` dots, and the same two in `--warn` above the address field, which keeps the address.
For example, "Could not sign in to sam@mini.local.
Your SSH key is locked with a passphrase." and "Unlock it once in Terminal, then ask again."
The second line always names one thing the person can do, and says "Nothing changed there." where that is so.
One that answered all along is never said to be out of reach.
Every refusal and its words are in `docs/devices.md`, "Refusals".
Add it then reads "Try again" and runs the same add; Cancel closes the form and changes nothing; success closes it too.
A refusal of an update, a removal or a changed address stands at the top of the page.
A note about later follows the joined line: "Mac mini starts running work the next time sam logs in there." when nobody is logged in there, or two warning lines when its background work could not be set up.
A line only an administrator can run there stands in mono, on its own.
Once added, that computer's work reaches this computer only through this computer's own SSH connection (`DevicesTab.prompt.md`, "Reached over your SSH").

**The check line.**
Before anything is sent to a computer this one has not checked, the aside asks "Is this sam@mini.local?" over "Compare this line with the one that computer shows.", with the line in mono on `--accent-dim` with `--radius-s`, a small primary "This is the computer" and a ghost "Cancel", which holds the focus so Enter never says yes.
Cancel keeps the address and sends nothing.
The yes is remembered in HeyGM's own list, so a later add of that address does not ask again.
HeyGM never trusts a computer on first sight.

**Nearby.**
While the address form is open, the computers on this network that announce Remote Login stand under the field, so the person can pick one instead of knowing its address.
This computer only listens for what they announce; it never tries the addresses around it.
A micro label `ON THIS NETWORK` stands over one row per computer: its own name in `--text-sm --fg-1`, drawn as text, in a column of its own, then the address it fills in, in mono `--text-xs --fg-3`, "sam@Sams-Mac-mini.local", with the person's own user name before the `@`.
A computer already on the list adds "on your list" on the right, in mono `--fg-3`; it can still be picked.
This computer is never a row.
A row's hover is `--bg-2` on `--radius-s`.
Picking one, by a click or Enter, fills the field and puts the caret there with the user name selected, so typing replaces it.
The list is one Tab stop: ↑ and ↓ move between rows, Home and End to its ends, ↓ in the field goes to the list and ↑ from its first row back to the field.
While no computer answered, one `--text-sm --fg-2` line says "Looking for computers on this network with Remote Login on…", and on a Linux computer "Looking for computers on this network that announce SSH…".
When macOS has not let HeyGM use the local network, it says so in `--warn`, never on a guess: "macOS has not let HeyGM look for computers on this network." over where to allow it, and that typing an address still works.

**The password, once.**
A computer that lets the person's SSH key in never asks for a password.
When it did not, and it takes one, the aside asks after the check line: "sam@mini.local did not let your SSH key in." over "HeyGM can let its own key in with that user's password.
It uses the password once and keeps none of it.", then a password `Input` whose name and placeholder are "sam's password on that computer", holding the focus, a small primary "Add it" and a ghost "Cancel".
Add it empties the field: the password goes on that one try and is kept nowhere, not in the feed, a log or a saved file.
The summary and the feed say "Letting HeyGM's own key in on sam@mini.local", then the steps above.
A wrong one shows "sam@mini.local did not take that password." and "Nothing was kept.
Check it, then try again." in `--warn` above the empty field, which holds the focus again.
An Ubuntu computer whose package needs installing asks in the same shape, "HeyGM will install itself on sam@box.", or on an update "HeyGM will update itself on sam@box.", with the button "Update"; both say "It uses that account's password once, and keeps none of it."

**Another GM's Mac.**
A user there may run work for another GM that is gone for good.
Add it asks once, before anything is sent there: "sam@mini.local runs work for another GM." over "If that GM is gone for good, adding Mac mini leaves it: HeyGM removes what it set up there for that one, with its sign-ins." and "Work that never merged stays there.
If that GM still answers, nothing changes."
Its buttons are a small danger "Leave it and add" and a ghost "Cancel", which holds the focus.
No card asks it: the GM's card opens this page, which asks the same question.
After it the steps are the usual ones, and the feed adds "Mac mini left the other GM it ran work for."

**Updating and removing a computer added by its address.**
"update HeyGM on the mini" yields one decision from the GM, "Update HeyGM on Mac mini", which says how HeyGM gets there and "Its running work stops for a moment and goes on after.", with a ghost "Not now" and a primary "Update it".
The click opens that computer's page, whose row counts as `DevicesTab.prompt.md`, "Updating", describes, and the feed ends with "Mac mini runs this computer's version of HeyGM now."
Remove now, on one out of reach, also removes what HeyGM set up there over Remote Login: the feed says that it is removing it, then "Removed what HeyGM set up on Mac mini.", or that it could not and "It removes it itself the next time it is back."
When nothing of your GM's is there, it says "Mac mini had nothing of your GM's to remove."

**Updating any other computer.**
A computer added by a command, and running as another user on this computer, update over your network, with nothing to set up there.
Match does it on a row that says the computer has another version, and the GM offers the same card as above.
It downloads this computer's published version itself, or this computer sends its own copy, and either is counted the same way.
When it cannot download it, the feed says so in one line, "Mac mini could not download HeyGM, so this computer is sending its copy."
When it does not come back, two warning lines take the last line's place: "Mac mini has not come back after the update." and "Check that it is awake.
If it stays out of reach, remove it, then add it again."
One too old to update from here gets the card "Its version of HeyGM is too old to update from here, so it needs a new command." with a primary "Make the command"; the command finds this computer again and gets its version.
Out of reach, it offers no card: the GM says it cannot tell that computer's version now.
Refusals are two lines, as above.

**By a command.**
For a computer with no screen, or one this computer cannot reach over Remote Login.
The command is the thing itself, in mono, and the app shows it only in its panel; it carries the link inside it.
The person runs it once in Terminal there, as the user who should run the work.
Terminal asks before anything is written or sent:
```
HeyGM on MacBook Pro asks to add this computer, as the user sam.
It runs only the projects you give it, with sign-ins of its own.
Type yes to agree:
```
Any answer but yes prints "Nothing changed on this computer."
After yes:
```
Getting HeyGM from MacBook Pro… done.
Joined. This computer runs work for MacBook Pro now, whenever sam is logged in.
Open HeyGM here any time to control it from this computer, with no new link.
```
When it downloads the published version instead, the count rewrites one line in place about once a second, "Downloading HeyGM… 200.6 MB of 401.1 MB", never a percentage or a time left.
A download that fails says so on a line of its own and gets this computer's copy instead.
A stop is two or three plain lines: what happened, the one thing to do, and "Nothing changed on this computer." where that is so, such as "That command was used already.
Make a new one on MacBook Pro."
A line for the person to run stands alone, in full.
The words in Terminal follow the vocabulary like any other surface.
What the command does on each system is in `docs/devices.md`, "Joining by a command".

**Finding this computer again.**
A computer added by a command keeps the address its command named, so when MacBook Pro's address changes, Mac mini is out of reach until it hears the new one.
The way back is the same as the way in: make a new command and run it once on Mac mini, as the same user, or add it at its address, with nothing run there.
Mac mini stays the same computer on the list, so its projects, its sign-ins and its unmerged work stay as they were, and no second row stands in the list.
Terminal then shows:
```
Found MacBook Pro at 192.168.1.30. This computer runs its work as before, whenever sam is logged in.
```
Added at its address, its own row reads "Checking sam@mini.local…", "Reaching sam@mini.local with your SSH key…", then "Telling Mac mini where this computer is now…", with no status and no Remove.
The panel and the feed read "Mac mini found this computer again.
It runs work as before.", with no hint to give it a project.
A command from another GM asks before it leaves one that does not answer: "This user runs work for MacBook Pro, which does not answer.", "Joining leaves it: HeyGM removes what it set up here for MacBook Pro, with its sign-ins." and "Work that never merged stays on this computer."
Another user on this computer, and a computer added by its address, are never stranded so.

**Running as another user on this computer.**
For work that runs apart from the person: it runs as another user of this computer, with sign-ins of its own, and does not control your GM.
It does not keep the person's files private, and every place that offers it or shows it says so, in the words of that system:
- on a Mac, "Like every user on this computer, it can read files in your home folder, outside private folders such as Desktop and Documents.";
- on Linux, "Like every user on this computer, it can read the files your home folder lets other users read.";
- on Windows, "Windows keeps your user folder from it, unless it is an administrator, who can open it."

The person makes that user in the system's settings first; the app never makes a user of this computer or asks for an administrator password for one.
"run work as another user on this computer" yields one decision from the GM, "Run work as another user on this computer": "Its work then runs as that user, with sign-ins of its own, and cannot control your GM.", what that user can read, and "Make the user in System Settings first.
Then make the command here, and run it once as that user.", with a ghost "Not now" and a primary "Make the command".
The command runs HeyGM straight from this computer's app, with no download; on Windows it is one line for PowerShell, and that user installs HeyGM first.
The person logs in as that user, runs it in Terminal, and switches back:
```
HeyGM on this computer asks the user builder to run its work.
Builder only runs work and cannot control your GM.
Like every user on this computer, it can read files in your home folder, outside private folders such as Desktop and Documents.
Type yes to agree: yes
Joined. Builder runs work for HeyGM on this computer now.
It runs whenever Builder is logged in, even in the background. You can switch back.
```
It runs work only while that user is logged in.
In every list it is "Running as Builder", and its label reads `RUNNING AS BUILDER`.

**Opening HeyGM later** on a computer added by its address or a command controls the GM on MacBook Pro with no new link: that computer is already on the list.
Never the words helper for a computer, runner, agent, daemon, service, install, provision, machine, node or host for any of this (`copy/Vocabulary.prompt.md`); installing HeyGM itself is the one use of install.
