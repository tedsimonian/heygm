Activity: a quiet log of what the GM and the helpers just did, newest at the bottom.
It is a chromeless thread: a 1px rail, small kind dots and mono ages, with no container and no background of its own, and it is never a focal point.

On the studio it is the `Activity` tab of the side place, the one spot on the right where the chat and the panels open (`src/renderer/src/app/side/`; `docs/renderer.md`, "The side place").
With "Keep everything open on the studio" on (Settings → Look and sound, More options), it is a panel at the bottom of the left rail instead, in the host's panel chrome (`components/panel/Panel.prompt.md`).
The title and the frame round it are the host's; the feed styles only the body, whose list is at most 320px high.
Its folder is `src/panels/activity/`, drawn in a page of its own; `FeedLine` from `@heygm/ui` draws one such line for another panel.
With no lines it says "Nothing here yet."

## A line

- The kind dot is 5px, at the far left: `--fg-3` neutral, `--fg-2` info, `--ok`, `--warn`, `--danger`, and `--captain` for the person's own.
  It shows nothing on rest and is no Tab stop: the line's own words say what its color does.
- The words are `--text-sm` in `--fg-2`, after the task's key in dim mono (`--text-xs`, `--fg-3`) when the line is about a task.
  They run to a second line before they are cut with an ellipsis.
- The age is mono `--text-xs` in `--fg-3` at the right, at least 32px wide and whole in every language: the words give way to a longer one.
- The dot, the words' x-height and the age's x-height share one centre (readme, Type: one line beside a dot or an icon).
- Lines stand 11px apart, oldest to newest.
- Every task key in a line is a link: a rest opens the task's summary, a click or Enter opens the task.

The list stays pinned to its newest line as lines arrive, unless the person has scrolled up, and pins again when the column changes size.
The default scrollbar does not show: a 3px `--fg-3` thumb on a transparent track sits on the left rail (the scroller is mirrored with `scaleX(-1)`, its content mirrored back).
Lines dissolve over 40px, at most a quarter of the list, at an edge that has more behind it, and only there; a short feed has no fade.

While the window is focused on a project (`components/core/ProjectFocus`), lines about other projects' tasks leave the list and the collapsed header at once, with no marker: the top bar's pill is the one place that says focus is on.
Lines about no task (the person's own turns, the GM's, the app's) stay; letting focus go brings the hidden lines back in their places.

The list is one stop for the keyboard (Tab, or F6 to the panel): the arrows and the page keys scroll it, and the focus ring draws inside its edge (`--focus-ring-inset`), since the list fills the frame that would cut it.
While it has the keyboard's focus every line wraps to read in full.
Each task key after it is a Tab stop of its own.

On a rail, its collapsed header shows the newest line in the title's place, with its dot, key and age.

**Putting a card away writes no line.**
The card stays reachable from its task's record, and opening it again writes no line either (`components/cards/TaskRecord`).

## Line hover

Resting on a line opens a read-only summary of it beside the panel, including the newest line in the collapsed header.
It reuses the Tasks row summary's panel, hairline, placement, 130ms beat, 14px lead, width cap and motion (`components/now/NowPanel`, Row hover), in the window-wide layer, never clipped by the panel.
The head holds the task key when any, the line's kind dot and its exact local time (`9:05 AM` today, `Oct 21, 9:05 AM` otherwise).
Below it read the line's words in full, then TASK and PROJECT rows when the task is known; a line about no task has no fact rows.
The line's task stays lit while the line is rested on.
Moving between lines moves the summary at once; leaving, Esc, a press, scrolling, a window resize or loss of focus closes it.
After Esc or a press it stays closed until the pointer leaves that line.
No native title appears on the line.
A key keeps its own task summary and click; moving back to the words restores the line summary.
The collapsed header's line opens this summary on keyboard focus too.
