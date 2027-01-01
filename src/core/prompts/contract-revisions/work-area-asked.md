# A game's work names its area, or is not filed

On Windows a real model answered "Start with Art: draw a coin picture" with a `spawn_crewmate` that left the optional `shape.area` out, so the picture stood at Code with a helper called only "Helper" (2026-12-28).
`area` is now a parameter of its own on `spawn_crewmate`, beside the goal, with the rule in its description; a call that still names it in `shape` reads the same.
In a project that is a game, `spawn_crewmate` and `create_task` file nothing without it and answer with the areas to pick from, and a plan card's part of a game is refused the same way.
A review, another try of a task that has an area, and work outside a game name none.
The rule's one home is the `area` parameter; `create_task` and `parts` point to it, and the refusals repeat it only where it was missed.
The fixed context grows by about fifteen tokens; the rule moved out of the `shape` group's description.
