The list of AIs and its sign-in aside: how an account joins, wherever the list sits - the first launch's "Which AI do you use?" page, or the place Settings' **Add an AI** opens.
```jsx
<ConnectChips providers={PROVIDERS} accounts={[]} variant="stage" onConnect={connect}/>
<ConnectChips providers={PROVIDERS} accounts={ACCOUNTS} busyProviderId="openai-codex" variant="foot" onConnect={connect}/>
```
Rows, not chips: each AI is one full-width button, at least 52px high, `--bg-1` with a 2px `--line-1` line, its name at `--text-base` weight 600 and at most one short note at the end in `--text-sm --fg-2`; hover lifts to `--bg-3`.
The first four show, in the order most people have them (Claude, Codex, Grok, Copilot); **Show more**, a ghost button at the foot, brings the rest in catalog order, Custom API and Codex CLI's install, and Show fewer puts them away.
The first four stand in one column; the whole list takes two where there is room, and a list of five or fewer shows whole.
No row is filled: the page's one filled button is elsewhere, or there is none.
An AI whose program is missing says "Installs Claude Code first", and the press installs it (`Blocks`, below).
A provider whose accounts can only run helpers says "helpers only", from the catalog's roles.
The join of a GM on another computer has its own page, never a group in this list (`components/devices/JoinAnotherMac.prompt.md`).
A row in flight reads "Connecting..." and is off; Antigravity and Claude rows stay live on the first mate's computer and on a computer that runs work whose rows name which login each uses (`antigravityLogin` / `claudeLogin`), since each account signs in to a folder of its own; each is off only on an older computer that runs work whose rows name no login once its login is connected, with a `one sign-in per computer` note while its reason on rest names the account that sign-in holds and says to sign in to another in a terminal there, never naming the client.
A row that cannot be pressed for a reason (nothing on this computer runs it, or that login) stays a Tab stop, marked off rather than disabled at half opacity, and its reason shows on rest, the pointer's or the keyboard's focus, and is its description (readme, "Facts shown on rest").
When the reason is a program the person installs from a page (Antigravity with no Antigravity CLI: "install Antigravity CLI first"), a text link at the chip's size in `--accent` follows the chip, its own Tab stop, and opens that page in the browser ("Install Antigravity CLI"); the row never holds the link.
A provider HeyGM has turned off for now (Antigravity today) keeps its row in its catalog place, marked off the same way, with a mono `coming soon` note and the sentence saying it is off for now and to use another subscription on rest; there is no install link, the computer's own sentence stands on another computer's row, and its saved accounts drop out of the rows above while it is off.
On the `stage` a connected account (one that cannot answer yet, or the gate would be down) shows above the list as a `StatusDot`-toned dot, the provider in `--fg-1` weight 500 and the account label, because nothing else on the stage lists it - and when that account cannot answer yet, the dot is the hollow `ring` tone and a mono note follows the label, its sentence on rest (the account is a Tab stop, and the sentence is its description), so the stage says why the gate is still up: the provider's own note when nothing can run it on this computer (Claude with no Claude Code: "install Claude Code first"), else "not signed in" for a login that is not signed in yet; on the `foot` the accounts are rows above and a connected provider's row offers another account.
Sign-in is the provider's own flow and the aside renders it under whatever started it.
A provider that signs in either way asks first, in the same aside and the same shape as a select - "How do you want to connect OpenRouter?" with two small Buttons, a primary "Sign in with your browser" and a secondary "API key", plus a ghost Cancel - and a provider with one way in goes at once.
A provider whose terms need saying first (Antigravity on a Google AI plan) shows them in the same aside before anything starts: its title in `--fg-1` weight 500, its sentences as `--text-sm` `--fg-2` lines, its links (Google's terms, Google's FAQ) as small text links that open in the browser, then a primary small Button that starts the sign-in ("Sign in with Google") beside a ghost "Not now" that closes the aside; nothing runs until the primary is pressed.
Pressing it first shows a progress line in the aside ("Checking whether Antigravity on this computer is already signed in..."); a program already signed in adds the row with no browser page or code field, its sub line naming the plan tier the program reported, and any other answer goes on to the browser link and the code field as before.
A provider kept to one account on its program's own sign-in (`oneAccount`, Antigravity as every build ships it) keeps its row live until a row is there, here or on a computer that runs work; then the row is off, its reason naming that sign-in and the computer ("Antigravity uses Antigravity CLI's sign-in on this computer"), and the row's RowMenu offers no other Google account and no Make active.
Only with its several-account path on does that row's RowMenu offer "Sign in with another Google account", an action with a detail line saying it signs into the row's own folder, which skips the check.
Then the flow itself: Pi's select as a row of small secondary Buttons plus a ghost Cancel, where Codex's two ways in take the app's own words, "How do you want to connect Codex?" over a primary "Sign in with your browser" and a secondary "Sign in with a device code", so a view has one filled button and no provider's inner words; a browser bounce as one `--text-sm` line, a `--danger` `role="alert"` no-browser notice when the opener fails (pointing to Sign in with a device code only when the flow offered it), the full sign-in address in a selectable scrollable mono `--text-xs` `--bg-3` box with a `--line-1` hairline border (`.fm-sign-in-url`), and a row of small secondary Buttons ("Open the sign-in page" and "Copy address", with an inline "Address copied." status); a device code as one `--text-sm` line with the code in a mono `--bg-3` chip with wide tracking; a key as a mono password Input with a primary Submit.
On the stage the aside is framed (`--line-1`, `--radius-m`, `--bg-1`, 560px); inside the tab's list box it sits flush.
Never the word "harness".

Custom API is the last row, behind Show more, never a renamed built-in provider.
On a computer that runs work the same row ends the list while that computer is in reach, and stays disabled with "update HeyGM there first" until that computer speaks the orders.
Both entry points open the same connection form, arranged from password Input, labeled select, small Buttons and fieldsets.
Because its explicit destination, model limits and independent approvals do not fit the first-setup caption band, use a focus-contained, Escape-closeable window aside: 560px maximum width, `--bg-1`, `--line-1`, `--radius-m`, `--space-4` padding, scrolling within the viewport rather than through the composer.
The surrounding window uses `--bg-0` at 80% and `--blur-overlay`; restore focus to the launching row on close.
Connection facts and fingerprint text use the mono face and wrap, never truncate the approved full destination.
A key stays masked and clears on preparation/cancel.
Separate checkbox labels approve the destination, local HTTP, public CA fingerprints, and optional server-retention defaults.
Saving paused makes no requests; a billable synthetic check and explicit first mate or model-board placement are distinct actions.
Fetch from server lists the server's models in a dashed box above the model lines, each a mono pill reading "+ id", "✓ id" with an `--accent` border once added (pressing it again removes the line), or disabled with "· Not a chat model".
Above the pills sits one wrapping row: a search Input "Filter models" that narrows them by any part of the ID, ignoring case, a mono `--text-xs` `--fg-3` count ("12 of 41") and a small secondary Button "Add N shown", which reads "All shown are added" and is disabled when nothing shown is left to add.
The account row uses the existing rename, Pause/Resume and Disconnect actions.
Disconnect asks once with its work-stopping and local-only consequences.
Checked is not selected; unknown allowance, usage and price are not zero.

**Logos.**
On the chips of Settings -> Integrations a service's own logo takes the plus's place, 14 px, where its owner's published rules let a product name its integration with it: GitHub and GitHub Enterprise, Bitbucket, and Atlassian today (`src/renderer/src/accounts/BrandMark.tsx`; the app's `docs/integrations.md`, "Logos on the connect chips").
Every other service keeps the plus, never a look-alike or a letter in a tile.
A logo is its owner's file in the colors that owner names, one color to a mark, and no theme tints it; its name always stands beside it.
