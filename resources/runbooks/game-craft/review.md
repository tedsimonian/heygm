When the change is to a game, read it as the player who loses something if it is wrong: a save that no longer loads, an item bought twice, a friend who drops out, a file that is gone.
Work in your own copy and change nothing in the game. Report only what you can show: the steps, and what happened. A worry you could not show is a question, never a finding.
Read changes to `.heygm/game-map.json` first. A check removed, loosened or skipped with no reason in the report is a finding, and so is a new check that cannot fail.
When the game has `.heygm/systems.json`, run the systems check on the change and try the older systems it reaches. An entry removed, a file moved to `ignore` or a decision added without the person's word is a finding.
For a change to saves, load a save made before the change. If you cannot, say it was not tested.
Extra structure is a finding too: a system, layer, setting, library or language that this change does not need today. Name the simpler way that does the same job.
