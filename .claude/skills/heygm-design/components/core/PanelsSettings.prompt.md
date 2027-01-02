Settings → Look and sound → **Keep a list open**: which lists stand beside the studio, and which panels the side place offers (`src/renderer/src/settings/KeepListRows.tsx`, `PanelsTab.tsx`).
Arrange panels in command search opens it with More options open.

**The page.**
Four `SettingRow`s, each with a `Switch` at its end: **All work** ("Every job stays in view beside your studio."), **What just happened** ("Each step your GM and helpers take, as it happens."), **Show finished work as cards** ("Off, finished work waits quietly in Finished.
Questions always open as cards.") and **Your panels** ("Panels your GM built or you added.").
More options holds the list of every panel, below.

**The list.**
One intro line at `--text-sm` / `--fg-3`: "These panels open on the right of your studio.
Switch off the ones you do not want there."
Then one box, `--bg-1` with a `--line-1` hairline and `--radius-m`, its rows parted by hairlines, one row for each panel.
Nothing in it drags, since the side place shows its panels as tabs.

**A row.**
40 px high, `--space-2` by `--space-3` of padding.
Left to right: the panel's title at `--text-base` / `--fg-1` / 500, ellipsized, with an added panel's maker's name after it in dim mono; its state at `--text-sm` / `--fg-3`, right-aligned; the projects tag; a ghost `sm` Button "Projects"; its `Switch`; and Remove where it can be removed.
The state reads "Shown" or "Hidden", or why the panel is not there: "Off in {project}" while the window's project focus is on a project it is not set to, "Nothing to show right now", "Shows when a rule is saved", "Shows once there is knowledge".
A panel on Selected projects carries the projects picker's quiet tag after its state ("2 projects", naming them on rest; `ProjectsPicker.prompt.md`).
The Switch is named for its panel ("Show Tasks") and off while it is hidden; a hidden row's title drops to `--fg-3`.
The row's buttons and switch take the pointer and are no Tab stops of their own, since the row answers a key for each.

**Keys.**
The rows are one roving Tab stop: ↑ and ↓ move focus between them, Home and End go to the first and last, Space shows or hides the panel, P opens or closes its projects picker, and ⌫ or Delete asks to remove it.
Under the list, one line at `--text-xs` / `--fg-3` says so in `KeyCap`s: "Space show or hide · P projects · ⌫ remove".

**A row's projects.**
The Projects button or P opens the projects picker (`ProjectsPicker.prompt.md`) in a block right under the row, inside the same box: `--bg-2`, a 2 px `--accent` edge on its inline start that stops a corner's radius short of each end (`readme.md`, "Accent edges"), its content indented 40 px, its legend "Show {title} in".
The Projects button says the picker is open (`aria-expanded`).
Save writes the panel's projects and closes the block; Esc or Cancel closes it unsaved; either puts focus back on the row.
Reset to defaults keeps every panel's projects.

**Removing a row.**
A row of a panel the GM built or the person added ends with a Remove button after its switch: a 24 px `IconButton`, a 14 px Lucide trash-2 at `--fg-3`, named "Remove {title}" and saying it on rest.
Where any row has one, the others keep its room, so the switches stand in one column. ⌫ on one of the app's own rows removes nothing and says in the row's state place "The app's own panels can only be hidden"; on a runbook's row, "Comes with a runbook: turn the runbook off to remove it", with a ghost `sm` Button "Runbooks" that opens GM and helpers → Guides.
Leaving the row puts its state back.
Otherwise the typed box asks over the window, with the same words as on a rail (`../panel/Panel`, "Removing a panel"), and the row stays as it is.
Where the saved data stays with another panel, the row becomes one question in place: it keeps its 40 px and its padding, its content gives way to the sentence at `--text-sm` / `--fg-1`, ellipsized, with the whole sentence on rest, and its end holds a `secondary` `sm` Cancel, focused so Enter never removes, beside a `danger` `sm` Remove.
The sentence is the panel zone's.
Esc, Cancel or Go back puts focus on the row.
Remove reads "Removing..." while it runs; the row then leaves the list and focus goes to the row now in its place, else the list's stop.
A panel a helper is building right now is not removed: the row says "{title} is being built by {task}.
Remove it once that task's turn ends." with an OK in place of the two buttons.

**From your projects.**
Between the key line and Reset, the panels a repository's own `.heygm` folder brings sit under the label "From your projects", grouped by project, each project's name at `--text-sm` weight 500 `--fg-1` over its rows (`docs/project-files.md`, "Panels").
Each is a `SettingRow`: its title, its repository and commit in its detail, and a `Switch` at its end.
The switch puts up the add card the first time and brings it forward; a folder the app refuses shows its reason in the row's error line and no switch.
A change waiting on the person sits in the row's detail in a `--warn-dim` box: the sentence, each changed file Before and After, and a primary Apply, or Allow when the newer version asks to read or do more.

**Reset.**
A ghost `Button` sm "Reset to defaults" at the end, disabled while a reset would change nothing saved.
A first click arms it as a danger `Button` "Confirm reset", and leaving it disarms it; the second puts every panel back in the order it asks for, and leaves each shown or hidden as it was.

**While everything stays open on the studio.**
With **Keep everything open on the studio** on (Look and sound → More options), panels stand on two rails, and the same list arranges them.
The intro reads "Where each panel sits on your rails, in order.", then come two blocks, "Left rail" and "Right rail", each a `MicroLabel` over two groups, "Top" and "Bottom", each a quiet `--text-xs` / `--fg-3` label over its box; an empty group says "No panels".
A row starts with a 14 px grip (Lucide grip-vertical) at `--fg-3`, and its state can also read "Collapsed" or "In the More row".
Rows drag by the whole row, between rows, to the end of a group, or into an empty group of either rail, with the rail's 2 px `--accent` landing line (`../panel/Panel`, "Moving a panel"); a row that asks a question does not drag. ⌥↑ and ⌥↓ move the focused panel one place, ⌥← and ⌥→ move it to the other rail's same group, and Enter opens or collapses it; focus follows the panel, and the key line names these keys too.

**While Your panels is off.**
The Your panels row lists the titles of your own and added panels right below its explanation, in safe mode too.
Each title has a trailing Remove button with the title in its accessible name, a Tab stop here.
The row becomes the same question, with Cancel focused and Escape closing only the question.
After Cancel, focus returns to that row's Remove button; after removal it moves to the next Remove button, the preceding one, or the switch when the list is empty.
The question says when saved data stays with another panel, and closes if the listed panel disappears or its details change.
There are no switches in this list: none of these panels is running.
A panel from a project's folder has no Remove: its row says "From {project}" at `--fg-3` in its place, since removing its repository or its folder takes it away.
