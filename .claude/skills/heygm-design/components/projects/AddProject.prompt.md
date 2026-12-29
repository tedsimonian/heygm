The list box in Settings → Games and tools → Your games ends with one small secondary Button with a plus, “Add a game”.
Pressing it opens the choices in place under it, keeps focus on it and turns `aria-expanded`; pressing it again closes them.
Before the first project they stand open, since there is nothing else to do there.
The choices are a wrapping row of small secondary pill Buttons, “Folder on this computer”, one “Folder on {computer}” per computer that runs work, one “{host name} repo” per ForgesView.hosts, and “New project”.
No host or sign-in is required.
The personal workspace is never a choice.
Under the pills a labeled "Task key" field, then the projects folder's line (`ProjectsFolder.prompt.md`): a mono Input the height of a small Button, just wide enough for its placeholder "From its name".
It keeps only letters and digits, in capitals, at most four, and the next project added from this row - folder, repo or new project - takes it.
While it holds a key, a quiet line under the row says "Tasks in the next project you add are numbered MOTH-1, MOTH-2 and so on."
An added project empties it; a refusal, such as a key another project has, keeps it for correcting, and typing in it again clears the refusal.

When any AI account is limited to selected projects, a quiet labeled checklist under the pills lists those accounts, each unchecked, “Limited accounts this project may use”.
The checklist stays above the active form so a choice is reachable before any add button in that form, and before opening the system picker if adding a folder.
Add a repository has no such checklist and leaves account settings alone.

Folder opens the system picker immediately, links in place and opens the resulting project's page, with the confirmation in its panel (`ProjectPage.prompt.md`).
A plain folder is initialized and the quiet status below says so.
“Folder on {computer}” opens a form below the row like Repo's, with a mono path field labeled “The folder's path on {computer}”, an Add folder button beside it, and under them a quiet line, “Adding it copies the folder into your projects folder with every branch, tag and change not yet committed.
Files git ignores stay on {computer}, and the folder there stays as it is.”
The path is checked on that computer, and its refusal shows as the quiet status; an added copy says “Added {name}: its folder on {computer} is copied into your projects folder, and the folder there stays as it is.”
A window on that computer shows “Folder on this computer” in that pill's place, which opens its own system picker and copies the folder it picks the same way.
Duplicate additions open the existing project's page, saying it is already added.
A repo whose folder a removed project left in the projects folder links that folder instead of cloning a second copy, and the confirmation says so: "Added {name}.
Its folder was still in your projects folder, so that folder is linked instead of cloned again."
Repo and New project buttons reveal forms below the same row, separated by a hairline; switching forms clears refusal/status.
Forms use labeled Input and small Buttons, never a modal: a modal is for consent alone (`components/core/ConsentDialog.prompt.md`).
Add a game, or in a project's Add a repository a ghost Close, hides the form without cancelling an addition.

A signed-in host lists “Your {host name} repos”, newest first, with “Find a repo” and an Add button per row (or “added” for existing projects).
Below: “Or paste a {host name} link”.
Without sign-in, the host's form offers a small secondary Sign in to {host} button above the link field; it opens Other connections with that host's form ready.
Link accepts only this host; other hosts are added by asking the GM.
New project has Name and Start project.
New projects merge on this computer, as a quiet line says; the projects folder's line above names where they go.
Pending additions say “Adding...”; refusal and success are polite live text under the control, a refusal in `--danger`.
Settings may close while setup continues.
Adding never wakes the GM.
On a project's page, the same form is Add a repository's, inside the page's panel, with no Task key field (`ProjectRepositories.prompt.md`).
