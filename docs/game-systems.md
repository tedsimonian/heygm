# How a game's systems fit

A systems map is one file in a game's own folder, `.heygm/systems.json`, that lists the game's systems, what they share, and the clashes the person chose to keep.
A script compares it with the code, says what a change reaches and where two systems clash, and uses no model.

The `game-systems` skill (`resources/runbooks/game-craft/skills/game-systems/SKILL.md`) shows a helper the format,
and `scripts/check-systems.mjs` beside it is the format's one definition.
The app itself does not read the map.

## What it finds

- **Disagreements**, which fail the script: a file no system claims, a use the map leaves out, a write from outside the system that owns a value.
- **Design questions**,
  which never fail it,
  since a clash can be on purpose:
  two systems that give the same thing,
  two that set the same state,
  a resource that feeds itself,
  a calm system and a tense one at the same moment.
- **Reach**: with `--touch` or `--changed`, which other systems feel the change, and which shared things are in the save file.

A kept clash carries the names of the systems in it, so the question comes back only when another system joins.

## Its neighbours

- The notebook keeps decisions and their reasons, and how a system was built (`docs/game-notebook.md`).
- The judge holds a version against the person's vision (`docs/game-judge.md`).
- **How it connects** draws what the game's data points at: which enemy drops a sword (`docs/game-editors.md`).
  The systems map covers code: which system may change the gold.
- Advice on making systems fit is a lesson for people on the docs site (`website/src/content/docs/learn/parts-together.mdx`), not text a helper reads.

## Limits

- The script reads code as text.
  It cannot read Unreal Blueprints or other binary files, or a name built while the game runs.
- It knows only the shared things the map lists.
- Whether two systems are fun together is the person's to judge.
