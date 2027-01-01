# Levels, maps and worlds

## Handmade, mixed or generated
| | The player gets | It costs | Use when |
|---|---|---|---|
| **Handmade** | Planned moments, a place to remember | Work for every minute of play | Story, teaching, puzzles, fair matches |
| **Mixed**: handmade pieces, new order | Surprise with good pieces | A set of pieces that all fit, then more pieces to stay fresh | Most games that want replay |
| **Generated** | Endless new places | Rules, checks and tuning. Sameness is the usual failure | The place itself is the toy: digging, exploring, building |

Start with mixed when the person says "different every time" (**Ours**). The makers of Dead Cells first tried full generation and called the levels illogical and chaotic. They moved to a fixed world plan, handmade rooms and a generator that joins them ([Dead Cells](https://deepnight.net/tutorial/the-level-design-of-dead-cells-a-hybrid-approach/)).

A big number of maps is not variety. Shuffling small parts is cheap and gives results that all feel alike, known as the "bowls of oatmeal" problem ([paper, 4.1.2 and 5.3](https://arxiv.org/pdf/2305.02131v1.pdf)). Add a few strong handmade pieces before adding more dice (**Ours**).

## Which generation method
| They describe | Method | Sketch | Known trouble |
|---|---|---|---|
| Rooms with planned moments | **Room kit on a path.** Lay the way through first, then fill the rest. Spelunky does it on a 4 by 4 grid ([textbook, 3.7.1](https://www.pcgbook.com/chapter03.pdf), [try it](https://tinysubversions.com/spelunkyGen/)) | `room-kit` | Side rooms may be cut off. For an endless runner, put the pieces in one line, harder ones later |
| Castle, office, bunker | **Cut a box in two, again and again** (BSP). Rooms never overlap and always join ([textbook, chapter 3](https://www.pcgbook.com/chapter03.pdf)) | `rooms` | Looks regular |
| Caves, mines, slime | **Cells that copy their neighbors** (cellular automata). Very fast | `caves` | Areas can be cut off, and you cannot ask for "five rooms" (same chapter) |
| Keys, shortcuts, small adventure | **Loops first** (cyclic). Draw a ring, then hang locks and one-way doors on it, as Unexplored does ([its maker's chapter](https://www.taylorfrancis.com/books/9781315156378/chapters/10.1201/9781315156378-11), [free walk-through](https://www.boristhebrave.com/2021/04/10/dungeon-generation-in-unexplored/)) | `loops` | Many cases written by hand |
| Islands, hills, wild land | **Layered noise**, with height and rain choosing the ground | `land` | No place knows about another, so no rivers or "3 to 5 lakes" by itself ([Red Blob Games](https://www.redblobgames.com/maps/terrain-from-noise/)) |
| Towns, pipes, ruins from tiles | **Matching tiles** (wave function collapse) | `tiles` | No big plan and loose pieces. Pin the exits first, and use other settings for each region, as Caves of Qud does ([its makers at GDC](https://gdcvault.com/play/1025913/Math-for-Game-Developers-Tile), [tips](https://boristhebrave.com/2020/02/08/wave-function-collapse-tips-and-tricks)) |
| Pick your next fight | **Map of choices**: walks that never cross, with rules for each row | `routes` | Needs limits, such as no hard fight early (**Ours**) |
| Trees, rocks, coins on the ground | **Random with a minimum gap** ([Poisson disc](https://www.cs.ubc.ca/~rbridson/docs/bridson-siggraph07-poissondisk.pdf)), not plain random | in `land` | Keep paths clear |

Two methods together are normal. Diablo used a different generator for each part of the game and pasted handmade set pieces into them ([study of its code](https://boristhebrave.com/2019/07/14/dungeon-generation-in-diablo-1)). Pick one, get it fun, then add.

A language model or image model is a poor level generator during play: slow, costly and hard to check. Use one while making the game, to suggest pieces a person then edits (**Ours**).

## Building by hand
- Test with plain boxes before art. Use the engine's own level editor, or a free one such as Tiled or LDtk for flat maps (**Ours**).
- For many large places, build from a kit. Skyrim's dungeons came from eight level designers and two kit artists, with seven kits for over 400 spaces ([Bethesda](https://gamedeveloper.com/design/skyrim-s-modular-approach-to-level-design)). Settle the grid size first: changing a kit after levels use it is painful ([same author](https://80.lv/articles/building-huge-open-worlds-modularity-kits-art-fatigue)).

## Worlds too big to load at once
Split into squares and load those near the player. Use the engine's own system first, such as World Partition in Unreal ([Epic](https://dev.epicgames.com/documentation/en-us/unreal-engine/world-partition-in-unreal-engine)). Generated land must then come from position and the map's settings alone, as in Factorio, because a square cannot see what is beside it ([Factorio](https://factorio.com/blog/post/fff-390)). Do none of this until the world stops fitting.

The way a world is made is the designer's choice. These tables are suggestions for this game, and the person can turn any of them down.

## What saves trouble with a generator
Offer these where they fit this game. None is a rule, and a game may want the opposite, such as maps nobody can repeat.
1. The same seed and settings give the same map. Give each job its own stream of chance; [luck.md](luck.md) says why.
2. Check each map with the player's real moves, keys included. Draw again if it fails, as Diablo did. Cap the retries and keep one safe handmade map for when they run out.
3. Show the seed on the pause or crash screen, so a bad map can be opened again.
4. Give the generator a version number and save it. A small change in an update changes every old world.

## Proof
Make 1,000 maps from 1,000 seeds: every one can be finished, and the slowest is quick enough for the loading screen. Then look at 20 side by side, not at the best one. Studies of generators sample thousands, because a few examples do not show all that a generator can make ([Smith and Whitehead](https://www.pcgworkshop.com/archive/smith2010analyzing.pdf)).
