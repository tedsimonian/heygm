Finishing a computer's setup, from the computer where the GM lives (`src/shared/deviceSetup.ts`; `docs/devices.md`, "Finishing its setup").
A computer that runs work does nothing until it has sign-ins of its own and a project set to run on it.
So the moment one joins, the app raises one card of its own, from facts it holds - never from the GM's judgment - and keeps it in step until the computer is set up.
Signing in on it is `SignInOnAMac.prompt.md`; giving it a project `RunsOn.prompt.md`.

**The card** (chip "Attention", the app's own, like its GitHub sign-in card).
Title "Finish setting up Mac mini", or "Finish setting up Running as Builder" for another user on this computer; its mono meta line is the computer's label.
It opens with what the join found: "Mac mini joined with git and Claude Code.
It runs work once it has:" ("Running as Builder is set up with git and Claude Code." for a user; "with git, and no Claude Code yet." when the join did not find Claude Code).
Then one row per need, each a bold need over its state:
- "A subscription of its own" · "Sign in under Mac mini in Settings → AI and spending." open, or `signed in to Codex and Grok` done, as a `mark`;
- "Its own GitHub sign-in, to clone and push" · "Needed for a project that lives on GitHub.
  Sign in under Mac mini in Settings → Games and tools." open, or `signed in as octo` done;
- "A project that runs there", last and worded as optional: "Optional: Mac mini runs nothing until a project's Runs on names it, and that is fine." open, or `runs website and api` done.

Under the rows the muted line "Nothing from this computer's sign-ins goes there."
Once work connects and reports, the footer holds a button for each open row with a usable place in Settings, the first as the primary: "Add a subscription" opens AI accounts at the computer's group; "Sign in to GitHub on Mac mini" ("as Builder") opens Games and tools with that computer's GitHub sign-in started, its code to read under its row; "Choose a project" opens Your games, where each project's Runs on is.
A ghost "Not now" closes it.
Every button closes the card, as every card's does; the app raises it again, under the same card, as a need is met.

**How it moves.**
While its work is not connected, the card says why, the reason Devices gives or "It is not connected for work yet.", over "You can set up its sign-ins here once its work connects.", with only Not now.
While waiting for a first report, it says "Its work is connected.
It has not reported its sign-ins yet."
If the read did not answer, it says that the computer did not say what it is signed in to and may need this computer's version.
An open card changes when work disconnects or reconnects; an answered one stays closed across connection changes and returns only when a setup need or its offered action changes.
Once reported, a computer with no subscription option shown here gets "Add a sign-in on Mac mini." instead of a button to AI accounts.
Without a GitHub option, the row says "Needed for a project that lives on GitHub.
Mac mini does not offer GitHub sign-in here."
A subscription row is done once the computer reports any account, whatever its allowance read: a Claude login whose allowance that computer cannot read without macOS asking still counts.
The GitHub row is done once the computer reports a sign-in for GitHub, whatever its health; the project row once a project's Runs on names it.
The card revises only when a row moves - never on a reading that says the same again - so a row the person is already on does not come back.
Once every row is done it comes down by itself, and the feed says once "Mac mini is set up.
It runs website with its own sign-ins."
Not now takes it down for good: nothing raises it again for that computer, even after a restart, until it is removed and added again.
A computer taken off the list takes its card with it.
The backstop below speaks for a computer signed out again.
While no subscription answers the GM itself, a computer that joined from its own first launch sees that first launch's subscription step first: its card waits off the stack and goes up behind the welcome once one answers (`SetUpThere.prompt.md`, step 7).
One a command joined gets its card at once.

**The backstop.**
A task about to start on a computer with no sign-in at all waits, and the feed says "Mac mini has no sign-ins yet. website's next task waits until it has one."
(`RunsOn.prompt.md`); it starts by itself the moment that computer reports a sign-in, with "website's next task started on Mac mini."
A project that lives on GitHub set to run on a computer with no GitHub sign-in of its own raises "Sign in to GitHub on Mac mini" (`SignInOnAMac.prompt.md`, "GitHub on another device"), unless this card is up and already asks in its own row; a clone that computer's GitHub refuses holds the task the same way, and it starts by itself once the computer signs in.
Never the words credential, token, secret or keychain, and never device, helper or runner for the computer (`copy/Vocabulary.prompt.md`).
