---
name: game-multiplayer
description: "Plan, build and test a game for more than one player, in any engine: same screen, friends online, or ranked. Use when choosing how players connect (netcode), who hosts, servers and their cost, cheating, matchmaking, lag, or when players see different things, jump back, or get disconnected."
---

# Make a game people can play together

Playing online changes how the whole game is built. Decide early, prove it with two plain boxes, and test on a bad connection from the first week.

Two studios show the price of waiting. One added rollback to a finished fighting game: about 8 years of work for one person. Another planned for it: about 2 weeks ([netcode costs](https://words.infil.net/w02-netcode-p5.html)). The makers of Ship of Fools reworked a year of content after building for one couch first, and say to keep online play in mind from the start ([Unity](https://unity.com/blog/games/couch-co-op-multiplayer-ship-of-fools)).

Lines marked **Ours** are HeyGM's judgment, not a source's.

## 1. Pick the smallest kind that keeps the promise

Ask what the players do *to each other*. Then offer the first row that fits, with your reason. The person decides.

| Kind | Good for | Work and running cost (**Ours**) |
|---|---|---|
| Same screen | Party, couch co-op, first versions | Least. No servers. Some stores can stream it to a friend |
| Take turns, or play a friend's saved run | Cards, puzzles, racing ghosts | Small. A simple online store of moves |
| Friends online, one player hosts | Co-op, party, survival | Medium. No game servers of your own |
| Strangers online, ranked | Shooters, fighting, sports | Most. Servers, cheating, matchmaking, and enough players online at once |

Strangers-only games need a crowd every hour of the day. Offer bots, friends or solo play so the game still works when nobody is there (**Ours**).

Write the answers in the game's plan: kind, most players in one match, joining late or not, playing between different devices or not, and what happens when the host leaves.

## 2. Pick the netcode

Netcode is how two computers agree on what happened. Open [choosing](references/choosing.md) for the four ways, who hosts, and how players find each other. Do this before building movement or fighting.

Use what the engine or its maker already offers before writing your own. Read the engine's own multiplayer page for the version in use.

## 3. Rules that hold for every online game

1. **One computer decides.** Players send what they *press*, never what *happened*. "I pressed fire" is fine. "I hit you for 90" is not. Valve, Godot and Roblox all say the same: the server must not trust the player's computer ([Valve](https://developer.valvesoftware.com/wiki/Source_Multiplayer_Networking), [Godot](https://docs.godotengine.org/en/stable/tutorials/networking/high_level_multiplayer.html), [Roblox](https://create.roblox.com/docs/scripting/security/security-tactics)).
2. **Number every press and send the last few again** in each message. Skip numbers already used. In HeyGM's own trial of 100 jumps on a bad connection, sending once lost 12, repeating without numbers counted 698, and repeating with numbers counted exactly 100.
3. **Check every message:** its size, how often it comes, and whether that player may do that now.
4. **Do not send secrets.** If a player's computer knows where the hidden enemy is, a cheater does too.
5. **Move your own player at once,** then fix it gently if the deciding computer disagrees. Draw the others slightly in the past so they move smoothly.
6. **Run the rules on a fixed step,** apart from drawing. Keep random numbers in one seeded place.
7. **Compare versions when players connect.** Send the build number and a rules number first. If they differ, say "Update your game to play together" and stop. Never let two versions play silently.
8. **Never show players each other's internet address** if a relay can carry the match instead.
9. **Any chat or voice needs mute, block and report** before strangers meet. Stores have rules for this ([Xbox](https://learn.microsoft.com/en-us/gaming/gdk/_content/gc/policies/xr/xr015)). Fixed phrases or pings are a safer start (**Ours**). Tell the person to check the rules for children and privacy where they sell.

For coming back after a disconnect, seats, shared rewards and joining late, open gamedev-craft-coop.

## 4. Prove it with two boxes

Before art or levels: two players, one room, one box each, one thing they both can take. Both see the same winner. It must work with the `home` setting in step 5. If it does not feel good now, more content will not fix it.

## 5. Test it

Open [testing](references/testing.md) for the ladder of tests. The heart of it is a bad connection. Two copies on one computer have a perfect one, which hides most problems.

```sh
node scripts/bad-network.mjs --listen 7001 --to 127.0.0.1:7000 --preset phone --seconds 60
```

Point the game at port 7001 rather than 7000. Add `--tcp` for WebSocket games. It works with any engine, needs Node 20 or newer, and prints what was lost and how much data each player used. It cannot sit inside a store's relay; `testing.md` says what to use then.

## 6. Report honestly

Say for each: **passed**, **failed** or **not tested**.
- Two copies on one computer.
- Each connection setting: home, phone, bad, and a five second cut.
- Two real computers on two different internet connections.
- The full number of players, and whether they were people or bots.

Two copies on one computer never count as "tested online". Before any paid server, service plan or account, say the likely cost and ask.

Every match should record its id, build number, players' ping and how it ended. That is what crash reports, feedback and gamedev-craft-playtesting need. For who wins too often, open game-balance.
