# Choosing the netcode, the host and the way in

Lines marked **Ours** are HeyGM's judgment.

## The four ways

| Way | How it works | Good for | Watch out |
|---|---|---|---|
| **Wait for everyone** (lockstep) | Everyone sends presses, all computers run the same rules | Strategy with many units, turns | Everyone waits for the slowest player. Joining late is hard. All computers must get exactly the same answer ([Fiedler](https://gafferongames.com/post/what_every_programmer_needs_to_know_about_game_networking/)) |
| **Guess and redo** (rollback) | Guess the other player's press, go back and redo it when wrong | Fighting and other fast games for two to four | Exactly the same answer everywhere, plus saving the game and replaying several steps inside one frame ([Mortal Kombat's makers](https://gdcvault.com/play/1025471/8-Frames-in-16ms-Rollback), [Riot](https://2xko.riotgames.com/en-us/news/dev/how-2xko-handles-online-play/)) |
| **One computer decides** (server or host authority) | Players send presses, one computer sends back the truth | Most games: shooters, co-op, survival | Needs guessing for your own player and smoothing for others ([Valve](https://developer.valvesoftware.com/wiki/Source_Multiplayer_Networking)) |
| **Each player owns their own things** | Your computer decides about your player | Relaxed games with friends | Easy to cheat, and two players can grab one thing. Never use it for ranked play (**Ours**) |

No strong reason for another? Start with **one computer decides** (**Ours**).

### Numbers from released games
Use these as starting points, then measure.
- Age of Empires: players did not notice a steady quarter second between order and action. Uneven delay felt worse than a longer steady one ([1500 Archers](https://www.gamedeveloper.com/programming/1500-archers-on-a-28-8-network-programming-in-age-of-empires-and-beyond)).
- Valve's Source engine draws other players 100 ms in the past, so one lost message does not show (Valve, above).
- Smoothing others takes about three messages of delay at 2 to 5% loss: near 300 ms at 10 messages a second, 150 ms at 30 and 85 ms at 60 ([Fiedler](https://gafferongames.com/post/snapshot_interpolation)).

### How much lag a game can take
Lag hurts most when an action must be exact and quick ([Claypool, 2006](https://cacmb4.acm.org/magazines/2006/11/5798-latency-and-player-actions-in-online-games)).

| Seen from | What the study found |
|---|---|
| The hero's eyes, aiming | Hits fell about 35% at 100 ms |
| The driver's seat | Lap times grew faster above 50 ms |
| Behind the hero, role-playing | Half a second added about 5 seconds to a two-minute fight |
| Above, commanding armies | One second changed the result very little |

Do not read this as "strategy players enjoy lag". It measured results, not fun.

### Hits that look fair
In fast games the deciding computer can go back to what the shooter saw, then check the hit. This is lag compensation ([Valve's paper](https://developer.valvesoftware.com/wiki/Latency_Compensating_Methods_in_Client/Server_In-game_Protocol_Design_and_Optimization)). The price is that others are sometimes hit after reaching cover. Set a limit on how far back it goes, and tell the person which side your choice favors.

## Who hosts

| Host | For | Against |
|---|---|---|
| One player, through a relay | No game servers. Suits friends and co-op | The host has no lag and can cheat. The match ends if they leave, unless you build a hand-over |
| Rented servers | Fair, and hard to cheat. Needed for ranked play | Costs money every month, and must be near the players |
| Players run their own server | Lasting worlds. Lives on after you stop | You must ship and explain a server program |

A **relay** passes messages between players, so nobody opens ports on their router and addresses can stay hidden. It is not a referee: the host still decides.

Things to look at. Read current terms and prices on the maker's page before you suggest one, and give the date. Never pick by price alone.
- **Steam:** sends player-to-player traffic over Valve's own network and hides addresses. Made for games on Steam; other stores need extra steps ([Steam](https://partner.steamgames.com/doc/features/multiplayer/steamdatagramrelay)).
- **Epic Online Services:** lobbies and player-to-player connection, any engine and any store. Epic says no hosting fees ([Epic](https://onlineservices.epicgames.com/multiplayer)). Check its settings for whether addresses are hidden.
- **The engine maker's own service,** if it has one.
- **Paid network services** such as Photon usually charge by how many people play at the same moment ([Photon](https://www.photonengine.com/fusion/pricing)).

Keep the game's rules apart from the service, behind one small piece of code. Then a service that closes or changes its price does not end the game (**Ours**).

### Games in a browser
A web page cannot use plain UDP or TCP ([Godot](https://docs.godotengine.org/en/stable/tutorials/networking/high_level_multiplayer.html)).
- **WebSocket:** simplest. One lost piece holds up all that follow. Good for turns and slower games.
- **WebRTC:** can drop old news instead of waiting. Works between players, but needs a small server to introduce them.
- **WebTransport:** can also drop old news, and needs a server that speaks it ([MDN](https://developer.mozilla.org/docs/Web/API/WebTransport_API)). Check that the browsers you need support it.

## How players find each other
Build in this order, and stop when the promise is kept (**Ours**):
1. Invite a friend, or type a short room code.
2. A list of open rooms.
3. Quick match with anyone.
4. Ranked match by skill.

Matching by skill splits the crowd into smaller groups, so each one waits longer. Use a tested rating system. Microsoft's TrueSkill 2 guessed the winner of Halo 5 matches 68% of the time; the older one managed 52% ([Microsoft](https://www.microsoft.com/en-us/research/publication/trueskill-2-improved-bayesian-skill-rating-system/)). Even a good rating is often wrong about one match.
