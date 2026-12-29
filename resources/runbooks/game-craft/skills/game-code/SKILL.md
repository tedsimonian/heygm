---
name: game-code
description: "Facts for choosing a game's coding language: GDScript, C# or C++ in Godot, Blueprint or C++ in Unreal, Unreal 6, or moving a slow part to a faster language. Use only for that choice."
---

# Language facts that are easy to get wrong
Checked 2026-12-26 for Godot 4.8, Unity 6.7 and Unreal 5.9.

- **Godot C#** cannot export to the web in Godot 4. Android and iOS are experimental ([Godot](https://docs.godotengine.org/en/stable/tutorials/scripting/c_sharp/index.html)).
- **Godot C++** must be built for each platform. On the web it needs Extensions Support and special server headers ([Godot](https://docs.godotengine.org/en/stable/tutorials/export/exporting_for_web.html)).
- **Unity:** C# for everything. For a slow part, Burst before Entities, and C++ only for an existing library.
- **Unreal 5:** rules in C++, tuning and looks in Blueprint on top ([Epic](https://dev.epicgames.com/documentation/en-us/unreal-engine/coding-in-unreal-engine-blueprint-vs-cplusplus)). Blueprint only is fine for a person who does not code, and to ship.
- **Unreal 6** will have no Blueprints and no Actors ([Epic, November 2026](https://www.unrealengine.com/news/an-update-on-blueprints-and-the-path-to-ue6)). Early Access is planned for the end of 2027 ([Epic](https://www.unrealengine.com/news/state-of-unreal-2026-top-news-from-the-show)). Start on Unreal 5, build nothing for 6, and tell the person once if they plan to work on the game for years.

**Move a part to a faster language** only after a measurement in an exported build names that part and a better method failed. Move only the slow calculation, then check it gives the same answers, faster.
