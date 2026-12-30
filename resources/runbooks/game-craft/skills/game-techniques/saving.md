# Saving

This page picks the kind of saving.

## Where the player comes back
| | Player gets | Sketch | Fits |
|---|---|---|---|
| **Saves by itself at checkpoints** | Nothing to think about; a short stretch again | `save-checkpoints` | Action, platformer, story |
| **Save when you like, plus autosave** | Full control. Some reload until luck is good | `save-anywhere` | Role-playing, strategy, building |
| **One save for the run** | Every choice counts | `save-run` | Runs that are meant to be lost |

Whatever the kind, **let people stop at any moment.** That is not the same as undoing a mistake: a save made on quitting and removed when loaded keeps the danger ([Sirlin](https://www.gamedeveloper.com/design/saving-the-day-save-systems-in-games)). Checkpoints alone shut out people who can only play in short bursts, so the advice is both [autosave](https://gameaccessibilityguidelines.com/provide-an-autosave-feature/) and [manual save](https://gameaccessibilityguidelines.com/provide-a-manual-save-feature/).

If a run's save is removed on loading, a crash destroys the run. Remove it when the run ends instead, and accept that a few people will copy the file (**Ours**).

## What to write down
Save facts, not the scene: who, where, what is owned, what is done.

| World | Save |
|---|---|
| Fixed levels | Level name, player, and a short list of what changed |
| Generated | Seed, generator version, and only what the player changed. One maker keeps a single bit for each untouched tree or rock ([Shining Rock](https://shiningrocksoftware.com/2021-01-13-save-and-load/)) |
| Fully rebuilt by the player | The changed squares of the map, whole |
| Simulation | Everything the rules read, including the state of each stream of chance |

Things to buy, drop tables and texts belong to the game, not the save. Save their names, so an update can rebalance them.

## File
- Start with **one readable text file (JSON)** for each slot. It is easy to look into and to fix.
- Move to the engine's binary form when files get big or slow. JSON is larger and lacks types such as vectors and colors ([Godot](https://docs.godotengine.org/en/stable/tutorials/io/saving_games.html)).
- Settings such as volume live in their own file. Unity's PlayerPrefs is for those, and its maker says it is not made for game states ([Unity](https://unity.com/blog/games/persistent-data-how-to-save-your-game-states-and-settings)).
- **Never load a save with something that can run code.** Players share saves. That rules out .NET's BinaryFormatter ([Microsoft](https://learn.microsoft.com/dotnet/standard/serialization/binaryformatter-security-guide)) and Godot resource files that were not checked ([GDQuest](https://www.gdquest.com/library/save_game_godot4)).
- In Unreal, save without stopping the game: Epic recommends `AsyncSaveGameToSlot` ([Epic](https://dev.epicgames.com/documentation/en-us/unreal-engine/saving-and-loading-your-game-in-unreal-engine)).
- Write beside the old file, then swap. Keep the last good copy.
- Hiding or encrypting a save does not stop cheats. In a solo game, let people cheat (**Ours**). Where it hurts others, the server keeps the record.

## In a browser
Use IndexedDB. The older localStorage holds about 5 MB of text and blocks the game while it writes ([web.dev](https://web.dev/articles/storage-for-the-web)). Safari removes a site's stored data after seven days of use in which the player did nothing on that site, unless they added it to the home screen ([WebKit](https://webkit.org/blog/10218/full-third-party-cookie-blocking-and-more/)). So ask the browser for lasting storage, and offer "download my save" in any game longer than one sitting (**Ours**).
On itch.io, games share one domain, and each upload can sit in a new folder. How saves are named is up to the engine ([itch.io staff](https://itch.io/t/1171960/how-does-itchio-store-save-data)). Use one fixed name with the game's own title in it, and check that a save survives an update.

## Local or cloud
Local always comes first: the game must save with no internet. Add the cloud only when people will play on two devices, or a store gives it for free.

| Sold on | Use | Know |
|---|---|---|
| Steam | Auto-Cloud: a setting, no code | Syncs before start and after exit. Keep graphics settings out of it, and split big saves into files that change and files that do not ([Valve](https://partner.steamgames.com/doc/features/cloud)) |
| Google Play | Saved games | 3 MB for each save. Works offline and syncs later ([Google](https://developer.android.com/games/pgs/savedgames)) |
| Epic, other stores | That store's own cloud saves | Read its page for today's limits |
| Web, or across stores | Needs accounts and a server you run or rent | A cost each month and private data to protect. Ask first |

**Two devices will disagree one day.** Save the time played and the date in the file. When neither copy is clearly newer, show both and let the player pick. Never drop one silently. Google also says the player usually decides.

## Proof
Save, quit, load: the state is equal, field by field. Stop the game by force while it saves, 50 times: a good save is always there. Load a save from the last public version. Cut a save in half: the title screen still opens. For the cloud, play on two computers with one offline, then join them.
