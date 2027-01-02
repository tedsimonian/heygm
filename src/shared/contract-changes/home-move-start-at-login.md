The Ready and the arrival of a GM's move carry whether the GM starts when its new computer signs in.
A computer that runs work answers `gm:home:ready` with `canStartAtLogin` when it can set that, and `gm:home-move:ready` passes it on, so the window offers the choice.
`gm:home-move:start` accepts an optional fourth argument, the choice, and takes null for its third when no address was given; the move's list of files carries the choice as `startAtLogin`.
The destination sets Start at login there before it starts the GM, and puts it back if the move is undone.
A destination or a home without the change offers no choice, and a move that carries none leaves Start at login there as it is.
