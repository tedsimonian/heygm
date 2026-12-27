# Enemy brains and finding a way

## Choosing what to do
Take the first row that is enough. The comparison comes from an overview in [Game AI Pro](https://www.academia.edu/71145504/Behavior_Selection_Algorithms_An_Overview); the order is **Ours**.

| The enemy | Use | Trouble |
|---|---|---|
| Follows a pattern a player learns | A fixed script or a timeline | None. Many great bosses are this (**Ours**) |
| Has a few moods: patrol, chase, flee | **States** | Too many arrows between states |
| Has many skills, shared by several enemies | **Behavior tree**, using the engine's own if it has one | Can flip back and forth between two actions |
| Weighs many needs, as in The Sims or a strategy economy | **Scores** for each action (utility) | Hard to tune, less predictable |
| Must surprise by combining actions, as in F.E.A.R. | **Planner** (GOAP or HTN) | Designers lose control; it can break planned scenes |

An enemy is fun when the player can read it. Show what it is about to do before making it smarter (**Ours**). A language model may write lines for a talking character. It should not run a fight: slow, costly and different every time (**Ours**).

## Finding a way
| The game | Use |
|---|---|
| Open ground, few walls | Walk straight, slide along walls |
| Tiles or a grid | A* on the grid |
| 3D or free-form ground | The engine's navigation mesh. Fewer points than a grid, so it is faster ([Amit Patel](https://theory.stanford.edu/~amitp/GameProgramming/ImplementationNotes.html)) |
| A crowd with one goal, as in tower defense | **Flow field**: one map of arrows from everywhere to that goal ([Red Blob Games](https://www.redblobgames.com/blog/2024-04-27-flow-field-pathfinding/)) |
| A squad | One path for the leader, the rest keep formation (Amit Patel) |

Look for a new way a few times each second or when the target moves, not every frame. Spread many searches over several frames (**Ours**).

## Proof
Drop 100 enemies at random spots in every level: each reaches the player or gives up cleanly, and none stands still in a corner. Measure the time at the largest crowd. Then ask a tester what the enemy was about to do.
