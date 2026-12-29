Adds the person's choice whether a second AI holds each version of a game against their vision (`docs/game-judge.md`): `inf:playtest:judge` saves it and answers the whole `PlaytestView`, whose optional `judge` says it.
A view whose home does not list this change gets no `judge` and shows no row for it.
An older view ignores the field, and its home judges as the person last chose.
