The app while it controls the GM on another computer: the same studio, cards, Activity, Tasks and conversation, served by that computer (`docs/view.md`).
This computer runs no GM of its own and keeps no record, unless it keeps several GMs (below, "Several GMs").
It signs in only to run work it is given, and those sign-ins are managed on the computer where the GM lives (`SignInOnAMac.prompt.md`).
The examples name the computer that holds the GM "MacBook Pro"; the app always uses that computer's own name.
The line is `RemoteControlLineView` and the pill `ViewPill` (`src/renderer/src/devices/RemoteControl.tsx`).

**The top line.**
At the left of the window's top bar, across from the Settings button: a `StatusDot` and the computer's name at `--text-base --fg-1` weight 500, with a state after it at `--text-sm --fg-2` only while the window is not simply live.
The dot is a Tab stop whose label, on rest and focus, says what the short line leaves out: "Controlling MacBook Pro", or "MacBook Pro is out of reach"; it carries the whole name when the line cuts it.
Under it Home is the ordinary one: the studio, the cards, the side place with Chat, Activity and Tasks, task records, and the message box.
A file given to the message box, a reply or a task's Helper tab becomes a chip and goes to MacBook Pro with the message, as it would there.
On a computer that only controls, a file past the 25 MB budget is refused with "A message takes up to 25 MB of files together." and is never typed as a path, because MacBook Pro cannot open a file on this computer.
Against an older HeyGM on MacBook Pro the message box says "Only pictures and text files can go to MacBook Pro.
Other files were not added."
The person's panels show here as they do there; dictation and its key are this computer's own.
Observe stays on the computer that holds the GM.
The update notice at the top bar's right shows MacBook Pro's update, in the same tray as an update of this computer, and this computer's own step only while it needs the person.

**Settings** shows every page of MacBook Pro's, read and changed there, but Observe, beside what is this computer's own: its look, its keys, dictation and which lists it keeps open.
Look and sound opens with "Set on this computer only.
MacBook Pro keeps its own."
Privacy and data → Keys and sign-ins is MacBook Pro's, at the same bar as there (`../secrets/SecretsTab.prompt.md`).
Devices opens with the micro label `CONTROLLING`, the line "What you do here happens on MacBook Pro.
Its Secrets and voice stay there.", and one row in the Devices list's shape: a `StatusDot`, the name, the mono line "joined today 14:06 · 192.168.1.20", and a small secondary "Leave".
Under it is MacBook Pro's own Devices page: its computers and phones, its ways to add one, and each computer's Update and Remove, read and changed there.
This computer's own built-in Tailscale belongs to this computer, not to the link, so it never stands under `CONTROLLING`: it is on this computer's own page in that list, titled "Tailscale on this computer", which stands alone while MacBook Pro is out of reach (`DevicesTab.prompt.md`, "Built-in Tailscale on a row").
Every sentence MacBook Pro says of itself as "this computer" names MacBook Pro instead, and its own page says "Your GM lives there".
Its line about running as another user ends "Like every user on MacBook Pro, it can read the files your home folder lets other users read.", the sentence that holds on each system, since this computer does not know MacBook Pro's.

**A card button that opens Settings.**
A card's button whose click opens a place in Settings, such as Sign in, Open settings, Make a link or Update it, is sent and opens that place here, doing what it asks on arrival.
While changes are off, these buttons are marked off like the rest.

**A GM on an older version.**
Where MacBook Pro is too old to answer what this window asks, a Settings page shows the one line "Update HeyGM on MacBook Pro to do this from here." in place of its rows, over MacBook Pro's update row where it can be updated from here, and a card's button that opens Settings stays in its place, sends nothing and says the same.
This computer's own look and keys, and GM and helpers → Automatic jobs, are unchanged; Devices keeps its `CONTROLLING` row and Leave, and shows the same line under it in place of MacBook Pro's list, so this computer's Tailscale, which lives on its page in that list, waits for the update too.

**A helper's request to take over its browser.**
A task's browser shows its page here as on MacBook Pro, so a request card's button that hands it to the person - `Open browser and sign in`, `Sign in myself`, `Open browser and pay` - works from here: the card is answered on both computers and the browser view opens here, its pictures sent from MacBook Pro, with Take control and the person's typing going back to the page there.
`Use my aurora.example sign-in` needs no one at the page, so it works from here too: the browser on MacBook Pro opens the page in that computer's kept profile, signed in, and goes back to its helper, the card is answered on both computers, and the browser view opens here.
Only while HeyGM on MacBook Pro is too old to send its pictures does the take-over button stay enabled and in its place with a click that sends nothing; its `note` says before the click, on rest, and the card's inline line says after it: "Update HeyGM on MacBook Pro to show this task's browser here."
`Leave waiting` works from here as before.
The view's words name MacBook Pro where they would say this computer: `Your aurora.example sign-in stays on MacBook Pro. Later tasks:`, `kept on MacBook Pro`, and the rule question starts from the site's rule on MacBook Pro.
While changes are off, the view's Take control, Return control, Stop browser, Open again, Back, Forward, Reload, other pages' tabs and a card's project-page button are marked off like every other card button, their `note` the same reason, and the page takes no input, the line under it saying why.
The card's door, `Open browser`, and the record's `Open` show the task browser's view with its live page, as on MacBook Pro; while HeyGM there is too old they show its stopped shape (`../cards/TaskBrowser.prompt.md`): "Update HeyGM on MacBook Pro to show this task's browser here." over "Until then, only a window on MacBook Pro can show it.", with no page and no Open again.

**Leave.**
Leave turns the row into one question in place: "Leave MacBook Pro?
This computer stops controlling it and running its work." over "Its unmerged work goes to MacBook Pro first." when it runs work, and "To control it again, make a new link there.", with a ghost "Stay" (focused) beside a danger "Leave".
While MacBook Pro is out of reach the second line reads "MacBook Pro is out of reach, so it lists this computer until you remove it there."
Leaving returns this app to its own first launch (`JoinAnotherMac.prompt.md`), and MacBook Pro's feed says "MacBook Air left." when it can.

**Reach at another address.**
While MacBook Pro is out of reach, a small secondary "Reach MacBook Pro at another address" sits 12 px under the `CONTROLLING` row; a window that reaches it only through its SSH has no such button.
A window whose **Can control your GM** is off has no such button either, because MacBook Pro refuses its hello at every address.
It opens a box in the row's shape below the row: the label "Address of MacBook Pro" at `--text-sm`, the line "A host alone is dialed at port 47623.
This computer keeps the address only if MacBook Pro answers there with its own key." at `--text-sm --fg-2`, then one row of a mono `Input` (placeholder "host or host:port", focused), a primary small "Try it" (pending "Trying...") and a ghost small "Cancel".
Enter tries it; Escape and Cancel close the box and give the button its focus back.
A refusal shows as one `--text-sm` line in `--warn` (`role="alert"`) above the field, and the field stays open: "Another computer answered at 10.0.0.5:47623, not MacBook Pro.
Nothing was kept.", "Nothing answered at 10.0.0.5:47623.
Nothing was kept." or "That is not an address.
Type a host, such as 192.168.1.20, or host:port."
A Try it that fails before anything could answer shows the settings error line (`SettingError`, `--danger`) under that line, and the field stays open: "Could not try that address.
Please try again."
An answer closes the box and leaves one `--text-sm --fg-2` line (`role="status"`) under the row in place of the button: "MacBook Pro answered at 10.0.0.5:47623 with its own key.
This computer reaches it there now."

**Several GMs.**
A desktop keeps several GMs and shows one at a time; every GM shows with this computer's own look.
With one kept, the top line is the one above.
With more than one, the line is a button, the switcher: the line it would show, then a 12 px chevron at `--fg-2`, with no frame, a `--radius-s` hover wash and the focus ring.
For this computer's own GM the line is an `ok` dot, named "Your GM on Mac mini", and this computer's name at `--text-base --fg-1` weight 500; for another, the top line with its contact, its dot no Tab stop inside the switcher.
Its name for a screen reader is "Switch GM, showing MacBook Pro", and its tooltip "Switch GM ⌘I".
A press or ⌘I opens a `MenuPanel` in place, 4 px under the line and at least 240 px wide, named "Your GMs":
- each GM by its computer's name, the shown one checked, with a `--text-sm --fg-2` line under it: "Shown now", "On this computer" for this computer's own, "Answers now", "Not answering from here", "Cannot control it" for one whose Can control your GM is off for this computer, which stays in the list but cannot be picked, followed, while its computer is out of reach and its work runs here, by an item "Take over from MacBook Pro" with the line "MacBook Pro is out of reach." that opens its row in Settings → Devices → Another GM with Take over's question asked (until MacBook Pro said what taking over needs, the item carries the never-told line instead and cannot be picked), or "Checking…" while its link dials;
- a separator, then "Add another GM" and "Manage GMs", which open Settings → Devices → More options → Another GM, its ways to add one focused for the first.

Focus lands on the shown one; the arrows walk the items, Return or Space picks, and Escape closes the menu and returns focus to the line.
Picking another starts the window over on it, as joining does; picking the shown one only closes the menu.
A switch that was refused says why under that GM in the menu.
Command search lists each as "Show your GM on MacBook Pro" under the group "GMs", the shown one marked off with "It is shown now".
Every GM not shown, this computer's own included, posts its new cards as notifications under its own Notifications switch, with the window in front too, each with its GM's name as the subtitle; a click shows that GM and opens the card.
The window never switches by itself.

**A computer that cannot control.**
While Can control your GM is off for this computer on MacBook Pro's list, the window shows no cards of that GM; the one pill reads "This computer takes work for your GM on MacBook Pro.
It cannot control it.
To control it from here, turn on Can control your GM for this computer in Settings → Devices on MacBook Pro.", and the top line "MacBook Pro cannot be controlled from here".
Its work keeps running, and the window opens again by itself once the switch is back on.
HeyGM opened there while the switch is off opens as its own app, with the same words in a strip under the input; once the switch is back on, the strip reads "This computer can control your GM on MacBook Pro again." with a secondary Control it from here, which switches the window with no new link.

**Live, catching up or out of reach.**
The top line says how fresh what this window shows is.
Live: an `ok` dot and "MacBook Pro" alone, once every change there is shown here.
Catching up: a `ring` dot and "MacBook Pro · catching up" while the changes it missed arrive or it reads everything again; it turns live only once they are shown.
Catching up changes nothing that is refused: changes are on, and words typed while MacBook Pro was out of reach stay in the input.

**Out of reach.**
When contact is lost the dot turns `warn` and the top line reads "MacBook Pro is out of reach · since 14:32", the time in mono being the last moment this computer heard from it, with its day, "since Nov 11 14:32", when that was not today.
One line stands centered under the top bar, a pill (`--bg-1`, `--line-2`, `--radius-pill`, `--text-sm --fg-1`, a `warn` dot) that says why:
- lost contact: "Changes are off until MacBook Pro is back.
  It may be asleep, or on another network."
- HeyGM quit there: "HeyGM is closed on MacBook Pro.
  Changes are off until it opens again."
- a newer HeyGM there: the top line ends "· read only", with no "since", because news keeps arriving; the pill reads "MacBook Pro has a newer HeyGM.
  Update HeyGM on this computer to make changes."
- a version apart, while MacBook Pro still hears words (`messages-while-reading`, `docs/view.md` "Read only"): the pill reads "MacBook Pro has a newer HeyGM.
  Your GM still hears your messages, and buttons come back once HeyGM on this computer is updated.", or "MacBook Pro has an older HeyGM.
  Your GM still hears your messages, and buttons come back once HeyGM there is updated." when MacBook Pro is the older side.
  The input sends words alone, as the person's message; a message with pictures or files stays in the box with one `--text-sm --fg-2` line above it, "Only words can go until HeyGM is updated.
  Remove the pictures and files to send this."

Everything stays readable as it was.
Card buttons are marked off (`../core/Button.prompt.md`): still Tab stops, dimmed, whose description is "Changes are off until MacBook Pro is back", shown on rest as their `note` unless the pill already shows that sentence whole.
The input keeps taking words; except where MacBook Pro still hears words, sending refuses at once with one `--text-sm --fg-2` line above it, "Not sent.
Your words stay here until MacBook Pro is back.", and nothing is queued or sent later.
When contact returns the dot turns `ok`, this computer catches up, and the pill reads "MacBook Pro is back.
This computer caught up." with an `ok` dot, then fades over `--dur-slow` after about 2.6 s (an opacity cut under reduced motion).

**Updating MacBook Pro from here** (`HomeUpdateRow`, `docs/view.md`).
Every other computer follows the GM's computer's version, so Settings → Basics → Version and updates leads with the row "HeyGM on MacBook Pro", an accent `Badge` "GM" after its name, the version it runs, and one `--text-sm` line on where its update stands, such as "Version 0.8.20 is available.
Checked 3h ago."
On its title line stand Check for updates, a small ghost beside an update and secondary alone, and a small primary Update MacBook Pro.
The line reads `--warn` when a check or a restart did not come through, `--danger` when the update failed, and `--fg-3` while MacBook Pro is out of reach, when nothing is offered.
Update arms the row in place rather than opening a dialog: the line becomes "Update MacBook Pro to 0.8.20?", a `--text-sm --fg-2` list under it says how many running tasks finish first, how many background jobs stop, which computers follow and that it cannot be undone from here, a closed "What stops" names them, and Not now (ghost) and Update MacBook Pro (primary, focused) stand at the foot's right.
While it saves the control is Update later (secondary); while MacBook Pro restarts the row reads "Restarting MacBook Pro." and offers nothing.
Under a `--line-1` rule, the micro label "Computers that follow MacBook Pro" heads one row for each: a 6 px dot, its name (this one with an outline badge "This computer"), its version in mono, its step, and one small button where it needs one.
Update channel stands under the row and is MacBook Pro's.
On MacBook Pro the update notice opens by itself and says "Mac mini asked for this update."
(`../core/UpdatePanel.prompt.md`).

Never the words home, server, host, offline, connection, socket or sync; the computer is named by its own name (`copy/Vocabulary.prompt.md`).
