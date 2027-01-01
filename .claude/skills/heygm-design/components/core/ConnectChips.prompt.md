The list of AIs and its sign-in aside: how an account joins, wherever the list sits, on the first launch's "Which AI do you use?" page or in the place **Add an AI** opens in Settings → AI and spending → AI accounts (`src/renderer/src/accounts/ConnectChips.tsx`, `SignInStep.tsx`).
```jsx
<ProviderChips providers={PROVIDERS} accounts={[]} busyProviderId={null} variant="stage" onConnect={connect}/>
<ProviderChips providers={PROVIDERS} accounts={ACCOUNTS} busyProviderId="openai-codex" variant="foot" onConnect={connect}/>
```

**The rows.**
Rows, not chips: each AI is one full-width button, at least 52px high, `--bg-1` with a 2px `--line-1` line and `--radius-m`, its name at `--text-base` weight 600 and at most one short note at the end in `--text-sm --fg-2`; hover lifts to `--bg-3`.
The first four show, in the order most people have them (Claude, Codex, Grok, Copilot); **Show more**, a ghost button at the foot, brings the rest in catalog order, Custom API and Codex CLI's install, and Show fewer puts them away.
The first four stand in one column; the whole list takes two where there is room, and a list of five or fewer shows whole.
No row is filled: the page's one filled button is elsewhere, or there is none.
An AI whose program is missing says "Installs Claude Code first", and the press installs it (`Blocks.prompt.md`).
A provider whose accounts can only run helpers says "helpers only", and one that already has an account says "Add another account".
A row in flight reads "Connecting..." and is off.
The join of a GM on another computer has its own page, never a group in this list (`../devices/JoinAnotherMac`).

**A row that cannot be pressed.**
It stays a Tab stop, marked off rather than disabled at half opacity, and its reason shows on rest, the pointer's or the keyboard's focus, and is its description (`readme.md`, "Facts shown on rest").
When the reason is a program the person installs from a page ("install Antigravity CLI first"), a text link in `--accent` stands under the row, its own Tab stop, and opens that page in the browser ("Install Antigravity CLI"); the row never holds the link.
A provider that is switched off keeps its row in its catalog place, marked off the same way with a short note, its sentence on rest, and no install link.
A provider kept to one account on its program's own sign-in (`oneAccount`, Antigravity) is off once its row is there, its reason naming that sign-in and the computer ("Antigravity uses Antigravity CLI's sign-in on this computer").
On another computer that keeps one login for a program, that program's row is off too, with a `one sign-in per computer` note; its reason names the account the sign-in holds and how to change it, never the client.

**Connected accounts.**
On the `stage` a connected account shows in its row's place, because nothing else there lists it: a 7px dot in `--ok`, the provider in `--fg-1` weight 500 and the account label.
When it cannot answer yet the dot is hollow, a mono note follows the label ("not signed in", "install Claude Code first"), and its sentence shows on rest; the account is a Tab stop, so the stage says why the gate is still up.
On the `foot` the accounts are rows above, and a connected provider's row offers another account.

**The aside.**
Sign-in is the provider's own flow, and the aside renders it under whatever started it, one step and one filled button at a time.
On the stage the aside is framed (`--line-1`, `--radius-m`, `--bg-1`, 560px); inside the page's list box it sits flush.
- **Two ways in:** "How do you want to connect OpenRouter?" with a primary small Button "Sign in with your browser", a secondary "API key" and a ghost Cancel; a provider with one way in goes at once.
  Codex asks the same way, with "Sign in with a device code" as the secondary, so no provider's inner words show.
- **Terms to read first** (Antigravity on a Google AI plan): the title in `--fg-1` weight 500, its sentences as `--text-sm` `--fg-2` lines, its links as small text links that open in the browser, then a primary small Button that starts the sign-in beside a ghost "Not now"; nothing runs until the primary is pressed.
- **A browser page:** one `--text-sm` line, the full sign-in address in a selectable, scrollable mono box (`.fm-sign-in-url`), and small secondary Buttons "Open the sign-in page" and "Copy address", with an inline "Address copied."; when no browser opened, a `--danger` `role="alert"` line says so.
- **A device code:** one `--text-sm` line with the code in a mono `--bg-3` chip with wide tracking.
- **A key:** a mono password Input with a primary Submit, under a line saying where the key comes from.

Never the word "harness".

**Custom API.**
The last row, behind Show more, never a renamed built-in provider; on another computer that has an older HeyGM it stays disabled with "update HeyGM there first".
It opens a focus-contained dialog, closed by Escape, in the same look everywhere (`CustomApiDialog`): at most 600px wide, `--bg-2`, `--line-1`, `--radius-m`, `--shadow-2`, `--space-4` padding, scrolling within the window, over `--bg-0` at 80%; focus goes back to the row on close.
The full destination and any fingerprint use the mono face and wrap, never cut short, since the person approves them.
A key stays masked and is never shown again.
Each risk has a checkbox of its own, off by default: an address exception, plain HTTP, an organization's certificate.
Fetch from server lists the server's models in a dashed box above the model lines, each a mono pill reading "+ id", "✓ id" with an `--accent` border once added (pressing it again removes the line), or disabled with "· Not a chat model".
Above the pills sits one wrapping row: a search Input "Filter models", a mono `--text-xs` `--fg-3` count ("12 of 41") and a small secondary Button "Add N shown", which reads "All shown are added" and is disabled when nothing shown is left to add.
Unknown allowance, usage and price are said as unknown, never as zero.
What the form asks, checks and sends is `docs/custom-api.md`'s.

**Logos.**
On the chips of Settings → Games and tools → Other connections a service's own logo takes the plus's place, 14 px, where its owner's published rules let a product name its integration with it: GitHub and GitHub Enterprise, Bitbucket, and Atlassian (`src/renderer/src/accounts/BrandMark.tsx`; `docs/integrations.md`, "Logos on the connect chips").
Every other service keeps the plus, never a look-alike or a letter in a tile.
A logo is its owner's file in the colors that owner names, one color to a mark, and no theme tints it; its name always stands beside it.
