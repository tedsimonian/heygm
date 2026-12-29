Signing in on another computer, or as another user on this computer, from the computer where the GM lives.
Each device that runs work signs in to its own AI accounts and project hosts.
Nothing from this computer's sign-ins is sent there, and a task that runs there uses only that device's sign-ins.
The code is `src/renderer/src/settings/DeviceSignIns.tsx`, `AccountGroup.tsx`, `DeviceForgeRows.tsx` and `src/renderer/src/accounts/SignInStep.tsx`.

**AI accounts, by computer.**
Settings → AI and spending, "AI accounts" lists this computer's own accounts alone until a device runs work.
Then the list shows one computer at a time: one box whose top edge is a tab strip (`components/core/TabStrip.prompt.md`), this computer first by its name, then each computer by name in Devices order (`Mac mini`, `Running as Builder`).
The as-of time and Refresh stay above the box and read every computer.
It opens on this computer's tab and keeps the pick while Settings stays open; every other panel stays drawn underneath, so a sign-in step, a rename or a refusal waits there across a switch.
A tab carries a `--warn` dot while a row there needs a sign-in or its computer is out of reach, connecting or updating.
Each added computer's panel opens, above a hairline, with one `--text-sm --fg-2` line: "Its own sign-ins.
A task that runs on Mac mini uses only these."
("as Builder" for a user), and its away note under it in mono `--text-xs --fg-3`.
Under it stand the same account rows as this computer's: the providers' order, then age, with the same menu, and a refused change's words under its row; the allowance is read on that device and shown here.
A Claude row whose allowance that device cannot read without macOS asking says why, with no Retry: "HeyGM can't read this allowance there: macOS asks before it may read your sign-in, and nobody may be at that screen to answer."
An empty group holds one `--fg-3` line, "No sign-ins yet."
Each group's foot is a primary "Add an AI", which opens the list "Which AI do you use?"
(`components/core/ConnectChips.prompt.md`); a group with no account shows the list at once.
Its choices start the sign-in on that device; a custom API opens the same form as here, titled "Add a custom API on Mac mini", whose words name that device in place of this computer.
A choice that device cannot take yet stays disabled with why, such as "install Claude Code there first" or "update HeyGM there first".

**The sign-in, in the aside.**
The flow runs on that device and is drawn here by the one sign-in step every computer's group uses (`SignInStep`), under the row that started it or under the foot for a new account, headed "Sign in to Codex on Mac mini" ("as Builder" for a user).
- a code to read, for Grok and GitHub: the code step this computer uses, "Enter this code on github.com:", the code in a mono `--bg-3` chip with wide tracking, the address it is entered at with "Copy address", a primary "Copy code and open github.com", and "Open the link in your browser here and enter this code.
  Mac mini finishes the sign-in itself."; once the code runs out, "The code expired." with a small secondary "Get a new code".
- the address the browser ends on, for a sign-in that sends the browser back to the computer it opens on (Codex, OpenRouter): that page waits on Mac mini, so it cannot be reached from here.
  "Open the link in your browser here and sign in.
  Your browser then ends on a page that cannot be reached.
  Copy that page's address and paste it here.", a secondary "Open the link", a mono password `Input` "paste the address", and a primary "Send to Mac mini", disabled while the box is empty.
  For another user on this computer the sign-in usually finishes by itself, and the words say so.
- a code to paste back, for Claude, whose page shows one: "Open the link in your browser here and sign in.
  Then paste the code it shows.", with the same controls and "paste the code".
- a key: "Paste an OpenRouter API key for Mac mini.", with "paste your key".

Under a box that takes typing, a mono `--text-xs --fg-3` line says "It goes to Mac mini once.
This computer keeps no copy."
What the person types goes to that device once and is kept nowhere on this computer: not in Settings, a card, a thread, a feed line or a conversation.
When it is done the row joins the group, and the feed says "Mac mini is signed in to Codex."
A Claude login already on that computer is used as it is, and nothing is asked.

**Disconnect**, in a row's menu, signs that device out, and the feed says "Mac mini is signed out of Codex."
For Claude the line says what became of that computer's own login: "HeyGM signed Mac mini out of the Claude login it made.", or "HeyGM stopped using Mac mini's Claude login.
It stays, since HeyGM did not make it."; one it could not sign out is a warning.

**From a card.**
"sign in to codex on the mini" yields one decision from the GM, "Sign in to Codex on Mac mini": "Mac mini signs in to Codex with a sign-in of its own.
Nothing from this computer's sign-in goes there." and "Sign in opens Settings, where it starts under Mac mini.", with a ghost "Not now" and a primary "Sign in".
The click is the person's own on the card, and it opens AI accounts with that sign-in started.
The GM never sees a code or a key, and no card holds a box to type one into.

**When a sign-in there lapses.**
A lost sign-in, a refusal or a spent allowance on Mac mini is Mac mini's fact alone: this computer's own sign-ins keep serving its GM and helpers, and their rows here change nothing.
A lost sign-in raises the usual card, "A provider needs sign in", which says on which computer, and its "Sign in" lands on that account's row in Mac mini's group.
The task waits, and goes on by itself once Mac mini is signed in again or its allowance resets, when the card comes down.
Only the task that met it raises the card; another waits with a feed line, "website's next task waits for Mac mini's own Claude sign-in."
A reply under a held task's card is kept, and its waiting line names where: "Saved, not sent yet: Claude needs you to sign in again on Mac mini.
Sign in from Settings, under AI and spending, and it goes to" the helper's name.

**Landing on a row.**
Every card that asks to sign in to a model account opens AI accounts on that computer's tab and that account's row, or on its group's foot for a new account: scrolled into view, marked with the `--accent-dim` tint and a 2px `--accent` edge on its leading side, with focus on its sign-in action.
The mark stays until focus or a press leaves the row.
While Mac mini is away, one line under the row says "Mac mini is out of reach.
Signing in starts when it is back."
(or "is reconnecting") beside a small ghost "Cancel"; the sign-in starts once when it is back, while Settings stays open.
A refused start puts Mac mini's words under the row.

**GitHub on another device.**
Settings → Games and tools, "Other connections" holds the box "Where your projects live", which draws each device that runs work as its own group after the GM's computer's: its name as a micro label over the same "Its own sign-ins." line (`components/integrations/IntegrationRow.prompt.md`).
A signed-in host is a row, "GitHub · octo" over the mono line "clones and pushes", with a `RowMenu` whose "Sign out" is in the danger tone, and its "Commits as" row under it.
A host not signed in reads "GitHub" over "not signed in to GitHub", with a secondary "Sign in", whose code to read opens in the aside under it; away, reconnecting and updating words follow on that line.
Your games holds no sign-in, this computer's or a device's.
Where that device has GitHub CLI, the aside adds, below a `--line-1` hairline, one `--text-sm --fg-3` line that offers the sign-in GitHub CLI already holds on Mac mini, and a small secondary "Use GitHub CLI"; its row then reads "clones and pushes · through GitHub CLI".
The GM's computer's own GitHub connection is the one pull requests are opened, checked and merged with.
The group's foot holds a `HostChip` per kind of server that device signs in to, "GitHub Enterprise" and "GitLab", whose spoken names add "on Mac mini"; a chip opens the same key form, or GitLab's browser setup, as this computer's own, its words naming that device.
When a project is set to run on a device with no GitHub sign-in, or its clone is refused for want of one, the app raises its own card, "Sign in to GitHub on Mac mini": "website runs on Mac mini now.
Mac mini needs its own GitHub sign-in to clone it and push." and "Its next task waits for it.
This computer's GitHub sign-in is not sent there.", with one primary "Sign in to GitHub on Mac mini" that opens Other connections with that sign-in started.
While the device's setup card is up (`FinishSetup.prompt.md`), its own GitHub row asks instead and no second card goes up.
The card comes down, and the task starts, the moment the device reports its GitHub sign-in.

**Before the first report.**
Until a computer has said what it is signed in to, AI accounts shows its tab with the same reason as Settings → Devices when known, rather than "No sign-ins yet.", and the same "Fix it" where that computer's window can try again.
Other connections shows an inactive row with the reason and no sign-in button.
Never the words credential, token, secret or keychain for what the person types (`copy/Vocabulary.prompt.md`).
