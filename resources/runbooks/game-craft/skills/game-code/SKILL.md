---
name: game-code
description: "Structure a game's code and pick its coding language: classes or components, data files, events, managers, GDScript or C# or C++, Blueprint or C++, and what a studio needs to take the game over. Use when starting a game's code, choosing a language, when a change keeps breaking other things, or before other developers join."
---

# Keep the code simple, normal and easy to take over

**Rule one: do not build structure before something needs it.** Write the most direct version that does this job. "We may need it later" is not a need. Google's reviewers hold the same line: solve the problem that exists now ([Google](https://google.github.io/eng-practices/review/reviewer/looking-for.html)).

Who decides, first match wins:
1. What the person or their studio asks for.
2. What this game's code already does.
3. The engine maker's own way.
4. This page.

Make these choices yourself. Report each one in a plain sentence with its reason, so the person can change it. Lines marked **Ours** are this project's judgment.

To pick or change a language, open [languages.md](languages.md). Before the first real code of an online, simulation, turn-based or ability-heavy game, open [by-game.md](by-game.md).

## Add it only when
| Structure | The need that earns it |
|---|---|
| Split one class into components | Two different things need the same ability, or one class does unrelated jobs and changing one breaks another. Components add wiring, so do not start there ([Nystrom](https://gameprogrammingpatterns.com/component.html)) |
| Inherit from your own class | The child is always a full kind of the parent. Keep it one level deep; past that, combine parts (**Ours**). Inheriting from the engine's own classes is normal |
| Interface or abstract class | A second real version exists in this job |
| Event or signal | The sender should not know who listens. Otherwise call the function |
| Global manager, singleton or autoload | The whole game has one, and it changes only its own data, such as sound or saving ([Godot](https://docs.godotengine.org/en/stable/tutorials/best_practices/autoloads_versus_regular_nodes.html)) |
| Data file for numbers and content | The person tunes it, or a third item of the same kind arrives (**Ours**) |
| State machine | Two on/off flags can both be true when they must not be (**Ours**) |
| Reusing objects, packed data, or an entity component system (ECS) | A measurement shows this exact cost. An engine built on ECS, such as Bevy, is the exception |
| Separate modules or assemblies | Waiting for builds hurts, or separate teams need a wall. Unity says its single default works for small projects ([Unity](https://docs.unity.com/en-us/engine/6000.7/manual/programming-environment/script-compilation/assembly-definition-files/assembly-definitions-intro)) |

When you do add many of one kind, such as weapons, cards or enemies, give each fact one home. Everything about one item sits in its own entry, and its text on screen is built from its numbers. A boss or other special one is an entry too: the rules never ask for it by name.

One large, clear class can be right. Celeste shipped with a player class of about 5,400 lines ([80 Level](https://80.lv/articles/celestes-movement-code-available-on-github)). Length alone is no reason to split.

When a need does arrive, change the structure in its own step, with the game playing the same before and after. Then add the feature.

## Decide these early, only if the game has them
They are the exception to rule one because they reach into everything: online play, web or phone release, saved games, and more than one language. If the plan names one, make the smallest choice that keeps it possible. If it does not, build nothing for it.

## Test builds
Code that answers one question may be rough. Keep it on its own branch and throw it away. If the person keeps the idea, write it again properly.

## Follow the engine
| Engine | Its normal way | What bites a team |
|---|---|---|
| Godot | Small scenes that work alone. A parent sets up its children; a child sends signals up ([Godot](https://docs.godotengine.org/en/stable/tutorials/best_practices/scene_organization.html)). [GDScript style](https://docs.godotengine.org/en/stable/tutorials/scripting/gdscript/gdscript_styleguide.html), with types written | Paths that reach into another scene's nodes break when it moves |
| Unity | Small scripts on prefabs; fixed data in ScriptableObjects, which also cuts merge conflicts ([Unity](https://unity.com/how-to/separate-game-data-logic-scriptable-objects)) | One huge scene that everyone edits; missing `.meta` files; spaces in file names ([Unity](https://unity.com/how-to/organizing-your-project)) |
| Unreal 5 | Actors made of components; [Epic's C++ standard](https://dev.epicgames.com/documentation/en-us/unreal-engine/epic-cplusplus-coding-standard-for-unreal-engine) and [asset names](https://dev.epicgames.com/documentation/en-us/unreal-engine/recommended-asset-naming-conventions-in-unreal-engine-projects) | Blueprints do not merge like text, so one person edits each at a time. A hard reference loads the other asset too ([Epic](https://dev.epicgames.com/documentation/en-us/unreal-engine/referencing-assets-in-unreal-engine)) |
| Others | The maker's own sample project and style page | Copying Unity habits into an engine that works another way |

## Ready for other developers
A studio should be able to open the game and find nothing surprising. That takes six things and no more:
- The engine version is fixed in the project, and generated files stay out of Git.
- Files sit where that engine's developers look first.
- The code passes the usual formatter for that language. Do not write a new tool for style. If the game already has `.heygm/game-map.json`, add the formatter there as the game-map skill says. If it has none, do not make one for this.
- Tests check the amount, not only that something changed. "Health went down" still passes when a weapon does almost no damage. Then play the finished build once, through every menu: rule tests cannot see a menu that never closes.
- Names say what a thing is in the game. Comments say why, not what.
- One short `README.md`: how to open, run, test and export; where things live; which language and why; anything odd on purpose.

If one is missing in a game that already runs, fix it when you are there for another job, or when the person says a team is coming.
