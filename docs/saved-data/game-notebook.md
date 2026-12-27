# A game's notebook

The table `game_notebook_reads` came with the migration `game-notebook` and starts empty: it says which task read which page of its game's notebook.
The pages are files in the game's own folder, with a `version` of their own (`docs/game-notebook.md`).
An older build refuses the profile, because its migration history names a migration it does not know (`docs/saved-data-compatibility.md`, "Before services start").
Dropping the table and removing the migration's history row undoes it; the pages stay, and a task then hears of a change only after it reads a page again or through the files it changed.
