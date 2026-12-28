# The GM names a game task's work area

The home stage has a place for each area of a game's work, but a task stood at Code unless the person had made a tag with the area's exact name, so all work piled up there.
`spawn_crewmate`'s `shape` and `create_task` take `area`, and a plan card's part takes `area`, from the list in `src/shared/workAreas.ts`.
The rule and what belongs in each area have one home, the `shape` group's description; `create_task` and `parts` point to it.
Ted asked for the sorting to be fixed on 2026-12-27.
The model names the area in a call it already makes, so no request is added.
