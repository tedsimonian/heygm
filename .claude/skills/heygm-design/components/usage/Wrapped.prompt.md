Usage → Wrapped (INF-8916's approved plan: the captain chose Tiles, Year ring and Helper table, Night first, Overruled as the changed-recommendation number, and the longest run on the picture only, in days): a picture of what the crew did over a period, drawn by this computer for the person to post, with its options beside it.
It replaces the tab's contents while open; Usage's secondary small "Wrapped" button with the mark, at the right end of the header's Period and Work row from the first finished task, the top bar's December door, a first mate card's Open Wrapped and Open Wrapped in command search open it.
`docs/usage.md` ("Wrapped") holds its rules.

**The December door** (INF-9541's plan, part 1: December only, the window unchanged the other eleven months).
In local December, from the first finished task, the main view's top bar shows the door directly left of the update button, never while Settings is open.
Until Wrapped opens that December it is a 28 px pill at `--radius-pill`: a 1 px `--accent` border on `--accent-dim`, Wrapped's mark in `--accent` and "Wrapped 2026" in weight 500 `--text-sm` `--fg-1`, `--bg-3` on hover.
After that it is a 32 px `IconButton` labelled "Open Wrapped" holding the mark in `--fg-2`, quiet like the icons beside it, for the rest of the month.
The mark is the GM's console in blocks, the same at 16 px as in the picture (`src/renderer/src/design/core/consoleMark.ts`).
It takes Tab in the top bar's order; Escape from the view it opened leaves Settings with the focus ring back on it.

**The view.**
At the top an `h3` "Wrapped" over `--fg-3` "A picture of what your helpers did, for you to post.
It is drawn on this computer and nothing is uploaded.", with a secondary small "Back to Usage" on the right.
Below, two columns `--space-6` apart: the picture, up to 460 px wide at 1080 : 1350 with `--radius-l` corners and `--shadow-2`, and the options; under 720 px of container width the options stack under the picture, which centers.
While the read is out the picture's place reads "Reading your numbers…"; a failed read reads "Couldn't read your numbers.
Try opening Wrapped again." in `--warn`; a period with nothing finished reads "Nothing to draw yet.
Your picture fills in once your helpers finishes a task in this period."

**The options**, `--space-5` apart, each a `--text-sm` weight-600 `--fg-1` label over its control: Look (grouped pills Tiles · Year ring · Helper table), Colors (Night · Ember · Daylight), Period (This year · Last 30 days · All time), Name on the picture (a text field like Usage's selects, placeholder "Optional, such as @yourname", 40 characters at most), Numbers (`--fg-3` "Tiles shows 5 numbers.
Press one on the picture to change it."; on Helper table "…and peak helpers always leads.") with a secondary small "Reset numbers", then a primary small "Save picture…", which opens the system's save sheet in Downloads, beside a secondary small "Copy picture", and a polite live line for "Copied the picture.
Paste it into your post.", "Saved as HeyGM Wrapped 2026.png." or "Couldn't save the picture.
Try again." in `--warn`; a cancelled sheet says nothing.
The options are remembered: the view opens on the last look, colors, period, name and order, or on Tiles, Night, This year and the plan's order before any.
Beside the canvas a visually hidden list, "Every number for this period", gives screen readers each number with its value.

**Numbers on the picture.**
Each number drawn on the picture is a see-through button over its place; hover, an open menu and focus draw a 1.5 px dashed `--accent` outline at `--radius-m`, focus adding `--focus-ring`.
Enter, Space or a click opens a menu under the place (above it for a place in the picture's lower half): opaque `--settings-solid-bg-2` on `--line-2` with `--shadow-2`, a mono `--fg-3` "Show here" head, then the number shown there checked by a 6 px `--accent` dot, then each number that fits that place, by label.
Picking one swaps the two; the menu offers only numbers that land in that very place, so the lead never offers the best day, the longest run, decisions or models, and a look offers only what it has room to draw.

**The picture**, 1080 x 1350, drawn on a canvas, every line shrinking to fit its place: titles and big numbers in the title face, notes in Onest, labels in JetBrains Mono.
The ground is flat with a dot every 60 px, a tile has 20 px corners and stands on a 12 px hard edge as a button does, and bars are square:
- Night: `#1a171d` deep, `#332b38` floor dots, `#2c2830` tile, `#f6f0ea` fg, `#b3a8b6` muted, `#7fd8b5` accent, `#ffc83d` hot, `#a3c2ff` cool.
  Ember: `#24100f` deep, `#4a1c1a` floor dots, `#3a1917` tile, `#fff1e8` fg, `#d3a9a0` muted, `#ffc83d` accent, `#ff8f80` hot, `#7fd8b5` cool.
  Daylight: `#ebe4e0` deep, `#faf6f2` floor dots, `#fffdf8` tile, `#2a212c` fg, `#5e525f` muted, `#0f6b4c` accent, `#b4402f` hot, `#3c5fae` cool.
- Every look has the GM's console top-left, the name top-right when given, and the foot: "heygm.dev" and "Wrapped 2026" (or the record's dates) in mono muted.
- Tiles: the title "My 2026" at 92 px, then a wide accent lead tile with its value huge in ink and the week's finished tasks as bars, a white tile with the second number, three small tiles in cool, hot and tile with a line, a bar of models' crew time with the top four and Others, and a day grid of the period.
- Year ring: one line per drawn day around a circle, longer for more finished tasks, the months around it, the lead number centered with "ONE LINE PER DAY" under it, and three numbers below in color.
- Helper table: "HeyGM Wrapped · 2026" on top, the console over up to 40 cartridges in rows, Peak helpers huge bottom-left as "helpers working / at the same time", and three numbers below.
- A label is mono uppercase 34 px muted; a value's unit is drawn smaller beside it, so the longest run always reads "23 days".
- A record under 100 days draws only its own days in the grid and the ring.
