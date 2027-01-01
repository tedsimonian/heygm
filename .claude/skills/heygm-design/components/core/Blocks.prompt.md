The bar for anything that installs, downloads or updates: a row of square blocks that fill from the start, like a handheld's loading bar.
```jsx
<Blocks value={7} of={20} label="Installing Claude Code" words="35%"/>
```
One look for every install: Claude Code and Codex CLI (`accounts/ClientSetup.tsx`), HeyGM's own update (`app/UpdateTray.tsx`) and Git for Windows (`src/main/gitSetupWindow.ts`, which draws the same blocks in plain HTML before the app opens).
Twenty blocks, 14px high, 4px apart, `--radius-xs`, `--bg-3` empty and `--ok` lit; a lit block never goes out again, and nothing pulses, slides or loops while it waits.
The Light theme draws an empty block in `--line-1`.
A `progressbar` with a name; `words` says the same in words to a screen reader.
Above it, one line says the step and, at its end, the time so far: "Step 1 of 2: downloading · 0m 12s".
Bytes fill the download's part where the size is known.
A step that tells nothing fills by the time it usually takes, slower and slower, and stops one block short until the end is real: a full bar means done.
Around it, one page or row at a time: the title says what installs, one line says the person can do something else, and the end is either one filled button with the next step or, after a stop, one line on what happened and **Try again**.
Never a code, a path, a percent beside a bar that guesses, or two filled buttons.
