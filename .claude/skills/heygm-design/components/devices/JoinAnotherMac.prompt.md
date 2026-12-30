Joining the GM on another computer from this app: instead of connecting an AI here, this computer joins Your devices on a computer the person already has.
It then controls that GM, and can run work it is given (`DevicesTab.prompt.md`).
The first launch opens it, and so does Settings → Devices, Another GM.
```jsx
<JoinAnotherMac followStatus={followStatus} cards />                              // the first launch's page: the ways in as choice cards
<JoinAnotherMac followStatus={followStatus} opens="paste" />                      // the aside, waiting for a link
<JoinAnotherMac followStatus={followStatus} opens="address" address="sam@studio" /> // the aside, joining by its address
<JoinAnotherMac followStatus={followStatus} another />                            // Settings: one more GM, keeping the others
```
**The chip.**
On the first launch, "I already run somewhere" opens a page of its own (readme, "The first launch") with the ways in as choice cards, each a name and one line, reached with Tab:
- "Set up from your GM’s computer", only on a computer that can be added by its address, so never on a Windows PC.
- "Paste its link", "You make it there, in Settings → Devices, or by asking your GM."
- "Join by its address", "For a computer you already sign in to with SSH."

Elsewhere the same ways are chips with a plus mark beside a micro label: `YOUR GM IS ON ANOTHER COMPUTER`, or in Settings `ADD ANOTHER GM`, which leaves out Set up from your GM's computer.
It is not an AI: it never appears in the list of AIs.
Another computer's commands end at "Paste its link", which opens the paste aside directly, and its setup's "Connect to it instead" opens "Join by its address" with that address; Cancel leaves the ways in.
Beside a GM started outside this window, Paste its link and Join by its address are disabled, with one `--text-sm --fg-2` line under them: "A GM started outside this window runs here.
Stop it first to join another computer from this window."

Every step below is in the stage's sign-in aside, framed `--line-1`, `--radius-m`, `--bg-1`: a head at `--text-base --fg-1` weight 500, `--text-sm --fg-2` lines, and small buttons.
The aside takes the place of the ways in, and Cancel returns to them.

**Set up from your GM's computer.**
Its head is "Add this computer from your GM’s computer", over "There, choose + A computer in Settings → Devices, or ask your GM, and type this address.
It then keeps this computer updated and reaches it by itself."
This computer's address follows in a mono box with a small secondary "Copy": the user HeyGM runs as at this computer's private network address, such as `sam@100.86.12.40`, with "Its private network address, such as Tailscale’s, reaches it wherever both computers are on it."
Under it, "On the same network only:" with its local name, `sam@Sams-Mac-mini.local`, and its own "Copy".
With no private network address, the box holds the local name alone; the boxes follow this computer's addresses while the aside is open.
With no address yet, one line says "Could not find this computer’s address yet.
Check that it is on a network; HeyGM looks again in a moment."
Then one line says whether Remote Login is on here (on Linux, its SSH server): an `ok` dot and "Remote Login is on here.", or a `warn` dot and "Remote Login is off here.
Turn it on, then add this computer.", with a small secondary "Open Sharing settings" on a Mac.
While it is on, the check line the other computer's question shows follows in mono on `--accent-dim`, under "When it adds this computer at sam@100.86.12.40, your GM’s computer asks you to compare this line."
"Waiting for your GM’s computer to add this one.
This window then opens your GM by itself." closes the aside, over a ghost "Cancel".
Focus lands on the first Copy.

**Following along.**
Once the GM's computer adds this one by its address, this window becomes a view of that GM without a relaunch, while nobody has done anything here yet.
A computer already set up stays as it is, and the wait line says instead "Something is already set up here, so this window keeps its own GM once your GM’s computer adds this one.
Then join it with Paste its link or Join by its address."
A window beside a GM started outside it says that it stays beside that one.

**Paste.**
"Paste the link from HeyGM on your other computer" over "You make it there, in Settings → Devices, or by asking your GM.", a mono `Input` with the placeholder "heygm://join?…", a small primary "Continue", disabled while the field is empty, and a ghost "Cancel".
Text that is not a link from HeyGM reads, with a `warn` dot: "That is not a link from HeyGM.
Copy it again on your other computer."
A link joins only by being pasted here: nothing on either computer opens one from a web page or a document.

**By its address.**
"Join by its address" over "Type your user name there, then @, then the computer's name.
Not sure about the port?
Leave it empty.
Remote Login must be on there."
(on Linux, "SSH must be on there, so I can sign in.
On a Mac it is called Remote Login.").
A mono `Input` with the placeholder "you@studio", beside it the narrow mono "Port" field from the address form in Settings (`DevicesTab.prompt.md`, "Add a computer"), a small primary "Continue", disabled while the address is empty, and a ghost "Cancel".
While it works, the aside reads "Reaching sam@studio with your SSH key…" over "This takes a moment.", with no spinner; while it lets HeyGM's own key in, "Letting HeyGM's own key in on sam@studio…".

When computers on this network are heard, a "Your account" field stands above the list, prefilled with this computer's own user name, with "Type your account, then pick your computer to fill its address."
Then the rows of `AddAMac.prompt.md`, "Nearby": ↓ from either field reaches the first row, and a click or Enter fills the address as "account@that computer", empties the port and puts the caret in the address.

The first time, the aside asks the check line, and where that computer takes a password, the password once (`AddAMac.prompt.md`), with "Continue" as the password's button; Cancel on either returns to the address.
Then that computer's open HeyGM makes a one-use link, which is never shown, and the aside asks Confirm below, naming the computer the typed address names (`studio` for `sam@studio`).

Each stop is one line with a `warn` dot under the field, which keeps the address:
- HeyGM is closed there: "HeyGM is not open on sam@studio.
  Open it there, then try again."
  On the welcome screen it reads "HeyGM is not open on sam@studio.
  Open it there and ask again, or set it up from here." with a small secondary "Set it up from here" under it, which opens Another computer's setup with that address in its field (`SetUpThere.prompt.md`).
- it cannot make a link: too old, controlling another computer itself, this computer's own address, or missing a program; each says what to do instead.
- Remote Login off, no answer, or a refused key: Add a computer's own two lines, joined in one, with no offer to run a command there.

**Confirm.**
Pairing asks the person once before this computer sends anything.
The aside reads "Your GM stays on the computer at `192.168.1.20`.
Control it from here?", the address in mono as the link names it; a link that also names a private network address adds ", or on your private network" before the question.
Then "This computer shows your GM.
Its cards, tasks and conversation stay on that computer." and, for one that can run work, "It can also take work you give it, with sign-ins of its own."
Last, "To keep your GM on this computer instead, cancel and set it up here.", or on a computer that keeps other GMs, "Your other GMs stay.
Switch between them at the top of the window."
A small primary "Control it from here" has the focus, beside a ghost "Cancel".
A link made with Can control your GM off asks instead "This link lets this computer take work for the GM on the computer at `192.168.1.20`.
It cannot control it." over "It runs only the projects you give it, with sign-ins of its own.", with a small primary "Take work for it" and a ghost "Cancel".
While it dials: "Reaching the computer at `192.168.1.20`…" over "This takes a moment.", with no spinner.

**Refused.**
The head reads "This computer did not join", then one line with a `warn` dot, a small primary "Paste another link" ("Try again" when it joined by its address) and a ghost "Cancel":
- used: "That link was used already.
  Make a new one on your other computer."
- expired: "That link expired.
  A link lasts ten minutes; make a new one on your other computer."
- unreachable: "Could not reach `192.168.1.20`.
  Both computers need the same network, or the same private network."
- another computer answered: "Something answered at `192.168.1.20`, but not the computer that made this link.
  Nothing was sent to it."
- a link that only takes work, on a computer that only controls: "That link only takes work, and this computer only controls your GM.
  Make a link there with Can control your GM on."

**Joined.**
The window starts over as that computer's GM (`RemoteControl.prompt.md`), and that computer's feed says "MacBook Air joined.
It can control your GM and run its work.
Your GM's tasks and conversation stay on this computer."
After Leave or a Remove, the first launch returns with one `--text-sm --fg-3` line under the chips, "This computer left MacBook Pro." or "MacBook Pro removed this computer.
Paste a new link to come back."
