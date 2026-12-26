# What some kinds of game need in their code

Read one row. These needs come from the kind of game, so they are not overengineering **when the game really has them**. Lines marked **Ours** are this project's judgment.

| The game | Give it this | Not before |
|---|---|---|
| Fast online duels (rollback) | Rules run in fixed steps and give the same result from the same presses. The whole match state can be copied and put back. Drawing only reads it | Online play is in the plan. Then decide before combat: see `game-memory-and-stutter`, part 5 |
| Online strategy with many units (lockstep) | Send commands, never positions. Same steps, same random seed, and a regular check that every computer agrees. One deer slightly out of place grew into a different match in Age of Empires ([developers](https://www.gamedeveloper.com/programming/1500-archers-on-a-28-8-network-programming-in-age-of-empires-and-beyond)) | Online play is in the plan |
| Factory, colony, city | Rules apart from drawing, in fixed steps. Update far or idle things less | Packed data or ECS waits for a measurement at the planned size |
| Turn-based, roguelike, card game | Make each action its own object, so the player and the computer use the same "move" or "play card" ([Nystrom's talk, notes](https://steemit.com/roguelikecel/@markgritter/roguelike-celebration-bob-nystrom-on-architecture)) | Undo and replay, until a player can use them |
| Many items that mix abilities | Build items from parts, not a family tree. Caves of Qud does this so a sword can also be a shield ([its developer](https://softwareengineeringdaily.com/wp-content/uploads/2025/01/SED1801-Caves-of-Qud.txt)) | A handful of fixed items. Plain code is fine |
| Many spells, buffs and boosts | Effects as data that designers can add. For Honor did this to try ideas faster ([Ubisoft talk](https://gdcvault.com/play/1024580/Modify-Everything-Data-Driven-Dynamic)). In Unreal, look at its [Gameplay Ability System](https://dev.epicgames.com/documentation/en-us/unreal-engine/understanding-the-unreal-engine-gameplay-ability-system) first | A few abilities. Its setup costs more than it saves (**Ours**) |
| Online hero shooter | The server decides. Overwatch used ECS for its variety of gameplay and its network play ([Blizzard talk](https://www.gdcvault.com/play/1024001/)) | Copying a big studio's ECS into a small shooter |
| Open world | Areas load and unload on their own, tried early with rough blocks (**Ours**) | The world is bigger than one scene can hold |
| Platformer or single-player action | One player class with clear states. Nothing more to start (**Ours**) | |
| Puzzle, story, idle, party | Plain code. Levels and words in data files or the story tool (**Ours**) | |

No row fits, or the game is offline and small: write plain code the engine's way.
