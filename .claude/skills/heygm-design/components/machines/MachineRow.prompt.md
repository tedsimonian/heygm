A device's row in Settings → Devices (`components/devices/DevicesTab.prompt.md`, "The row"): this computer, another computer, or running as another user on this computer.
The code is `DeviceRow` in `src/renderer/src/settings/DeviceRow.tsx`; its props are the tab's own, so this page gives the shape.
It sits in a `--bg-1` box with a `--line-1` hairline at `--radius-m`, padded 14 by 18, and the box draws the hairline between rows.

- **Head.**
  The dot, the name at `--text-base` weight 500, one state at the end, then the row's ⋯ `RowMenu`, `--space-3` apart.
  The name is the device's own, or the one the person gave it, drawn as text and wrapping rather than cut.
- **Dot.**
  7px and round: `--ok` with its glow while the device answers, `--warn` while it is out of reach or takes no new work, and `--idle` while it is updated or its connection is being made.
- **State.**
  Mono `--text-xs`: its count of tasks in `--accent`, "idle" in `--fg-3`, "no new work" in `--warn` for a computer on another version that takes none, "connecting" while its connection is being made, or "out of reach since 15:10" in `--warn`.
  It never repeats on the lines below.
- **Facts.**
  Inset under the name, 2px apart: a mono `--text-xs --fg-3` line that says what the device is and where, each part moving to the next line whole; then a `--text-sm --fg-2` summary of what it runs and what it is signed in to, led by "Controlling your GM now" while HeyGM is open on it.
- **Strips.**
  One per thing that needs the person, over a 1px `--line-1` rule and padded 10 above and below: a `--text-sm --fg-1` sentence, `--warn` when something is wrong, with its one small secondary button at the end, which drops under a long sentence.
  A computer on another version of HeyGM has "Has HeyGM 0.1.20, older than this computer's.", with "It takes no new work until it is updated." while it takes none.
- **Menu.**
  Rename first, then Change address where it is offered, then a separator and Remove in danger.
  Remove, Rename and Change address each turn the row into one question in place.

There is no load, no meter and no address of a pool in this row.
A project's Runs on offers Automatic or an explicit computer (`components/devices/RunsOn.prompt.md`); a task's Details explain each Automatic choice.
