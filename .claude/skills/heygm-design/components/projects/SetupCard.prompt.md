The setup card: the GM proposes a project, and the person checks it, sets it up and adds it.
The GM may propose at any time - on the person's message, after a helper's report, or on its own judgment - and every project it adds comes through this card, typed asks included.
Settings' own Add a game (`AddProject.prompt.md`) adds at once and never shows it.

**Contributing from a fork.**
After adding an owned fork, an app-written card asks "Where should moth-game's changes go?".
Its buttons read "Contribute to original", "Keep changes in my fork" and "Not now".
Neither destination is inferred from the fork relationship.
The project's page in Settings then has a "Target project" row with the "Original project" and "My fork" grouped pills, using the existing row, focus and keyboard treatment.
The row explains that the choice sends changes upstream or keeps them in the fork.
When a sign-in cannot push and no owned fork exists, an app-written card asks "Make your fork of moth-game?", with "Make my fork" and "Not now".
It explains that HeyGM asks once for this project and leaves merging to its maintainers.
The contribution's story is a note, headed "Waiting for the maintainers", with no merge or queue action.
It keeps the upstream change link and follows the maintainers' review, merge or closure.

**Who writes it.**
The app writes the card from what it checked, never the GM, so the button does exactly what the card says.
It is a host card: the Attention chip with "GM" as its meta, no reply field, and its id comes from the project, so asking again for the same project revises the one card.
A project already on the list gets no card.

**Adding a repository to a project.**
When the GM names an existing project by its task key, the card adds a repository to that project instead (`ProjectRepositories.prompt.md`).
Its title asks "Add moth-levels to Moth Post?", its facts name the Project as "Moth Post · MOTH" in place of a Task key, and its button reads "Add repository".
Its settings are the repository's own, as on any setup card.

**What it says.**
When the GM's single-project proposal carries `work`, the card leads with the work:
- The title names the work: "{work} in a new project?" for a new project, "{work} in {name}?" for a folder (or a removed project's left folder, or joining an existing project), and "{work} in a clone of {name}?" for a clone.
- The first sentence says "Start adds {name} to your projects, and a helper begins the work.
  Nothing changes until you click Start."
  (or names the repository, project and key when joining an existing project).
- The fact strip follows as below.
- The setting rows fold under one disclosure, "Suggested settings · {delivery} · {asks first or merges on its own} · {rigor}", which opens to the same rows.
- The primary button reads "Start" beside ghost "Not now".

When a single-project proposal carries no `work` (or comes from a dropped folder), the card keeps its open layout:
- The title asks "Add moth-game as a project?", with the name the project will get.
- The first sentence: "Your GM asks to add **moth-game** to your projects.
  Nothing changes until you click Add project."
  A folder the person dropped says "You dropped **moth-game** on the message box." in its place.
- The setting rows show open below the facts, and the primary button reads "Add project" ("Add repository" when joining an existing project).

A fact strip follows (`.inf-facts`): "From" with the clone's address in mono and "On this computer" saying "Cloned into your projects folder"; for a new project "From" and "Started in your projects folder"; for a folder, "Folder" with its path in mono, "From" with its remote when it has one, and "Linked where it is" when there is nothing to choose.
A folder on another computer that runs work shows "Folder" with its path there in mono, "Computer" with that computer's name, "From" with its remote when it has one, and "On this computer" saying "Copied into your projects folder", and offers no fresh clone.
It adds a short paragraph: for a git folder, that every branch and tag and the files changed since the last commit are copied, that files git ignores stay there, and that the folder there stays as it is and gets none of the helpers' work; for a folder without git, that its files become the copy's first commit.
An origin that is a folder on that computer adds: "Its origin, {address}, is a folder on {computer}, so the copy keeps it as the remote {remote} and starts with Local merge."
When the GM named the project's task key, the strip ends with "Task key" and the key in mono, such as `MOTH`; with none it says nothing of keys, and the app derives one from the name.
A plain folder adds one sentence: "It has no git yet, so adding it starts git in that folder with an empty first commit."
A project whose folder a removal left in the projects folder reads as that folder, linked where it is, whether its address or its folder was asked for, and adds one sentence: "Its folder is still in your projects folder, so adding it links that folder instead of cloning a second copy."
It offers no fresh clone, since a clone would link that same folder.
A folder whose own files bring guides or panels says in one line how many, that they arrive off, and where in Settings they turn on.

**Its rows.**
The settings read as a project's settings in Settings read (`ProjectPage`): a hairline above each row, the question on the left in `--fg-1`, the control on the right.
In order:
1. "How it lands on this computer", only for a folder that also lives somewhere else: "Link the folder where it is" (selected) or "Clone a fresh copy into your projects folder".
2. "Runs on": one select with "Automatic", "This computer", then "Your computers" and "As another user", as `devices/RunsOn.prompt.md` lists them.
3. "Where changes go": "Pull requests", "Batched pull requests" or "Local merge".
4. "Ask before merging": "Asks first" or "Merges on its own".
5. "Rigor": "Quick", "Default" or "Careful".

Where changes go offers what Settings would offer the project: a project kept only on this computer offers Local merge alone, and Batched pull requests shows only where the project's host takes a batch pull request and the Batched pull requests guide is on in Settings → GM and helpers → Guides, which is when the GM may suggest it.
Each arrives with the GM's suggestion selected, or the app's default where it suggested nothing: pull requests for a project with a remote and local merge otherwise, asks first, Default rigor, Automatic for a project with a remote and this computer otherwise.
The rows are plain native radios and a select, so they work from the keyboard like any card question; the name is not edited on the card.

**Its buttons.**
A ghost "Not now" and a primary "Add project", the default.
Add project sets the project up with the rows as they stand - before any task starts there - and the GM hears once that it was added and starts the work the card named.
Not now declines the offer without adding a project, and the GM hears that once too.
The shared minus only puts the card aside; its offer remains pending and the GM receives no setup outcome.
A setup that fails says so in one feed line, "Could not add moth-game: …", and the GM offers the way out, such as signing in to GitHub.

**Adding several projects on one card.**
When the GM proposes 2 to 24 projects at once, the host writes one batch setup card under an id made from the set: "Add N projects?".
Its opening paragraph explains that the person can untick any project to skip or open a row to change its settings, and that nothing changes until they click "Add projects".
Each project is a row separated by a hairline: a checkbox that arrives ticked, the project's name in bold beside its 11px mono source (remote address, folder path, or a new project), an optional muted 12px one-line note beneath it, and a 12px disclosure ("Suggested: Pull requests · Asks first · Careful") that opens to the same fact strip and native setting rows with the GM's suggestions selected.
The checkbox sits outside the disclosure's summary so Space toggles inclusion without opening or closing the row, and Tab moves cleanly across checkboxes, disclosures and controls.
The footer offers ghost "Not now" (declining the whole set) and primary default "Add projects", which sets up each ticked row in order so one row's failure never stops the others, and reports every row's outcome to the GM once.
A single proposal, or a batch with only one project not already on the list, keeps the single setup card unchanged.
