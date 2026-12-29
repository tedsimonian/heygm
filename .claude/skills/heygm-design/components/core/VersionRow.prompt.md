"Version": the first row of Settings → Basics → Version and updates, where a person reads the version they are running and opens any release note the app showed them again.
```jsx
<VersionRowView releaseNotes={{version:"0.1.28",name:"stable 0.1.28",notes:[{version:"0.1.28",name:"stable 0.1.28",cardId:"a",listed:true,shownAt:NOW}]}}/>   // notes shown
<VersionRowView releaseNotes={{version:"0.1.28",name:"stable 0.1.28",notes:[]}}/>                                                                        // none yet
```
The shared `SettingRow` shape: the title "Version", then the line naming the version with its channel, "Stable 0.1.28.", followed by "Each release note you were shown opens again as you saw it." or, before any, "No release notes yet."
The update step's buttons stand at the title line's end, Check for updates or the next step (`UpdateRowControl`), with the update's own line under the version, the same words and buttons as the update tray's (`UpdatePanel.prompt.md`).
Under it, the notes the app showed, newest first, as a hairline list at `--text-sm`: each row the version with its channel in `--fg-1` ("Stable 0.1.28", or "0.2.0-beta.2" for a beta), " · no new changes" in `--fg-3` for a note that said nothing was new, and at the row's end the day it was shown in mono `--text-xs --fg-3` ("Oct 4, 2026").
Three notes show; a ghost "Show more" under them opens the rest and puts focus on the first row it revealed.
Rows are separated by `--line-1` hairlines, with one above the first and none under the last; a pointer resting on a row turns its words `--accent`.
The list is one Tab stop, the row focus was last on; ↑ and ↓ move between rows and stop at either end, Home and End go to the ends, and each row draws the focus ring.
Enter or a click goes home and brings that note forward as the Help menu's What’s New does: to the front of the stack while it is open, read-only once closed.
While an update stops the helpers' running work before replacing the copy, the line says it is saving work, with running work finishing first; then that the copy is updating while it installs; and after the restart that it is resuming work, with the count of tasks when more than one.
The Update channel row follows it (`UpdateChannelRow.tsx`).
Never a stable version without the word, since a beta says so itself, and never a count of changes.
