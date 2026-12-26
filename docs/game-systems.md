# The systems map

A systems map is one file in a game's own folder, `.heygm/systems.json`, that lists the game's systems, what they share, how each was built and which clashes the person decided to keep.
The crew reads it to say what a new or changed system does to the older ones, before anyone builds it.

The `game-systems` skill (`resources/runbooks/game-craft/skills/game-systems/SKILL.md`) holds its format and how to use it,
and `scripts/check-systems.mjs` beside it is the format's one definition.
The app itself does not read the map: a game that has one lists the script as a `rules` check in its game map, so HeyGM runs it on every version offered (`docs/game-map.md`).

## Who does what

- **The script** uses no model.
  It compares the map with the code and fails on a disagreement: a file no system claims, a use the map leaves out, a write from outside the owner.
  It lists design questions and never fails on one, since a clash can be on purpose.
- **The helper** judges the pairs the script names, and reports the few clashes a player would feel, with fixes.
- **The GM** puts them to the person on one card before work starts, with the picture the script draws.
- **The person** decides.
  The decision is kept under the clash's full name, which holds the systems in it, so the question comes back only when another system joins.

## Why the map is small

It holds only what the code cannot say: purpose, owners, decisions and the chosen technique (`built`).
Written overviews of a codebase did not help agents find files in a study of context files (<https://arxiv.org/abs/2602.11988>), so the map has none.

## Not covered

- The script reads code as text.
  It cannot read Unreal Blueprints or other binary files, or a name built while the game runs.
- It knows only the shared things the map lists.
  A direct call from one system to another, with nothing listed between them, is not seen.
- Fun is the person's to judge.
  A quiet check proves nothing about it.
