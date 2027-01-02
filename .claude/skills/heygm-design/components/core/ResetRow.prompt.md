"Reset HeyGM": the last row of Settings → Privacy and data, under More options and below **Delete all work records**, that takes this computer's HeyGM back to how it was just installed (`docs/reset.md`).
The shared `SettingRow` shape: the title "Reset HeyGM", the line "Takes HeyGM on this computer back to how it was just installed.", and a danger-outlined "Reset" at the row's end.
A window that controls another computer's GM shows the row once that computer can be reset from here, naming both: "Takes HeyGM on {home} and this computer back to how it was just installed.", and the question "Reset HeyGM on {home} and this computer?"; when {home} does not answer, the row stays on its question with a `--danger` line saying nothing was reset.
The screens shown when HeyGM cannot open draw the same question on their standalone page: Keep everything focused, then a danger-outlined Reset HeyGM.
Reset asks on the row, never on a card: the button goes, and under the description the question "Reset HeyGM on this computer?" at `--text-sm` weight 500 `--fg-1`, then its sentences in `--text-sm --fg-2`: what it deletes; how many shared card links end, how many open tasks stop and how much room kept working files take, each only when there are any; and last "Projects in your own folders keep every file and commit.
To clear tasks only, use Delete all work records."
Then a small secondary "Keep everything", which has focus so Enter never resets, and a small danger "Reset HeyGM" that waits as "Resetting…" while the app quits.
Reset HeyGM then asks the system's own confirmation (Touch ID or the password, Windows Hello, the Linux prompt) before anything changes; cancelling it puts the row back with focus on Reset, as Keep everything does.
Keep everything changes nothing and gives focus back to Reset.
Delete all work records says "Projects, sign-ins and settings stay." in its own description, so each of the two rows says what it keeps.
Never a confirm-by-typing field, a countdown or a card for this question.
