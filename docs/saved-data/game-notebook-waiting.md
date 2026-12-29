# Words that wait for a job's work

The table `game_notebook_waiting` came with the migration `game-notebook-waiting` and starts empty:
it holds what a job wrote for its game's notebook while its own work is not in the game yet (`docs/game-notebook.md`,
"Until the work is in the game").
What jobs wrote before it is in the notebook's pages already and stays there.
An older build refuses the profile, because its migration history names a migration it does not know (`docs/saved-data-compatibility.md`, "Before services start").
Dropping the table and removing the migration's history row undoes it; the pages stay, and the words of jobs still under way are lost.
