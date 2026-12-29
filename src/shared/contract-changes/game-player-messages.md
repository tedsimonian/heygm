# What players say about a game, gathered

Adds the read `inf:game:mail` and the changes `inf:game:mail-save` and `inf:game:mail-gather`: where a game's player messages come from, how often the home gathers them, and what the last gathering found (docs/game-path.md, "Player messages").
Adds the push `inf:game:mail-changed`, the same view after each change.
A player's note may carry `kind`, `about`, `frame`, `from` and `newest`, which only a gathered note has.
A card button may carry the new host operation `fix-player-note`, whose argument names a game's folder and one of its notes.
A view that lists this change draws the start buttons on the card about what players said.
A view without it is sent that card with Not now alone, and an older home answers none of the three requests, so the window says that the messages could not be read.
