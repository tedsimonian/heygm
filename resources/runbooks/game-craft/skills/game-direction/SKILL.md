---
name: game-direction
description: "Set or review a game's direction so art, animation, effects, menus, feel, sound, music, story and levels serve one feeling. Use when picking a style, when a game looks mixed or hard to read, when actions feel weak, late or noisy, or when planning levels, story, choices, menus or music that changes."
---

# Make every part say the same thing

Lines marked **Ours** are this project's judgment. Start from the feeling sentence and pillars in `game-approach`. Read only the sections the job needs.

## Art: read first, pretty second
- Decide what a player must know at a glance, in order. Team Fortress 2 used friend or foe, then run or attack ([Valve](https://cdn.fastly.steamstatic.com/apps/valve/2008/GDC2008_StylizationWithAPurpose_TF2.pdf)).
- Shape comes first. Test every character as a solid black shape at play size.
- Put the strongest contrast where the player must look. Valve put it at chest height, by the weapon.
- Give sides or places their own color and shape family. Red was warm and angular; blue was cool and square.
- A stylized look can need less hardware and age better ([World of Warcraft keynote report](https://www.gamedeveloper.com/game-platforms/agc-blizzard-s-pardo-on-i-wow-i-s-success)).
- Check generated art against the same shape, contrast and color rules before it enters the game. **Ours.**

## Animation: clear, then quick to answer
- Draw or choose the key poses first. Timing and in-between movement come after ([Riot's animation lesson](https://www.riotgames.com/en/artedu/character-animation)).
- The player's own moves need short windups. Enemy moves need long ones, so the player can react ([Jonathan Cooper](https://www.gamedeveloper.com/production/the-12-principles-of-animation-in-video-games)).
- For each player action, write down three moments: when it starts, when it takes effect, and when the player gets control back. Tune the third on purpose; follow-through can play on after it (Cooper).
- Hold the important pose long enough to read, and check it as a solid black shape (Cooper).
- Slow response lowers enjoyment and performance, more so on hard tasks ([responsiveness study](https://repository.upenn.edu/entities/publication/8395a269-4b65-4358-9273-14db4e06cb33)). If beauty and response conflict in an action game, response wins unless a pillar says otherwise. **Ours.**

## Effects: say what happened, then get out of the way
- An effect should clearly belong to its source and match the game's style. Riot treats clarity against spectacle as the main trade-off ([effects lesson](https://www.riotgames.com/en/artedu/visual-effects)).
- Rank effects: danger, then the player's own hits, then decoration. When the screen fills, drop decoration first. **Ours.**
- Test the busiest moment, not one effect alone. **Ours.**

## Menus and on-screen information
- Good interface work goes unnoticed: the right information at the right time ([Riot's interface lesson](https://www.riotgames.com/en/artedu/user-interface-design)).
- List what the player must know now, what can wait and what belongs in a menu. Show only the first group during play. **Ours.**
- Walk each menu with keyboard only, controller only and the largest text. From any screen, "back" always works. **Ours.**

## Feel: tune, add, help
A survey of game feel research names three jobs ([Pichlmair and Johansen](https://arxiv.org/pdf/2011.09201)). Do them in this order (**Ours**):
1. **Tune** how things move: speed, gravity, stopping, collision shape.
2. **Help** the player do what they meant: a short grace time after a ledge, remembering an early press, nudging past a corner. Celeste uses ten such helps ([list by its designer](https://maddymakesgames.com/articles/celeste_and_forgiveness/index.html)).
3. **Add** feedback: sound, particles, a short freeze on a hit, small shake.

More is not always better. In one action RPG experiment, medium and high feedback beat both none and extreme (reported in the survey). For hit freezes, Sakurai fades the shake, sets its length on purpose and scales it to camera distance ([episode notes](https://nintendowire.com/news/2022/12/12/this-week-in-sakurai-12-5-12-11-fine-tuning-hit-stop-and-cheating-the-system/)). Offer reduced motion and check flashing.

## Levels: teach, twist, prove
- One idea per level: learn it safely, use it in a harder place, meet a surprise, then show mastery ([Super Mario 3D Land's director](https://www.nintendolife.com/news/2012/04/super_mario_3d_land_director_shares_level_design_inspirations)).
- Say what to do, not how. Offer harder side paths with visible risk and reward ([ten level principles](https://gamedeveloper.com/design/ten-principles-of-good-level-design-part-2-)).
- To set difficulty, list what each challenge demands, such as timing or aim. Rate each from "no effect" to "impossible", then start with the easy mixes ([Rayman Origins designer](https://www.gamedeveloper.com/design/rational-design-the-core-of-i-rayman-origins-i-)).
- Make the world answer every action: marks, movement, breakage ([Half-Life process](https://www.gamedeveloper.com/design/the-cabal-valve-s-design-process-for-creating-i-half-life-i-)).

## Pace: peaks and rests
Constant action tires people and long quiet bores them. Left 4 Dead tracked one stress number per player, held a peak for 3 to 5 seconds, then eased off for about 30 to 45 seconds ([Valve](https://cdn.fastly.steamstatic.com/apps/valve/2009/GDC2009_ReplayableCooperativeGameDesign_Left4Dead.pdf)). Those numbers fit that game. Copy the shape, not the seconds.

## Story: play it, then say it
- Tell story through play first, with text in support ([Blizzard](https://www.gamedeveloper.com/game-platforms/gdc-blizzard-s-core-game-design-concepts)).
- Check each scene for four things: what the player does, why now, what the action reveals, and what the player now believes ([four layers](https://gamedeveloper.com/design/4-layers-a-narrative-design-approach)).
- In dialogue, let players accept, reject or dodge a topic. Cut lines that only repeat facts ([notes on Jon Ingold's talk](https://www.blog.radiator.debacle.us/2018/11/notes-on-sparking-dialogue-great.html)).
- Ask a tester to retell the story. If they cannot, it is not working ([Portal](https://cdn.fastly.steamstatic.com/apps/valve/2008/GDC2008_PortalPostMortem.pdf)).

- Use four ways to carry story: a place that recalls something known, a small scene the player acts out, clues placed in the world, and events that grow out of the rules. Repeat a vital clue in several places, because players miss things ([Henry Jenkins](https://web.mit.edu/~21fms/People/henry3/games&narrative.html)).
- For a place, write what happened here as a short chain of events, then leave marks that let the player work it out. Let the world keep marks of what the player did too ([Smith and Worch](https://slidetodoc.com/level-design-workshop-what-happened-here-environmental-storytelling/)). Keep the clue plan with the scene or place page.
- For each choice, write how the game shows it noticed: a line, a look, a changed object. In one small text-story study, quick acknowledgment gave mostly the same sense of control as real branches ([Fendt et al.](https://www.cs.uky.edu/~sgware/reading/papers/fendt2012achieving.pdf)). Do not promise a consequence that never comes. **Ours.**

## Sound: a job for each one
- Give each sound a job: tell, confirm or set a mood. Riot names nearly the same three ([sound lesson](https://www.riotgames.com/en/artedu/sound-design)). Rank them and keep the rank when many play together. **Ours.**
- Describe the sound world in one short page, as you do the look: materials, loudness, silence, words to use and avoid. **Ours.**
- Build effects before the full score. A review of 14 studies found sound beat silence by a moderate amount, while the extra gain from music was uncertain. Its authors call the evidence preliminary ([2026 review](https://jyx.jyu.fi/handle/123456789/114649)). The order is **Ours.**
- Anything a player must hear also needs something to see: a caption, an icon or a marker. **Ours**, in line with the Xbox guidelines linked in `game-approach`.

## Music: layers that still fit
Record layers that play in time together and also work apart. Fade them in and out with place or danger so it stays one piece ([LittleBigPlanet 3 notes](https://gamedeveloper.com/audio/interactive-game-music-of-littlebigplanet-3-concepts-from-the-gdc-talk-)). When generating music, ask for matching tempo, key and length, then listen to each mix. **Ours.**
Before making any, list the music states (such as calm, danger, win), what starts each one and how it leaves. Adaptive music has small, mixed evidence: 22 people in one VR archery test felt more present, and high-tension music hurt their aim ([study](https://research.birmingham.ac.uk/en/publications/tuning-immersion-and-performance-with-adaptive-generative-music-i-2/)). Use it when a pillar needs it. **Ours.**

## Hand back
The feeling, the pillar each part serves, what must be read first, one picture or clip per rule, what was compared before and after, and what no person has judged yet.
