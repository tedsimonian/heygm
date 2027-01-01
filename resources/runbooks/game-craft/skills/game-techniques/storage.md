# Data files and databases

Most games need no database. Ask who writes the data, how much there is, and who else must see it.

| The data | Keep it in | Move on when |
|---|---|---|
| Rules and content: items, enemies, levels, words | The engine's own data files, or JSON or a table, in Git | Hundreds of rows edited by several people: a spreadsheet that exports to those files |
| One player's progress | A save file ([saving.md](saving.md)) | Saves take long enough to feel, or you must look things up inside one |
| Very many things that change a few at a time, on one computer: a big world, a sports league, years of history | **SQLite**, one file, nothing to install or run | Many computers must write to it |
| Accounts, items people own or trade, shared worlds | **PostgreSQL**, or a game service that brings its own store | Measured load says so |
| Live rankings, who is online | The game service's own feature, or a memory store such as Redis, copied to the database now and then | |
| Pictures, sounds, uploads | Files or file storage, never inside a database (**Ours**) | |

Why these:
- SQLite's makers list game consoles and app files among its good uses, and send you to a server database once many clients write over a network ([SQLite](https://sqlite.org/whentouse.html)). A change either lands whole or not at all, even if the power fails ([atomic commit](https://www.sqlite.org/atomiccommit.html)).
- Coins and items need changes that happen together: take the coin and give the sword, or do neither. Google's advice for games puts them in one database with transactions, because trades across split databases are a common way to copy items. It keeps fast rankings in memory ([Google](https://docs.cloud.google.com/spanner/docs/best-practices-gaming-database)).
- AWS suggests a key-value store for player profiles and inventories, with transactions ([AWS](https://aws.amazon.com/blogs/gametech/player-profiles-to-leaderboards-choosing-the-right-aws-database-part-1/)). Both work. Pick PostgreSQL first because it is common and can be moved to another host (**Ours**).
- Nakama, an open source game server, runs on a PostgreSQL-style database ([Nakama](https://heroiclabs.com/docs/nakama/getting-started/architecture/)). Look at a ready service before writing your own.

## Rules
- A game on the player's computer never talks to the database directly, and never holds its password. It asks a server, and the server checks.
- Anything others can lose to is decided on the server. Everything stored on the player's computer can be changed ([Unity](https://unity.com/blog/games/persistent-data-how-to-save-your-game-states-and-settings)).
- A server means a monthly bill, updates, backups and private data. Say so and ask first. Offer a version without one.
- How players connect belongs to `game-multiplayer`, if you have that skill.

## Proof
Content: a check opens every data file and fails on a missing name or a wrong type. Database: change the layout on a copy that holds old data. Trades: break the connection in the middle, and nothing is lost or doubled. Bring one backup back for real.
