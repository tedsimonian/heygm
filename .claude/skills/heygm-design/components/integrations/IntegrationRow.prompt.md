What the GM and its helpers reach outside the person's projects, one row per connection, signed in as the person (`docs/integrations.md`).
It stands in four places, all drawn by `IntegrationsTab` and its `part`:

| Place in Settings | `part` | What it holds |
| --- | --- | --- |
| Games and tools → Other connections | `links` | Where your projects live, then Connections with its game engine chips |
| Games and tools → Art and sound tools | `art` | One box for PixelLab, Tripo, ElevenLabs and their like |
| Games and tools → More options | `inbox` | The HeyGM command row, beside Private sites' Open button |
| Privacy and data → More options | `data` | The deletes of what was read outside |

```jsx
<IntegrationsTab part="links"/>
<IntegrationRow integration={{id:"mcp-notes",kind:"mcp",name:"Notes",runs:"npx -y @example/notes",runsAt:{kind:"program"},health:"ok",paused:false,actions:TOOLS}} open={false} busy={false} onToggle={toggle} onSignIn={signIn} onCheck={check} onPause={pause} onRemove={remove}/>
```

**The boxes.**
A box is `--bg-1` with a `--line-1` hairline at `--radius-m`; its head is padded 14 by `--space-4`, the name in `--text-md` weight 500 over one `--text-sm --fg-2` lead.
Each connection draws in exactly one box.
"Where your projects live" reads "Each computer clones and pushes with its own sign-in.
Its new commits carry the name and email set here.", and holds one group per computer, the GM's computer first, then each computer that runs work in the Devices order.
"Connections" reads "Everything else your GM and your helpers reach, from every computer.", and holds every other connection's row and its own chip foot.
Art and sound tools is one box with no head, since the page's own title names it.
With nothing connected, a box holds its name and its chips alone: the lead and a lone computer's name and line come with the first connection, and nothing says that nothing is there.

**A computer's group.**
A group's head is a `--line-1` hairline, the computer's name as a micro label (`--text-xs` weight 500, `--tracking-label`, uppercase, `--fg-3`) and one `--text-sm --fg-3` line: "The GM’s computer.
Your GM and your helpers on every computer reach GitHub through these sign-ins."
(naming each connected code host), or for another computer that a task that runs there uses only its own sign-ins.
The GM's computer's group holds its code-host rows (GitHub, GitHub Enterprise, GitLab, Bitbucket), each titled "GitHub · octo" over "clones and pushes · 2 actions"; another computer's rows are `components/devices/SignInOnAMac`'s.
GitLab and GitHub Enterprise draw one row per signed-in host, GitLab for gitlab.com and by address for a server.
Under each signed-in code-host row, and under its open actions, sits its Commits as row, on the same grid with no dot, no hairline and no hover: "Commits as" in `--text-sm --fg-2`, the value in mono `--text-xs --fg-3` ("Git’s settings on Mac mini", "Ada Example <ada@example.com>", or "Cannot read the saved name" in `--danger`), and a small ghost "Change".
Change opens the form under it as an aside: "Name", a mono "Email", a `--text-xs --fg-3` hint that new commits carry them and old ones keep theirs, then a small primary "Save", a secondary "Use Git’s settings" once a name is saved, and a ghost "Cancel"; the focus goes to Name on open, and Save, Cancel or Escape returns it to Change.
Each group's foot holds the chips for the hosts that computer can still add, GitHub's first, then GitLab's and Bitbucket's, with no computer in their words; codes and forms open under the foot (`components/projects/ForgeRow`), and a computer not yet reported shows its wait line and no chips.

**The row.**
A grid of the dot, the name, its words, any button, the ⋯ and the chevron, 14px apart, padded 9 by `--space-4`, at least 50 tall, a `--line-1` hairline above it and `--bg-2` on hover.
A `StatusDot` by the sign-in's health (`idle` while paused); the name at `--text-sm` weight 500; a `Badge` "signed in", or "connected" for an MCP server (outline "paused" while paused); and the mono `--text-xs --fg-3` line "as octo@example.com · 22 actions", "paused" first while paused.
A code host's sign-in names its account in its title instead.
What is wrong takes the badge's place in `--danger` mono words: "Sign in again.", "needs a sign-in again", "could not reach it", or an organization's block or hold.
Then any one small primary, then the row's `RowMenu` ⋯, and last, in its own 28px column at the row's end, a small chevron button that turns over when open.
The chevron is the row's keyboard stop, named "<name>, collapsed" or "<name>, expanded"; a press anywhere on the row outside its buttons opens and closes it too.
A row with no chevron, such as Commits as, keeps that column empty, so every ⋯ in a box lines up.
A line that explains the row sits directly below it even while collapsed, in `--text-sm --fg-3`, aligned with the name, such as "Renamed from “GitHub” to keep it distinct from your GitHub connection."
A refused sign-in carries one small primary "Sign in again".
A GitHub sign-in taken from GitHub CLI reads "clones and pushes · through GitHub CLI · 2 actions"; when GitHub CLI no longer holds one its `--danger` words read "Sign in to GitHub CLI again, then Check now." and the small primary is "Check now".
An MCP server's line reads where it runs, "runs on Mac mini · 3 actions" for a program and the host for an address ("mcp.notion.com · 3 actions"), never the command, which can hold a key's name or a path.

**Its menu.**
"Paused" as a switch (detail "Nobody reaches it until you resume it"; `RowMenu.prompt.md`, "Settings"), then "Use on" on every row but a code host's and the inbox's; behind a separator "Sign in again" on a server that signs in, "Check now", and "Edit command" on a local server; behind another "Sign out and remove", or "Remove" for a server, in danger.
Use on is an AI account's item (`components/core/ProjectsPicker.prompt.md`): its detail reads "All projects" or the count of projects, and "Couldn't be read.
Choose again" while the app cannot read the saved setting; pressing it opens the projects picker in place under the row, and Save, Cancel or Escape puts the focus back where it was.
A row on Selected projects carries the picker's quiet tag after its health words ("2 projects", naming them on rest); a row on All projects carries none.
When a connection is added for a service that already has one, its picker opens once under the new row, and it stays on All projects unless the person saves.
Edit command opens a prefilled mono Runs input in place and focuses it, with a quiet explanation of what happens to keys and approvals, a primary Save and a ghost Cancel; a refusal stays by the input, and closing returns focus to the ⋯.

**Its actions.**
Open, the row is followed by its actions, indented to the name, each at least 32 tall: its label in `--text-sm --fg-1`, an outline `Badge` with what it does ("reads", "changes", "sends"), its rule as a quiet mono button, and a `Switch` whose name is "<label> on".
The rule reads "Asks you" or "Always allowed", a press moves between them, and a switched-off action reads "Off"; where the place asks by itself, Always allowed reads "Google asks", and one line over the actions says so.
A destructive action wears a danger Badge "Destructive", and one that costs money a warn Badge "Costs credits", whose rule follows the limit for paid jobs and only ever asks.
Actions of one effect stand under one group line, "Reads", "Changes" or "Sends" at weight 500 with its count, a chevron that folds it and one rule button that sets them all but the destructive and paid ones; "Mixed: 2 of 5 allowed" says when they differ, and Sends can only be set to Asks you together.
A group of one draws as that action, and past 40 actions the groups start folded.
"Find an action" stands over them whenever a group holds several, and never changes what a press sets.
A place kept by Always allow here is a row under its action with a ghost "Remove"; open tasks' yeses and yeses from directions follow in their own quiet lists.
After the actions come what it can tell, on the same grid: the label ("A resource changed") and an outline `Badge` "tells", with no rule and no switch.
An MCP server's whole command draws last in mono `--text-xs --fg-3`, wrapping anywhere.
A kind that signs in with keys follows with its keys, indented the same: the `--text-xs --fg-3` head "Keys", then each key's label with "Kept on this computer" in mono `--fg-3` or "Not entered" in `--danger`, and under it one write-only mono password `Input` ("Paste it here") beside a small primary "Save" ("Replace" once kept) and, once kept, a small ghost "Remove".
The field starts empty every time and never shows a kept value; one `--text-xs --fg-3` line closes the keys, "It stays on this computer.
Your GM and your helpers use it but never see it."

**The chips.**
Connections' foot is a row of `.gm-connect-chip` pills: the kinds not yet connected, such as Google and MCP server, then Notion, Linear and Atlassian (`MCP_SIGN_IN_PICKS`), Slack, X and Discord.
Under them a second row, led by the `--text-xs --fg-3` words "Game tools", holds the engines and Blender; the art and sound tools' chips stand on their own page with no lead.
A chip stays after its first account, because another press adds another one, which asks for its own name first.
A pick that only needs a sign-in opens its form filled in and connects at once; a tool that needs a folder or a key opens the form for the person to finish, with one line on what to have ready.

**The add form.**
"MCP server" opens it under the chips in the aside box: "Name", a mono "Runs" with a small secondary "Choose folder" where a folder goes in it, the `--text-sm --fg-3` hint "A program and its arguments, started on this computer when someone uses it, or the server's https address.
Put a path with spaces in quotes.", a masked "Key" for a tool that takes one, one `--danger` `--text-sm` status line for why it could not connect, and a small primary "Connect" ("Connecting…"; disabled until the fields hold words) beside a ghost "Cancel".
A ghost disclosure "Use an app of your own" holds the return address with Copy, an App ID and an App secret, for a server that lets no app register itself.
Connect opens the new row on the tools the server listed.
When the server asks for a sign-in, the form gives way to its wait: "Finish signing in to <name> in your browser." and the page's host, then a small secondary "Open the page again", which takes the focus, beside a ghost "Cancel"; the row opens once the browser is back, and a cancel keeps no row.
Slack, X and Discord each open a setup in the same place, with a title, one lead, numbered steps, a secondary button to the service's own page, their fields, one quiet line on where the secret stays, and a primary Connect.
Where GitHub CLI is installed, GitHub's aside closes, below a `--line-1` hairline, with one `--text-sm --fg-3` line, "If your organization blocks apps like HeyGM, use the GitHub sign-in that GitHub CLI already holds on this computer.", and a small ghost "Use GitHub CLI"; nothing is asked of GitHub CLI before that click.

**Google's notice.**
Before Google's page opens, the notice takes the aside's place, whichever chip, row or card started it, and nothing is asked of Google until it is accepted.
It reads, top to bottom: the title "Before you connect Google" in `--text-sm` weight 500 `--fg-1`; one `--text-sm --fg-2` lead; three groups, "What HeyGM uses", "Where it goes" and "Messages written to mislead", each under a `--text-xs --fg-3` head; one `--text-sm --fg-3` closing line; then a small primary "Accept and continue to Google" beside a ghost "Cancel".
Each group is a list of `--text-sm --fg-2` items, an item's name first in `--fg-1` weight 500 ("Gmail", "Calendar", "Drive", "Your AI provider").
A `--line-1` hairline at `--radius-m` with `--space-3` by `--space-4` padding frames it, so the focus ring follows that frame, and it keeps a reading measure of 72 characters.
The notice takes the focus when it opens, labelled by its title; Cancel closes it with nothing asked and puts the focus back on what opened it.
The words are `INTEGRATION_NOTICES` in `src/shared/integrations.ts`; the notice never closes by itself.

**Google's setup.**
Google signs in only as the person's own Google client, so with none kept, or one Google refused, the setup opens first, in the notice's place and frame.
It reads: the title "Set up your own Google connection"; one line when Google refused the client; one lead; two numbered `--text-sm --fg-2` steps, the first with a short bulleted list and a small secondary "Open Google's page", the second a drop target with a 1px dashed `--line-2` border and `--radius-m` corners that lights `--accent` over `--accent-dim` while a file is over it, holding the `--fg-3` words "Drop the client file here", the masked "Client file" field and a small secondary "Choose file"; a `--danger` line for a refused file; one `--fg-3` line saying the secret stays in Secrets; then a small primary "Keep and sign in", disabled until the field holds words, beside a ghost "Cancel".
A row's client state takes the place of its health words, as a `--text-xs` mono state with one line under the row saying why and what to do, and its one small next step: "Your Google client stopped" in `--danger` with "Set up again", "Stops <date>" in `--warn`, "Mark your client for agents" with "Open Google Cloud", or "Turn on Calendar" in `--warn` with "Turn on in Google Cloud".
After a step on Google's page the row checks again when the window takes the focus, its primary reading "Checking…", and one polite line names what came back on.
On a computer that controls a GM elsewhere, a sign-in the browser could not return adds one line and a mono Input (placeholder "paste the address") beside a small primary "Send to <computer>", disabled until the field holds words.

**The HeyGM command.**
One setting row, no box and no chip: "HeyGM command" over "Lets your own programs and AI agents on this computer read and answer your cards as you.", with a `Switch` named "HeyGM command on", off until the person turns it on.
Switched off after it was on, one `--text-xs --fg-3` note says "Off.
The saved notes stay, and the command answers with an error until you turn it on."
On, a note says what a helper and a note may never do, then the command's line in mono `--text-xs` on `--bg-2` with a `--line-1` border at `--radius-s`, wrapping anywhere, beside a small secondary "Copy" with its "Copied" status; a note on how to run it; the short name's link with a small secondary "Link it" only where it can be made; a note on setting up the person's own agents; and last, in `--text-sm --fg-2`, whether a rule tells the GM of a note.
That last line never says the GM is told when it is not.
The words are `INBOX_WORDS` in `src/shared/integrations.ts`.

**Private sites.**
The sites on an office, home or VPN network that task browsers may open (`docs/task-browser.md`, "Private sites"), a page of its own with one box that holds the whole list.
Once a site is listed the box opens with "The list applies on all your computers."
Each site is one row, padded 9 by `--space-4`, at least 46 tall, a `--line-1` hairline above it: the name in mono `--text-sm --fg-1`, ellipsized, and a small secondary "Remove", which acts at once with no confirmation; a suffix's row adds "and every name under it" in `--font-ui` `--fg-3`.
The foot is one chip with a plus, "Site", and pressing it opens the add form in the chip's place and focuses the field: the label "Private site", a mono `Input` (placeholder "wiki.corp.example") at 420 wide, the hint "A name, or a suffix such as .corp.example.com for every name under it.", then a small primary "Add", disabled until the field holds words, beside a ghost "Cancel".
Add or Enter adds the site, closes the form and puts the focus back on the chip; Cancel or Escape closes it with nothing added and puts the focus back the same way.
A refused name keeps the form open with its words, and its reason takes the hint's place in `--danger` until the words change.
The app's Allow card lands here: the box comes into view and takes the focus, and the site it names is listed.
The page is empty where the build keeps no task browsers.
The words are `PRIVATE_SITES_WORDS` in `src/shared/privateSites.ts`.

**The deletes.**
One setting row for each kind of outside words the build keeps, "Delete Google content" and "Delete X content", whose danger "Delete" asks in the box that waits for typed words (`../core/AgreeDialog.prompt.md`) and whose answer takes the description's place.
They show whether or not the service is connected, since removing it deletes none of what was read, and are absent where the build keeps no such content; the words are `SAVED_OUTSIDE_DATA_WORDS` in `src/shared/savedOutsideData.ts`.
While the inbox is kept, "Delete HeyGM Inbox notes" follows in the same shape, its small ghost "Delete" turning danger once armed.

**Landing.**
A card's sign-in scrolls the row in its computer's group into view, or that group's foot for a host with no row yet, and marks it with `--accent-dim` and a 2px `--accent` leading edge that stops short of the box's corners, as every landed Settings row is marked.
Your games holds no sign-in: every sign-in where projects live is in Other connections.
A project's page lists, read only, the connections limited by Use on that its work may reach (`components/projects/ProjectPage.prompt.md`); the setting changes only from the connection's row.
