# Testing a multiplayer game

Climb one step at a time. Each step finds problems the one before cannot. Lines marked **Ours** are HeyGM's judgment.

## The ladder

1. **Rules alone.** Run the game's rules without drawing. Give the same presses and the same seed twice, and the end must match exactly.
2. **Two copies on one computer.** Start both from one command so it is easy to do every time. Many engines can do this from the editor.
3. **A bad connection.** Use the settings below.
4. **Two real computers, two internet connections.** For example home internet and a phone's hotspot. Your own network hides router problems.
5. **A full match.** Fill every seat with bots that press random allowed buttons for ten minutes or more. Watch data per player, time per step and memory.
6. **Real people, at a planned hour.** Steam has a free playtest feature, and says opening servers for limited hours is fine ([Steam Playtest](https://partner.steamgames.com/doc/features/playtest)). It is not secret: testers sign nothing.

Ask before opening the game to people, renting machines or running a big test against somebody's paid service. Load-test only servers the person owns or may test.

## Bad connection settings

`bad-network.mjs` has these ready. Ping is the whole trip, there and back.

| Setting | Ping | Jitter | Loss | Must be true |
|---|---|---|---|---|
| `good` | 30 ms | 5 ms | 0% | Feels like one computer |
| `home` | 125 ms | 15 ms | 5% | Fun. Nobody notices |
| `phone` | 250 ms | 50 ms | 7% | Playable and fair |
| `bad` | 500 ms | 50 ms | 10% | No crash, no lost items, a clear "bad connection" sign |
| `--cut 20-25` | | | all | Comes back, or ends kindly |

`home` and `phone` sit inside the ranges Unity used for its own sample game: 100 to 150 ms on a computer, 200 to 300 ms on a phone, and 5 to 10% loss ([Unity](https://docs.unity3d.com/Packages/com.unity.netcode.gameobjects@2.6/manual/tutorials/testing/testing_with_artificial_conditions.html)). `bad` matches the harsh test Epic uses for its own games ([Epic](https://dev.epicgames.com/documentation/unreal-engine/using-network-emulation-in-unreal-engine)). Jitter and the last column are **Ours**. Fast ranked games need stricter rules.

- The tester *adds* to the real ping. Run it on the same computer as the game or the server.
- The same `--seed` makes the same choices, but real timing still differs a little from run to run.
- Give each player their own copy on their own port to test one good and one bad connection together.
- By default only this computer can reach it. `--open` lets others on the network in. Ask first.

**If the game connects through a store's or service's relay,** the tester cannot stand in the middle. Then use the engine's own bad network setting, `clumsy` on Windows ([clumsy](https://github.com/jagt/clumsy)) or `tc netem` on Linux ([manual](https://man7.org/linux/man-pages/man8/tc-netem.8.html)). The last two change the whole computer's connection and need administrator rights: ask first, and turn them off after.

## What to try on each setting

- Both players grab the same thing at the same moment. One gets it, and both screens agree.
- Press fast for a minute. The count on both sides matches.
- Hit someone who is just reaching cover. Is it fair for both?
- Close one copy without warning: a guest first, then the host. Do it during a reward, a loading screen and the last second of a match.
- Join late, and join a full room.
- Connect an old version to a new one. It must refuse politely.
- Send broken, huge and too many messages from a test copy. The host must stay up.
- Let one computer sleep for a minute, then wake it.

## When players see different things

This is called a desync.

1. On each computer, write a short number that sums up the whole game state every few steps, with the step's number. Keep one number each for players, items, enemies and random numbers.
2. Compare the two files with a plain script. The **first** step that differs is the clue. Everything after it is noise. In Age of Empires a slightly misplaced deer changed the whole match later ([1500 Archers](https://www.gamedeveloper.com/programming/1500-archers-on-a-28-8-network-programming-in-age-of-empires-and-beyond)).
3. Look for the usual causes: a random number used for a sound or effect, the clock, the order of a list, a frame-rate step, or decimal math that differs between computers.
4. Save the presses and the seed, so the match can be played again.

For rollback, keep a one-computer check running that goes back and redoes every step, and fails when the redo differs. GGPO's guide says to use this one "a lot" ([GGPO](https://github.com/pond3r/ggpo/blob/master/doc/DeveloperGuide.md)).

## Match the complaint to a cause

| The player says | Look first at |
|---|---|
| "I jump back" | Your own player's guess differs from the deciding computer's rules |
| "Others stutter" | Too little smoothing for the jitter, or too few messages |
| "My press did nothing" | Presses sent only once |
| "It fired twice" | Repeated presses without numbers |
| "I was hit behind the wall" | How far back hits are checked |
| "It is only slow with eight players" | Data per player, or time per step |
| "I cannot join my friend" | Router, version, region or full room. Say which one on screen |

Show ping and a loss sign in every test build, and leave them on. Age of Empires' makers met new problems after taking their meters out too early (same article).
