# How a game's rounds went

Adds the read `inf:game:rounds`, the numbers of every round of building of every game, and the change `inf:game:round-answer`, which answers the card about a game's last round and may start the helper that adds a check (docs/game-path.md, "How a round went").
A game's view may carry `roundDone`, the last round's numbers and its one thing to fix, until the person answers its card.
A view without this change shows no card, and an older home sends none and answers neither request, so Usage leaves its table of rounds out.
