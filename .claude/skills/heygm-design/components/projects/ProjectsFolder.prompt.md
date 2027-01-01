"New projects go in": one line among Add a game's choices, shown once they are open, at the foot of the list box in Settings → Games and tools → Your games, where the person chooses the folder the GM clones into and starts new projects in.
```jsx
<ProjectsFolderLine folder={useProjectsFolder()}/>
```
It sits inside the list box with no hairline above it, since it belongs to Add a game: the quiet `--text-sm --fg-3` words "New projects go in", then the folder on one mono `--text-xs --fg-2` line that ellipsizes rather than wraps; while it is cut it is a Tab stop and the full path shows on rest, the pointer's or the keyboard's focus (readme, "Facts shown on rest").
The app's own folder reads a quiet `--fg-3` "default" after the path; a chosen folder reads nothing there.
After them sit a small ghost Button "Choose folder" that opens the system's folder picker at the current folder, pending "Choosing..." while the picker is open, and, only when a chosen folder is set, a small ghost "Use default".
Cancelling the picker changes nothing and says nothing.
A folder the app refuses (not there, inside its own data, inside a project, one it cannot write to) is an inline error in `--danger` with the reason under the line, and the line keeps showing the saved folder.
On a computer that controls the GM's, Choose folder turns the line into a mono field for the path there, with a small primary Save and a ghost Cancel; on the GM's own computer there is never a text field for the path.
Never a move or copy of projects already set up, and never the words fleet, root, symlink or userData.
