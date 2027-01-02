# The GM reads the recorded CI state instead of calling check_pr_ci

An earlier task assessed moving the GM's GitHub tools to helpers, and the person chose "File the CI-state change".
The GM no longer has `check_pr_ci`.
The app already records a CI reading on every task's delivery facts (the helper's `check_change`, the host's check watch and the completion card's gate all take one), so the GM now reads that record.
`studio_status` gains a `ci` field on a task with a reading: `overall` (green, red, pending, no-pr or merged), `readAt`, `ageMinutes` and the `head` it saw.
A helper's report wake ends with the same reading in words: "The app's recorded checks: green (read 3 min ago, head abc1234); a merge rechecks them fresh."
The persona's CI rule opens with reading that recorded ci instead of calling the tool.
A merge still rechecks the checks at the current head whoever asks, so an old reading guides a move and is never the merge's evidence.
Every other GM GitHub tool stays: `locate_project`, `settle_task` merge-pr and `app_change` project-setup, sign-in and sign-out.
The tool list is one shorter (`GM_TOOLS`), and the fixed context falls by about 120 tokens, the tool's description and parameters.

The ledger entry that comes with it:

An earlier task's build. check_pr_ci is gone; read the task's recorded checks from studio_status (`ci`) or the report wake's checks line. Not green, pending, and the autonomy merge keep their rule; a merge rechecks fresh.
