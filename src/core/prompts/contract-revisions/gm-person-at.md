# The GM hears which computer or phone the person wrote from

An approved plan, part 1 (`where-asked`): the GM could already change a window's own setting on another computer through `app_change`'s `computer`, but its turn never named which computer or phone the person wrote from, so window settings defaulted to the GM's own computer.

What changed, with each rule's one home:

- **Turn context (`person_at` in `GmContext.contextParts`, `src/core/orchestrator/gmContext.ts`)**: each person input (message, card reply, card choice, Helper tab `/feedback` line, Suggest tags press) carries the computer or phone whose window sent it, read at dispatch from the connection's typed fact (`PersonPlaces.place()`). Served as `person_at` beside `project_filter` only while another computer or phone is paired: a controlling computer names itself and points window settings there via `app_change` `computer` unless the words name another computer; this computer names the window here; a phone names itself, says window settings belong to a computer, and names the computer whose window the person last used with how long ago (`PersonPlaces.latestComputer()`). Omitted with one computer and on scheduled or operational turns.
- **`app_change` top-level `computer` parameter (`src/core/pi/appTools.ts`)**: now says "usually the one person_at names" in place of "usually where they are"; omitted, it still means this computer.
- **`app_state` top-level `computer` parameter and `ambient.own-style` / `theme.own-theme` `computer` arg (`src/core/pi/appTools.ts`, `src/core/pi/appReads.ts`)**: reads each window line's current value, or one saved own style or own theme, from that computer's window over the existing window-ask channel (`gm:settings:appearance:get`), answering the existing `noWindow` words when that window is not connected.

Fixed context growth: `app_state`'s new optional `computer` parameter and `app_change`'s two-word replacement add ~35 tokens to the tool surface; `person_at` itself is per-turn and omitted with one computer.

The ledger entry that comes with it:

The GM hears person_at on person turns while another computer or phone is paired, app_change computer points at person_at, and app_state plus ambient.own-style and theme.own-theme take computer to read that window's values.
