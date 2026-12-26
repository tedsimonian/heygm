---
name: game-not-fun
description: "Find out why a game feels wrong and offer fitting fixes. Use when the person or a tester says something vague such as 'this is not fun', 'this is odd', 'it feels off', 'it's boring', 'too hard' or 'I don't know what's wrong', before changing anything."
---

# From "this isn't fun" to a fix the person picks

Lines marked **Ours** are this project's judgment. The person's feeling is a fact. The cause is a guess until a change proves it. Never argue with the feeling, and never force a method: these are ways to look, not rules to obey.

## 1. Look before asking
Read what is already known: the pillars, the last changes, the newest playtest, the genre card. If the feeling started after a change, suspect that change first. Play or watch the moment if you can. **Ours.**

## 2. Find the moment with one question
A complaint often points beside the real problem. "She runs too slowly" may mean there is little to do on the way, an odd animation, or a camera that is too far out ([Tanya X. Short](https://gamedeveloper.com/design/the-imposter-s-guide-to-taking-feedback)).

Ask one short question, with choices plus "something else" and "I don't know" (**Ours**). Pick the one that splits your guesses best:
- "What were you doing when it felt that way?"
- "Which is closest: confusing, slow to respond, too hard, too easy, or the same thing again and again?"
- "Was it like this from the start, or did it wear off?"
- "Was there something you wanted to do and couldn't?" ([Schell Games](https://schellgames.com/blog/the-definitive-guide-to-playtest-questions-for-video-game-playtesters))

If they suggest a fix ("add more enemies"), ask what it would make better. If they don't know, stop asking: offer two versions to play instead. **Ours.**

## 3. Check causes in this order
Early causes hide later ones, so stop at the first that fits and test it. The order is **Ours**. It follows Josh Bycer's playable, loop, long-run passes and most of the [GameFlow](https://core.ac.uk/download/10916682.pdf) list of what enjoyment needs.

| Order | Sounds like | Likely cause | Look at | Small changes to offer |
|---|---|---|---|---|
| 1. Broken | "Odd", "sometimes it..." | A bug, stutter or lost input | Logs, late frames, a replay | Fix it first, then ask again |
| 2. Unclear | "Confusing", "what do I do?", "that was unfair" | Goal, danger or result cannot be seen | First 10 seconds, enemy warnings, sounds | One clear goal; longer warning; show why the player lost |
| 3. Slow to answer | "Floaty", "heavy", "too slow", "doesn't feel right" | Delay, long windup, control returns late, camera, or a long empty walk | Time from press to movement; stopping distance | Shorter start; earlier control; grace time at ledges |
| 4. Weak answer | "Flat", "no punch" | The action works but the game barely reacts | One hit, with and without sound | Sound first; a short freeze or push; a mark that stays |
| 5. Wrong effort | "Too hard", "too easy", "tiring", "stressful" | Challenge does not match skill, or no rest | Where players fail; how long until they retry | Faster retry; one demand removed; a quiet stretch |
| 6. No real choice | "Boring", "I just do the same thing" | One plan always wins, or nothing is at risk | What good players repeat | Weaken the winning plan; add a trade-off |
| 7. Nothing new | "It got old", "fine for ten minutes" | The loop stops teaching or surprising | First hour, middle, end | A twist on a known idea; cut repeats; end sooner |
| 8. Wrong kind of fun | "It's good, but not for me", "it doesn't feel like my game", "stressful" in a calm game | It gives a different feeling than promised | Pillars and [lenses.md](lenses.md) | Drop the part that fights the pillar; feed the missing feeling |

Two checks before you name a cause:
- **Is the bad feeling wanted?** Fear in a horror game and a hard boss in a hard game are doing their job. Challenge is not the problem when the player knows why they lost and wants another go. **Ours**; Bycer separates [challenge from pain points](https://www.gamedeveloper.com/design/understanding-pain-points-in-game-design) in a similar way.
- **Is it taste?** One person's dislike is a clue. For the person making the game, their taste decides. For testers, look for a pattern. **Ours.**

## 4. Say it back and offer choices
**Show each option before asking for a yes.** Most people judge a game by seeing it. Pick the cheapest picture from [show-it.md](show-it.md); it need not be built in the game. Keep the words to this shape (**Ours**):

> You said the jump feels wrong. I think it is because she keeps rising after you let go. That is a guess. You could:
> A. Let a short press make a short jump. *(my pick, quickest to try)*
> B. Make her fall faster.
> C. Leave it, if floating is the mood you want.
> *[one looping sketch: now, A and B, marked "Sketch, not the game"]*
> Which one should I build?

- Two or three options, each aimed at a cause, not a pile of features. Always include leaving it alone.
- Say which pillar the pick serves. Say so if an option fights one.
- More content, rewards or effects is not a cure for a weak loop. Cutting is often the better option.
- The person can choose something else. Help fully, and do not repeat the warning.

## 5. Change one thing, then ask again
Build only what the person picked, and compare it with the picture they approved.
Make a change big enough to feel, and easy to undo. Let them play before and after without saying which is which when you can. Ask "Which would you play again?", not "Is it better?" **Ours.**
- **Better:** keep it, and write down the cause.
- **No difference:** undo it. That cause was probably wrong. Go to the next row.
- **Two tries with no luck:** question the diagnosis, not the numbers. Watch someone else play without helping.
- **Three large changes with no luck:** return to "keep, change or stop" in `game-approach`.

Hand detailed work to the matching skill: controls, movement, feedback, encounters, onboarding, level design or audio.

## Never
- Ask for approval of a fix they can only read about, when a picture could be made.
- Let a sketch pass for the real game.
- Say the game is fun, or that a fix worked, before a person has played it.
- Change several things at once, or rebuild the game over one vague sentence.
- Blame the player, or explain why they should enjoy it.
- Fix dullness with streaks, fear of missing out or slot-machine rewards without naming the risk. See the last part of [lenses.md](lenses.md).

## Hand back
Their exact words, the moment, the cause you suspect and why, the options and their pictures, what they picked, what changed, and what they said after. Save the result with the game, so the same wrong guess is not made twice.
