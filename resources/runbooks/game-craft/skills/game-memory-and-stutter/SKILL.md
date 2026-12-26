---
name: game-memory-and-stutter
description: "Plan memory use and prevent stutter in any engine: first-use shader hitches, loading during play, garbage collection, spawn bursts, memory growth and server cost. Use when setting budgets, before adding many assets or enemies, or when a game freezes, grows in memory or is closed by the phone."
---

# Budget early, measure, then fix

This covers causes and memory. Use the frame pacing skill for capture method and quality scaling, and the engine's own skill for exact tools. Lines marked **Ours** are this project's judgment.

## 1. Set a budget before making assets
- Time per frame is 1000 divided by the target frame rate: 16.7 ms at 60, 33.3 ms at 30.
- Write a memory limit for the weakest supported device and split it by textures, models, sound, code and spare room. **Ours.** Measure a real scene, then correct the split.
- On Android, Google calls a session slow when over 25% of frames miss 50 ms, and also reports a 34 ms version ([slow sessions](https://developer.android.com/games/optimize/vitals/slow-session)). These are floors, not goals.

## 2. Match the symptom to a cause

| What the player sees | Likely cause | First thing to try |
|---|---|---|
| Freeze the first time an effect appears | Graphics code is prepared during play | Prepare it while loading. Epic says one case can cost tens of milliseconds or more ([Epic](https://www.unrealengine.com/en-US/tech-blog/game-engines-and-shader-stuttering-unreal-engines-solution-to-the-problem)) |
| Freeze when entering an area | Files load while the game waits | Load in the background, earlier |
| Regular short freezes | Garbage collection, the clean-up of memory no longer used | Stop creating throwaway objects every frame. Spread the clean-up across frames ([Unity](https://docs.unity.com/en-us/engine/6000.7/manual/analysis/performance-memory/managed-memory/incremental-garbage-collection)) |
| Freeze when a wave arrives | Too much created at once | Create a few per frame. Epic's example uses 5, not 30 ([Unreal](https://dev.epicgames.com/documentation/en-us/unreal-engine/common-memory-and-cpu-performance-considerations-in-unreal-engine)) |
| Slow only in crowds | Collision, animation or per-frame checks | Use simple shapes, update far things less, react to changes ([Epic hitch talk, reported](https://wccftech.com/unreal-engine-declares-great-hitch-hunt-rid-games-stutters/)) |
| Jerky motion at a good frame rate | Physics and drawing out of step | Fixed physics step, blend the last two states, cap catch-up ([Fix Your Timestep](https://gafferongames.com/post/fix_your_timestep/)) |
| Slower the longer you play | Memory growing or breaking into small gaps | Repeat one route and compare memory after each lap |
| Phone closes the game in the background | Too much memory held | Drop what can be reloaded ([Android memory](https://developer.android.com/games/optimize/memory-overview)) |

A symptom suggests a cause. A measurement proves it.

## 3. Fix in this order
1. **Measure** the worst real case. Riot used nine bots and a large team fight ([Riot](https://www.riotgames.com/en/news/random-acts-optimization)).
2. **Understand** why the code does that work. Riot found 31,500 of about 38,000 animated values never changed over time, so most lookup tables were waste. The fix made that function about 3 times faster and saved about 750 KB.
3. **Change one thing**, then measure again and look at the picture. Riot's first attempt made effects jagged.

## 4. Use these tools with care
- **Reusing objects (a pool).** Good for things made and removed often. Set every field again on reuse. A pool too big wastes memory; one too small runs out ([Object Pool](https://gameprogrammingpatterns.com/object-pool.html)).
- **Packing data together.** Can be very fast for thousands of similar things. Do it only after a measurement shows memory access is the problem ([Data Locality](https://gameprogrammingpatterns.com/data-locality.html)).
- **Doing less often.** VALORANT animated every fourth server frame and cut that cost by about 75% ([Riot](https://www.riotgames.com/en/news/valorants-128-tick-servers)).

## 5. Online games and scale
- Decide the network method before building combat. Rollback needs the same result from the same inputs, plus fast save and replay of game state. Adding it late took one studio about 8 person-years; Skullgirls planned early and took about 2 weeks ([netcode article](https://words.infil.net/w02-netcode-p5.html)).
- Test at full load. A VALORANT server frame took about 1.5 ms alone and 5.7 ms with 168 games on one machine (Riot, same post).
- Offer a no-server design first when the idea allows it. **Ours.**

## 6. Web
- Load the menu and first level first, the rest in the background. Show progress ([Poki](https://developers.poki.com/guide/easy-access)).
- People's attention drifts at around 10 seconds of waiting ([CrazyGames](https://docs.crazygames.com/resources/getting-to-the-first-frame/)).

## Before saying it is fixed
Use an exported build on the weakest supported device. Play once from a clean install with saved graphics data cleared, then play again. Repeat the route at least ten times and compare memory (**Ours**). Give before and after numbers, the device and the build. If a device was not used, say "not tested".
