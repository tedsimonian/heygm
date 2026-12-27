Settings: a list of eight pages in one column on the left, the shown page beside it.
What stands on which page is `src/shared/settingsLayout.ts`'s, and `docs/settings.md` says how to add an option.

**The screen.**
The list and a usual page stand centred together; a wide page grows to the right, so the list never moves when the page changes.
The list is 200 px wide, then `--space-6` of room, then the page, 748 px at most, or 1080 px for a wide inner page.
A narrow window shrinks the page, never the list.
The screen keeps a scroll bar's room whether or not the page scrolls.
The sharing ask, when it shows, spans both above them.

**The column.**
The title "Settings" in the title font heads the column, then the search field, the eight pages in the layout's order with 2 px between them, and the foot, with `--space-4` between each.
The whole column sticks to the top while the page scrolls under the top bar.
The foot holds the version, which opens Version and updates, and the project's own links; both are quiet underlined words at `--text-sm`.

**A page.**
It opens with its name in the title font and one line on what it is for, then its rows.
At most six options show, the ones most people change; **More options** opens the rest under them on the same page and stays open until Settings closes.
A row with an **Open** button leads to an inner page, which starts with a quiet Back button over its name.
Nothing sits deeper than an inner page.

**The search field.**
A plain `Input` at its default size, the column's full width, its placeholder and its name "Find a setting", with no icon and no key hint.
It is a door, not a filter: it never narrows the tabs.
Typing in it opens command search on Settings' rows alone with the words typed so far (`CommandSearch.prompt.md`), and a click, Enter or ↓ opens it empty; the field itself stays empty.

**A tab.**
One row, at least 40 px tall, the column's full width, `--space-1` by `--space-3` of padding, `--radius-s`, its label at `--text-base` / 500, left-aligned; a long label wraps and the row grows.
At rest the label is `--fg-2` with no fill; under the pointer it lifts to `--fg-1` on `--bg-1`.
On the see-through window the label rests at `--fg-2`, hover fills `--bg-1` at 35% and the chosen tab `--bg-1` at 55% (below).
The chosen tab is `--fg-1` on `--bg-2` with a 3 px `--accent` bar on its leading edge that stops where the corners begin.
Colour and fill change over `--dur-fast`; the bar is a cut.

**A landed row.**
When a card, the GM or a panel opens Settings at one row, the page that holds it opens, More options too when the row waits there, and that row is marked as Intelligence marks an account row a card lands on: an `--accent-dim` fill and a 2 px `--accent` bar on its leading side that stops a corner's radius short of each end, while the tab's bar stays; the mark leaves over `--dur-quick` once focus or a press leaves the row, a cut when motion is off.
A row the window does not draw is named instead by one line at the section's top, at `--text-sm` in the section's quiet text color, with no box and no accent.

**Keys.**
The search field is a Tab stop of its own, just before the tabs; reaching it opens nothing.
The tabs are one Tab stop on the chosen tab, and one of the parts F6 moves between. ↑ and ↓ move to the previous and next tab and show it, wrapping around; ← and → do the same, so the keys from the old row still work; Home and End go to the first and last.
The keyboard draws the focus ring around the whole tab row, over its fill.
An inner page takes focus on Back when it opens, and Back gives focus to the Open button it came from.

**On the see-through window.**
The Mac's see-through window (`html[data-window-material="translucent"]`, the app's `docs/translucent-window.md`) shows the desktop behind Settings, so Settings is retuned there and only there.
While Settings shows, the body's one tint rises to at least 65%, fading over `--dur-med` and back on leaving; a Window wash already stronger is kept.
Every box in the section fills with its `--bg-1` or `--bg-2` at 55%, so it takes the hue behind it instead of standing as an opaque slab.
Neighboring Settings rows join into one box per section: the rows keep their padding, lose the 12 px gap and their inner corners, and are parted by `--line-1` hairlines.
Quiet text - section labels and row descriptions - is `--fg-2` instead of `--fg-3`.
Opaque windows, Reduce transparency included, keep solid `--bg-1` boxes one per row, `--fg-3` quiet text and the chosen tab on `--bg-2`.
