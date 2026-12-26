# Pick the coding language

Checked 2026-12-26 for Godot 4.8, Unity 6.7 and Unreal 5.9. Check the maker's page again for another version.

1. **Known language.** The person or studio writes code and has a favorite the engine supports: use it.
2. **Where it ships.** Cross out any language that cannot reach a platform in the plan. Do this before the first script.
3. **The engine's main language.** Otherwise use it for everything.
4. **A faster language for one part.** Only after a measurement names that part and simpler fixes failed.

"This game will be big" or "C++ is faster" is no reason on its own. The engine's own heavy work already runs in fast code, whichever language calls it ([Godot](https://docs.godotengine.org/en/stable/tutorials/performance/cpu_optimization.html)).

## Godot
| Language | Use it | Limits |
|---|---|---|
| GDScript | The default. Write the types: Godot runs typed code faster and catches more mistakes ([types](https://docs.godotengine.org/en/stable/tutorials/scripting/gdscript/static_typing.html)) | Slow at heavy calculations in its own loops |
| C# | The person knows C#, or a needed .NET library exists | **Cannot export to the web in Godot 4.** Android and iOS are experimental. Needs the .NET edition of the editor ([platforms](https://docs.godotengine.org/en/stable/tutorials/scripting/c_sharp/index.html)) |
| C++ (GDExtension) | One measured calculation, or an outside library | Must be built for each platform. Godot calls C++ the hardest to deliver to players. On the web it needs Extensions Support and special server headers ([web](https://docs.godotengine.org/en/stable/tutorials/export/exporting_for_web.html)) |

Languages can be mixed in one project. Two are harder to hand over than one, so mix only for a reason above.

## Unity
C# for everything. If a measured part is too slow, take the first step that fixes it (order is **Ours**):
1. Do less: fewer checks, fewer throwaway objects, a better method.
2. Burst with jobs. It turns C# into fast machine code, but only a subset: no managed objects ([Burst](https://docs.unity.com/en-us/engine/6000.7/manual/programming-environment/script-compilation/burst/introduction-to-burst)).
3. Entities (ECS), when thousands of similar things are the game itself.
4. C++ only for an existing library or a device feature.

## Unreal 5
| Choice | Use it |
|---|---|
| C++ base, Blueprint on top | The default when a C++ compiler is installed. Epic calls it the best way to combine them. Rules live in C++, which is text and can be compared and merged. Tuning, content and looks live in Blueprint ([Epic](https://dev.epicgames.com/documentation/en-us/unreal-engine/coding-in-unreal-engine-blueprint-vs-cplusplus)) |
| Blueprint only | A person who does not code and wants to change the game by hand, a quick test, or no compiler. It is fine to ship: Clair Obscur: Expedition 33 was about 95% Blueprint with four programmers ([Game Developer](https://www.gamedeveloper.com/programming/unreal-engine-6-to-remove-blueprints-and-actor-gameplay-framework-from-the-beginning), [talk report](https://abit.ee/en/games/clair-obscur-expedition-33-game-development-unreal-engine-blueprints-sandfall-interactive-gdc-2026-i-en)) |

Move a Blueprint part to C++ when Unreal Insights shows it is slow. Usual suspects: big loops, large data, and many copies that run every frame. First try a timer or an event in place of Tick. Blueprint cannot use several threads.

**Unreal 6 changes this.** Epic says Unreal 6 will have no Blueprints and no Actor framework, from Early Access on; gameplay moves to a language called Verse ([Epic, November 2026](https://www.unrealengine.com/news/an-update-on-blueprints-and-the-path-to-ue6)). Early Access is planned for the end of 2027 ([Epic, June 2026](https://www.unrealengine.com/news/the-road-to-ue-6)). Reports say C++ gameplay classes go too ([Inven](https://www.invenglobal.com/articles/28098/epic-games-will-remove-blueprints-and-actors-from-unreal-engine-6)), so C++ is no shelter. Epic continues Unreal 5 support and plans AI conversion tools. A game made now starts and ships on Unreal 5. Tell the person once if they expect to work on it for years. Build nothing for Unreal 6 today.

## Other engines
- **Defold:** Lua. Its native extensions are for device features and heavy calculations ([Defold](https://defold.com/manuals/extensions/)).
- **Web page, Three.js, Phaser, Babylon.js, PlayCanvas:** TypeScript for a game that will grow, plain JavaScript for a tiny one (**Ours**). WebAssembly only for a measured part.
- **One main language** (GameMaker, LÖVE, MonoGame, Bevy, Ren'Py and most others): use it.
- **No-code tools** (GDevelop, Construct): events first, script only where events cannot do it (**Ours**).

## Before moving a part to a faster language
1. Measure in an exported build, on the weakest device in the plan, at the busiest moment.
2. Fix the method first: do it less often, for fewer things, or not at all.
3. Move only the slow calculation. Pass in plain numbers and lists, and get plain results back.
4. Run the same check on the old and the new version. Same answers, measured faster, on every platform in the plan. If not, go back.
