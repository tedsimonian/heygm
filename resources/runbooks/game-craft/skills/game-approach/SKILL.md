---
name: game-approach
description: "Decide how to approach a game: the feeling it aims for, what to prove first, its pillars, how to test for fun, and when to change or stop. Use at the idea and demo plan stages, when deciding whether to keep, change or stop, or when a plan keeps growing. For a vague complaint about a build, use game-not-fun."
---

# Prove the fun, then build the rest

Lines marked **Ours** are this project's judgment. The rest restate a linked source in our own words. The person decides; these checks warn and never block.

## 1. Name the feeling
- Ask which one or two kinds of fun lead: senses, make-believe, story, challenge, friendship, discovery, self-expression, or relaxing pastime ([MDA paper](https://users.cs.northwestern.edu/%7Ehunicke/MDA.pdf)). Riot's course opens with the same list ([course overview](https://www.riotgames.com/en/urf-academy/curriculum-guide)).
- Write it as "The player should feel ___ when ___." Players meet feelings first and rules last; builders work the other way round (MDA).
- Cut features that fight the feeling, even good ones. Frictional says weapon upgrades could make a horror game more fun and destroy the horror ([interview](https://gamedeveloper.com/design/four-ways-to-design-for-horror-from-i-amnesia-i-dev-frictional-games)).
- Turn the feeling into three to five pillars, each able to say no to a tempting idea. Steps, an example and the check for new work are in [pillars.md](pillars.md).
- Open one genre card from `game-genres`.

## 2. Check the small loop
These five questions are ours, built from the topics in Riot's modules ([lesson overview PDF](https://www.riotgames.com/darkroom/original/193fc45d5c23f82446d55bd283e81140:fd98ad9cca9497a87aae831e01471f86/pdf-viewer.pdf), [goals lesson PDF](https://www.riotgames.com/darkroom/original/bcfc723054b50b74fc1cbe8f478728da:20e3aab2909980ca1b5276509ca4bafa/pdf-viewer.pdf)):
1. **Goal.** Does the player always know what they want next, and why?
2. **Opposition.** What pushes back: a puzzle, a clock, a score, an enemy, another player?
3. **Decision.** Is there more than one sensible choice, and does the situation change which is best?
4. **Rules.** Does the theme help explain them?
5. **Depth for the effort.** Do a few rules create many decisions?

Three needs predict enjoyment in player studies: freedom to choose, feeling capable, and (in multiplayer) connection ([Ryan, Rigby and Przybylski, 2006](https://link.springer.com/content/pdf/10.1007%2Fs11031-006-9051-8.pdf)). If a loop feels flat, ask which is missing.

Then review the game in three passes, in this order ([Josh Bycer](https://www.gamedeveloper.com/design/how-to-break-down-game-design)):
1. **Can I play it?** Controls, menus and clear information come first. A good loop cannot shine through a bad one.
2. **Do I enjoy what I repeat?** Name the loop and play it with no rewards to unlock.
3. **Does it last?** Look at the first hour, the middle and the last hour. Is there something new to learn, or only bigger numbers? A shorter, tighter game beats padding. For a demo, answer this on paper and mark it "not tested". **Ours.**

## 3. Build the cheapest honest test
- Try rules on paper when they can be played on paper (Riot, module 6). Movement, timing and feel need a running build. **Ours.**
- Valve built about 15 minutes of rough play, watched people play, then set next week's work from what they saw. Steps of 1 to 2 weeks worked best for that team ([Half-Life 2 process](https://cdn.fastly.steamstatic.com/apps/valve/2006/GDC2006_HL2DesignProcess.pdf)). An agent can build faster, but a person still needs time to play. **Ours.**
- Do not judge a rough build on its looks (same source).
- Before full production, reach a small part at the quality you would ship. Mark Cerny asks for two levels, plus a macro plan of about five pages, not a 100-page document ([Method slides](https://www.slideshare.net/holtt/cerny-method)).

## 4. Watch, do not ask leading questions
- Give no hints and answer no questions while someone plays (Half-Life 2 process). Write down what they do and what they never notice.
- Players spot problems well and solve them badly ([Rosewater's 20 lessons, listed](https://meta.discourse.org/t/mark-rosewaters-20-lessons-from-20-years-of-mtg/41257?tl=en)). Fix the cause, not the suggested cure.
- Every method has a blind spot: watching can bias play, surveys lose detail, averages hide extremes. Mix them ([Valve on playtesting](https://cdn.fastly.steamstatic.com/apps/valve/2009/GDC2009_ValvesApproachToPlaytesting.pdf)).
- Automatic playtests find crashes, dead ends and difficulty outliers. They do not find fun. King uses bots this way and keeps people for judgment ([Candy Crush difficulty](https://www.pocketgamer.biz/crafting-candy-crushs-difficulty-blockers-level-design-ai-and-the-complexity-staircase)).

## 5. Change one thing, by a lot
- Double it or halve it. Small tweaks hide the answer ([Sid Meier's lessons](https://www.gamedeveloper.com/game-platforms/analysis-sid-meier-s-key-design-lessons)).
- Look for trends across players before reacting, so the design does not swing back and forth (Half-Life 2 process).
- Players take the easiest reward, even a dull one. Search for the boring winning strategy and remove it ([Water finds a crack](https://www.designer-notes.com/game-developer-column-17-water-finds-a-crack/)). Make the fun way the winning way (Rosewater).
- External rewards can replace fun. Klei removed a quest list from Don't Starve because players did only the quests, then quit ([Klei](https://support.klei.com/hc/en-us/articles/360035456011-Intrinsic-vs-Extrinsic-rewards)).

## 6. Decide: keep, change or stop
**Ours**, prompted by Supercell stopping games it had already put in players' hands ([10 learnings](https://supercell.com/en/news/10-learnings-10-years/7436/)):
- **Keep** if testers start another round without being asked.
- **Change** if they understand it and drift away. Return to step 2, or use `game-not-fun` when the complaint is vague.
- **Offer to stop** after three large changes with no better result. Save what was learned. The person chooses.

Set limits early. Supercell's Clash Mini team kept making safe tweaks and put off its hard choices until it was too late ([failure stories](https://supercell.com/en/news/learning-from-failures/)).

## 7. Watch for the usual traps
A study of 200 project write-ups found 927 problems. Design and technical problems were the two most common kinds, at about 11% each. Frequent details included underestimating work, an unclear vision and lack of fun ([study](https://arxiv.org/pdf/2009.02440)).
- Finish the whole path roughly before adding major parts. At its alpha stage Valve added nothing major and cut the worst problems (Half-Life 2 process).
- Reuse one good element in new ways before making another (same source).
- One strong game beats two joined together (Sid Meier's lessons).

## 8. Keep it fair to the player
Warn when a plan uses pressure to return, pay-to-skip, pay-to-win, friend spam or fear of missing out. Researchers class these as dark patterns ([mobile games study](https://arxiv.org/pdf/2412.05039)). Explain the pattern, offer another design and let the person decide.
Raise access needs at the demo plan: readable text, contrast, captions, input options, motion settings and flashing ([Xbox Accessibility Guidelines](https://learn.microsoft.com/en-us/gaming/accessibility/guidelines)).

## Hand back
The feeling sentence, the pillars, the five loop answers, the riskiest guess, the cheapest test for it, what testers did, and keep, change or stop. If nobody played it, say "not tested by a person".
