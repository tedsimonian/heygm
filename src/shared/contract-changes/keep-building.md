# A plan's parts that follow each other

A game's view may carry `keepBuilding`: whether the parts of its plan follow each other, and why they wait for the person now (docs/game-path.md, "Keep building").
`inf:game:change` takes `keepBuilding`, the person's own choice for that game, and `inf:game:remember` takes it as the choice for new games, which the memory carries.
Adds the push `inf:game:building-changed`, which names a game whose parts went on or began to wait.
An older home sends no `keepBuilding`, so the Build page draws no switch and Settings says that the choice could not be saved, and an older window leaves the choice to the card that asks for a plan's approval.
