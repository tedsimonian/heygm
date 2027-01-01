The update tray: what the top bar's update word opens, where a person installs a new version of HeyGM and follows it (`src/renderer/src/app/UpdateIndicator.tsx`, `UpdateTray.tsx`; `docs/alpha.md`, "Update channels").
```jsx
<UpdatePanel status={{channel:"stable",currentVersion:"0.1.30",latestVersion:"0.1.31",phase:"available",install:{restarts:true}}}/>                                                            // offered
<UpdatePanel status={{channel:"stable",currentVersion:"0.1.30",latestVersion:"0.1.31",phase:"installing",install:{restarts:true},work:{state:"saving",tasks:["Release notes"]}}}/> // saving work
<UpdatePanel status={{channel:"stable",currentVersion:"0.1.30",latestVersion:"0.1.31",phase:"installing",install:{restarts:true}}}/>                                                           // updating
```

**The word.**
In the top bar an update is a lamp and a word, never an icon alone: a 36px button at the end of the bar's start, `--bg-2` with a 2px `--line-2` line, holding a `StatusDot` and "New version" (`ok`), "Updating, 40%" or "Updating" (`busy`), "Restart to update" (`warn`) or "Update stopped" (`danger`).
Its full name adds the version.
Nothing shows there while HeyGM is up to date.

**The tray.**
It opens over the studio, centered and at most 560px wide, `--bg-2` with a 2px `--line-2` line and `--radius-l` over a dimmed studio; it holds the keyboard, and Escape, Later or a press beside it closes it and gives the word its focus back.
From the top, all from the start edge: the GM's console with a face for the moment, the title in `--font-title`, the bar of `Blocks` while something downloads, one line at `--text-md --fg-2`, then the one filled button and a ghost **Later** (**Back to my studio** while it works).
The titles are "A new HeyGM is here", "Getting the new HeyGM", "Installing the new HeyGM", "Ready to restart" and "The update stopped".
**Details**, closed, holds what few people look for: the channel, the version as a link to its release page with when it was last checked, "You have 0.1.30", and Check for updates.
The lines: an offer says what the press does; a download says the person can keep working; a stop says why and offers the next step.
**Update and restart** asks once for all of it: download, save work, close, open again.
- **Saving work:** the line says running work finishes, so nothing is lost, and, where the update has a limit, the time at which work that still runs is stopped to carry on after it; then one line per task it waits for, with Update later beside the buttons, reached by Tab and in command search.
- **Updating:** Update later is gone, because the copy is being replaced.
- **Asked from afar:** when a paired phone or computer started the update, the tray opens by itself and one line says who asked: "iPhone asked for this update."
- **After Update later:** the line says the update waits and the work carries on, and the button is offered again.
- **A package manager's copy:** the command in a mono box, with Copy command as the filled button.

The words come from `UPDATE_WORK_WORDS` and `UPDATE_LATER` (`src/shared/updateWords.ts`).
Never a countdown or a bar for the saved work: the tray names whose work it waits for, and at most one time of day.

## On a window that controls another computer

Every computer runs the GM's computer's version, so that computer's update leads, and this computer only follows it (`HomeUpdateIndicator`, `src/renderer/src/app/HomeUpdateNotice.tsx`).
The tray is the same one; Details' micro label is that computer's name and channel, "Mac mini · Beta"; its line and buttons are the ones its row in Settings shows (`homeUpdateView`): the primary Update Mac mini, which opens that row and asks there first, with Check for updates under Details, or Update later while work saves there.
Under them, only when this computer needs the person, its name as a micro label and its own step: Restart once it has the version, or Try again after it could not get it.

## The GM's computer's row in Settings

On a window that controls another computer it is the first row of Basics → Version and updates (`HomeUpdateRow`, `src/renderer/src/settings/HomeUpdateRow.tsx`): "HeyGM on Mac mini" as the title with an accent `Badge` "GM" beside it, the version it runs as the description, and on the title line Check for updates (ghost beside a filled Update Mac mini, secondary alone).
The state line under it says where its update stands and when it last checked; a download adds a full-width `--accent` bar.
Update asks on the row before it starts: the question names the version, short lines say what stops, who follows and that nothing undoes it from here, a closed "What stops" list holds the names, and Not now and Update Mac mini answer it.
Under a `--line-1` rule, "Computers that follow Mac mini" as a micro label, then one row per computer: a 6 px dot (`--ok` same or catching up, `--warn` needs a person or newer, `--danger` failed, `--idle` away), its name at `--text-sm --fg-1`, an outline "This computer" badge on the window's own, its version in mono `--fg-3`, its line at `--text-sm`, and at most one small button: Restart or Try again (secondary) on this computer, Open Devices (ghost) on a computer that needs a person there.
Phones are never listed.
The GM's own window lists the same rows under its Version row, headed "Computers that follow this computer".
