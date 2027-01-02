A home moving its GM asks `gm:home:holds` with up to `STANDBY_FILES_PER_ORDER` files, each with its path, size and SHA-256, and the computer answers which of them it lacks, by their place in the list, as a kept copy's `gm:standby:lacks` answers.
A file an earlier move that never reached the stop left there with the same path, size and SHA-256 is taken into the new move and is not lacking; one left with other bytes is removed.
`gm:home:ready` answers `leftBytes`, the bytes those earlier moves left there, which the Ready list counts as room.
`gm:home:abandon` takes `cancelled`: the person cancelled the move, and every folder an earlier unfinished move left there goes too.
A home asks `gm:home:holds` and sends `cancelled` only to a computer whose hello lists this change; an older computer gets neither, and a move to it starts from the beginning as before.
