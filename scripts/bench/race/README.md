# HeyGM against plain AI

A guide, skill, command or extra step stays in HeyGM only if this race shows it helps.

## What counts as a win

Written before any run, and the same for the whole of HeyGM and for one guide:

- **Win:** clearly better work for at most 10% more tokens, or equal work for fewer tokens.
- **Worth its cost:** more than 10% extra tokens pass only when all of this is shown. Blind votes prefer it on most jobs, by a clear or large margin. Some of those jobs were new to whoever wrote it. The table puts the extra tokens beside the extra points. The owner has seen both and said yes.
- **Loss:** more tokens for equal or slightly better work. Full marks on both sides is a loss for the side that cost more.
- Count the whole chain: the GM, every helper, every review. Never one step of it.

## Token rules

1. **One job, one helper.** Each extra helper reads its instructions and the project again.
2. **Do not read what the helper will read.** The GM passes on the person's words and the outcome.
3. **A guide holds only what the AI gets wrong without it.** Test that first. General advice costs tokens and changes nothing.
4. **Give the exact command, not a pointer to its help.** A help page read for one line is waste.
5. **Answer in one call.** Put counts, states and the next step in the answer, and say plainly when there is nothing.
6. **Short by default, whole on request.** Say how long the rest is and how to get it.
7. **Programs find, count, match and check. AI chooses, designs and fixes.**
8. **Keep fixed text the same from run to run.** Repeated text is read from the cache at a small part of the price, and one changed word near the top loses that.

Rules 4 to 6 come from AXI (https://github.com/kunchenguid/axi, MIT), whose author made the app HeyGM comes from.
Rule 3 agrees with "Evaluating AGENTS.md" (https://arxiv.org/abs/2602.11988): context files did not generally raise success and added over 20% to cost.
SkillsBench (https://arxiv.org/abs/2602.12670) found that chosen skills can help a lot, from 33.9% to 50.5% passed, so test each one rather than drop them all.

## Run it

Each job in `jobs/` has the person's words (`ask.txt`) and the game they start from (`game/`).

1. **Plain side:** copy `game/` to a new folder, commit it, and give one AI that folder and the words. Nothing else.
2. **HeyGM side:** commit another copy, put `ask.txt` in a task folder as `instruction.md`, and start the real core with an outside AI in place of the model:

   ```sh
   pnpm bench:attempt --mock --relay <seat-dir> --tool-arm commands --quiet-seconds 3000 \
     --task <task-dir> --repo <copy> --base <commit> --bridge "sh -c" --check true --out <new-dir>
   ```

   Give one AI the GM's text (`seat.ts text <seat-dir> gm`) and let it act with `seat.ts gm`. When a helper starts, do the same with `seat.ts text <seat-dir> studio` and `seat.ts studio`. The app's instructions, commands and refusals are the real ones.
3. **Checks:** `node scripts/bench/race/check.cjs fix|save|new <game-dir> [pictures-dir]` plays the game in a browser and prints what passed. It needs the `playwright` package on `NODE_PATH`. Neither side is told about it.
4. **Votes:** two judges who do not know who made what, each with the order swapped. A tie is allowed. Position changes votes most when two answers are close (https://arxiv.org/abs/2406.07791).

For `people/`, one AI gets `ask.txt` alone, the HeyGM side gets the wizard's `answers.json` too, and the judge gets `judge.md` and `person.md`.

Use the same model on both sides. On a signed-in computer, a live attempt (no `--mock`) writes exact tokens and price to `row.json`.

## Results

### 2026-12-26, Claude Sonnet, one run a side

Tokens are thousands above an empty helper's, added over the whole chain. They include HeyGM's served instructions. They are not a bill: the machine kept no split of new, cached and written tokens.

| Job | Plain AI | HeyGM before | HeyGM with the small job rule |
|---|---|---|---|
| Fix lost jumps and speed | 16, checks 11 of 12 | 134, nothing fixed yet | 98, checks 12 of 12 |
| Remember progress | 16, checks 12 of 12 | 127, only a plan | 87, checks 12 of 12 |
| First cat game | 25, checks 7 of 7 | 119, only a plan | 97, checks 7 of 7 |

Votes, plain AI against HeyGM with the small job rule: plain 4, HeyGM 1, tie 1. Most were by a small margin.

**HeyGM lost all three.** The small job rule stays because it finishes the job for less than the old way spent before starting it.

What this does not show: long or hard games, where plain AI has more room to fail; other models; and more than one try, so a one-point gap can be luck. The "before" column was stopped after its first helper, because it could no longer win. The GM's reading of the helper's report is not in the last column.

### 2026-12-26, small jobs with the short instructions, one run a side

`smallJobPrompt.ts` serves about 3,000 tokens in place of 18,000. The same jobs then took 78 (12 of 12), 72 (11 of 12) and 79: about a fifth less, still 3 to 5 times plain AI for the same result. **Still a loss.**
On a bigger game, one new feature and four hidden bugs, both sides got full marks (18 of 18) and plain AI took 21 and 22 against 87 and 79. **Loss.**

### 2026-12-27, small jobs handed to a plain model

The owner's choice: where plain AI is as good, HeyGM adds nothing. A small job asked in the person's words alone is now served four lines and no app tools, with no GM turn, and the app itself commits and shows the merge card (`docs/orchestrator-contract.md`, "A small job goes to a plain model"). Same jobs, same model, one run each:

| Job | Plain AI, same day | HeyGM before | HeyGM now |
|---|---|---|---|
| Fix lost jumps and speed | 21, checks 12 of 12 | 78, checks 12 of 12 | 20, checks 11 of 12 |
| Remember progress | 16, checks 11 of 12 | 72, checks 11 of 12 | 16, checks 12 of 12 |
| First cat game | 29, checks 5 of 7 | 79, checks 7 of 7 | 25, checks 7 of 7 |

**As cheap as plain AI, for the same work.** It is plain AI, so a point either way is luck.

What this does not show: a small change asked in the chat still pays for the GM's own turn, which is not in this table. The jobs were started without the GM, as the box on the game's page starts them, and the model's seat was an outside AI, not one signed in to the app.

### 2026-12-26, a first game for a beginner

Six invented people (`people/`) each ask for a game in one or two vague sentences. `person.md` holds ten hopes that only come out when somebody asks. One judge, Claude Opus, plays both games without knowing the sides and gives 0 to 2 points a hope. "Asked first" is `FIRST_VERSION_PAGE` in `src/core/game/firstVersion.ts`, started without a GM turn; a second AI answered the eight questions as the person, by `people/answering.md`.

| Person | Plain AI | Built from the wizard's answers, nothing asked | Asked first |
|---|---|---|---|
| Walter, signal puzzle | 25 | 45, lost, clear | won, large, 20 to 13 |
| Priya, radio story | 53 | 51, lost, small | won, small, 16 to 13 |
| Jun, hamster | 25 | 60, won, clear | won, large, 20 to 12 |
| Odile, word game | 27 | | 48, won, large, 19 to 9 |
| Tomasz, beetles | 25 | | 61, won, large, 18 to 8 |
| Bashir, lorry trading | 31 | | 54, won, clear, 19 to 10 |

The page was frozen before Odile, Tomasz and Bashir were written, by an AI that had not seen it. The first three were known, so weigh the last three most.

**Asking first gives about twice the points for about twice the tokens.** It is not a win by the mark above, which allows 10% more tokens; it is worth its cost: three of the votes were on people new to the page, and the owner chose to keep it on 2026-12-27, knowing that; its cost should still come down.
The older way, where the GM hands out a rough game in plain shapes, lost both its votes by a large margin and is gone.

What this does not show: one run and one vote a person, people and answers made by AI, and no run of plain AI with the same questions, which would likely do well too. For the last three, asking and building were two helpers that each read the instructions, so one helper doing both should cost a little less. For the first three the tokens of asking first were not counted. The shipped page differs from the raced one in how the questions reach the person, on a card, and that card has not been raced.

### 2026-12-27, a screen to change the game's own powers and talents (`jobs/editor/`)

Claude Sonnet, thousands of tokens above an empty helper's. The marks were written before any run.

| Side | Runs | Lines added for it |
|---|---|---|
| Plain AI, building its own editor | 28, 27 | 616, 593 |
| With the `game-editors` skill, first version | 24, 22 | 101, 100 |
| With one-way lines | 33, 28 | 84, 82 |
| On Google's A2UI library, as shipped | 31, 30 | 72, 83 |

After the owner tried it, the guide changed: the words players use, properties the person adds, one Save, and the name Editors. All four sides below ran again on the same day, so they are not compared with the table above.

| Side, second round | Runs | Lines added for it |
|---|---|---|
| Plain AI, building its own editor | 38, 35 | 784, 700 |
| With the `game-editors` skill | 21, 20 | 68, 82 |

**About 44% fewer tokens (20 against 36.5), for a tenth of the lines.** In the first round it was 11% more (30.5 against 27.5), so the size of the gap is uncertain: two runs a side, and plain AI built more this time. There were no blind votes. Both runs wrote Cooldown for a key called `wait` without being told by the person, and both files open with nothing wrong.
In the first round one of the six named its parts with a dash, which Google's library refuses; the app now takes a dash.
Plain AI's editors were good. What they lack: each is a program of its own that needs Python and an open terminal window, and a helper at work hears nothing of a change.
The first version had no one-way lines, so both its runs changed the game's rule to fit the tree. That is why `oneWay` exists; all later runs kept the rule.

What this does not show: two runs a side, one small game, one kind of AI, no blind judges, and not the cost of the GM's turn, which is the same on both sides.

### 2026-12-27, editors for a game whose lists hang together (`jobs/linked/`)

A noodle shop of ingredients, dishes, guests and things that happen. No example in the guide is like it, and the marks were written before any run. Claude Sonnet, thousands of tokens above an empty helper's.

| Side | Runs | Lines added |
|---|---|---|
| Plain AI, building its own editor | 30, 29 | 434, 454 |
| With the `game-editors` skill, links and rows | 20, 19 | 450, 289 |

**About a third fewer tokens.** Both runs made one editor for each list, picked from the game's own lists, and named the three things this game can do when it rains; no link or value was wrong when read by the app. Opened in the app, a new dish, a guest who orders it, one press from guest to dish, and a third effect for the rain all reached the game's files, and the changed game played on without an error.
Plain AI's editors do much the same, by its own report; they were not opened or marked here, and each needs Python and a terminal window or a file to double-click.

What this does not show: two runs a side, one small game, one kind of AI, no blind judges. The editors were pressed by a script, not a person.

### 2026-12-28, trying a change before it is kept (`jobs/try/`)

The game of `jobs/editor/`, asked for a screen of its powers where a change can be tried first. The marks were written before any run. Claude Sonnet, thousands of tokens above an empty helper's.

| Side | Runs | Lines added |
|---|---|---|
| Plain AI, building its own page | 19, 22 | 287, 352 |
| With the `game-editors` skill, first words for `Try` | 19, 19 | 79, 75 |
| With `Row` and Infinity named, as shipped but for one example line | 18, 17 | 68, 83 |

**About 13% fewer tokens (18 against 20.5), for a quarter of the lines.** All four editors opened in the app with nothing wrong and gave the right time for Spark, 7 seconds before and 3.5 after its damage was doubled. All four moved the game's rule into one file that the game and the test both read. The first two showed 999 for a power that never wins, so the part now takes Infinity and says Never.
Both plain pages do the job by their own report; they were not opened or marked here, and each needs Python.

What this does not show: two runs a side for each wording, one small game, one kind of AI, no blind judges, and not the GM's turn. The editors were pressed by a script, not a person.

### 2026-12-28, an editor for a game opened from the disk (`jobs/disk/`)

A frog game in one `index.html` that opens by a double-click, where a page can read no JSON file. On Windows a helper in the app had spent over five minutes looking for a way. Both sides had the `game-editors` skill; one had the new sentence on `.data.js` files. Claude Sonnet, thousands of tokens in all, an empty helper's 53.3 included.

| Side | Runs | Made an editor | Changes reach the game's file |
|---|---|---|---|
| Skill as it was | 70.2, 72.2 | 0 of 2 | no |
| With the new sentence | 71.1, 70.4 | 2 of 2 | yes |
| And three small wordings after the Windows test | 71.6, 70.1 | 2 of 2 | not pressed, only read by the app's own checks |

**The same tokens, and the job done.** The old side built sliders into the page, kept in that browser alone. Both new editors opened in the app with nothing wrong. A speed of 200 was tried and saved, and the page opened from the disk in Chromium held it.

What this does not show: two runs a side, one tiny game, one kind of AI, marks set after the runs, and no person at the keys.

### 2026-12-27, questions that show pictures

Typed is the page above: eight questions in words. Both sides asked first, so plain AI was not run again. Six new people were written by Claude Opus, which had not seen the pages; Claude Sonnet asked, answered and built; two Claude Opus judges a pair saw them in opposite orders. Points are out of 20, one number a judge.

**Pictures alone lost all six votes.** Each question had two or three pictures and a Something else row, and the page was frozen first.

| Person | Typed | Pictures alone | Votes |
|---|---|---|---|
| Tam, mower racing | 17, 17 | 15, 16 | typed twice, clear |
| Samira, wedding story | 17, 17 | 17, 17 | typed twice, small |
| Marguerite, tidal sands roguelike | 16, 16 | 16, 15 | typed twice, small |

One press says less than one typed sentence, so the build knew less. The page then gave every question a box for the person's own words, was frozen again, and met three more new people.

| Person | Typed | Pictures and words | Votes | Tokens, typed | Tokens, pictures and words |
|---|---|---|---|---|---|
| Tadeusz, racing pigeons | 18, 18 | 18, 18 | pictures twice, small | 52 | 66 |
| Kezia, runaway trolley | 14, 15 | 16, 16 | pictures twice, small | 39 | 61 |
| Ilse, orchard in the frost | 19, 19 | 16, 16 | typed twice, clear | 55 | 73 |

**Equal games for about a third more tokens.** Pictures and words won four votes of six and 100 points to 103. By the token rules alone that is no win. Pictures stay only by the owner's choice, who asked that beginners see what they choose.

What this does not show: AI people type fluent answers and lose nothing without pictures, so the gain for a beginner who cannot picture a game is untested. Tokens are thousands above an empty helper's, for asking and building as two helpers; one helper does not read its own card again, which saves about 6 on the picture side.

### 2026-12-27, adding to a finished game, with and without the person's saved answers

Three finished games from the table above (Odile, Tomasz, Bashir) each got one request for something new, such as a boss mode. An AI that had not seen the change wrote the requests and eight marks a game: three on the new part working, five on it keeping to what the person had said when the game was first made. Three helpers built each request: plain AI with the game alone, HeyGM as it was (`concept.md` and the other pages), and HeyGM with `game/vision.md` and the line about it in `studio.md`. One judge a game, Claude Opus, played all three without knowing the sides.

| Game | Plain AI | HeyGM before | With `vision.md` | Judge's order |
|---|---|---|---|---|
| Word game, two players | 38, 16 of 16 | 31, 13 of 16 | 32, 16 of 16 | vision, plain (small), before (clear) |
| Beetles, boss mode | 38, 13 of 16 | 41, 14 of 16 | 58, 16 of 16 | vision, plain (clear), before (small) |
| Lorry, contracts | 25, 16 of 16 | 42, 16 of 16 | 26, 15 of 16 | before, vision (small), plain (small) |
| Together | 101, 45 of 48 | 114, 43 of 48 | 116, 47 of 48 | |

Tokens are thousands above an empty helper's. **Against HeyGM as it was, the page won two of three for about the same tokens, so it stays.** Against plain AI it was placed higher all three times for about 15% more, which is over the 10% mark, and twice by a small margin.

What this does not show: the two HeyGM sides got the small job's rules by hand, not the app's served instructions or its merge card, so HeyGM's real tokens are higher than here. The three pages were written by hand from the recorded answers, so a first version's helper writing one, and the few hundred tokens that takes, are untested. One run and one vote a game, and the finished games already showed most earlier answers in their code.

### 2026-12-27, a first racing game and a first roguelike, with and without a card for the kind

Two invented people each asked for a game in one or two vague sentences. An AI that had not seen the cards wrote both people, ten hopes each, and ten marks an experienced player of that kind would give. Three helpers built each game: plain AI from the words alone, the first version's page as it is, and the page with the card in `src/core/game/genreCards.ts`. One judge a game, Claude Opus, played all three without knowing the sides.

| Game | Plain AI: hopes, marks | Page | Page and card | Judge's order for the person | Judge's order as its kind |
|---|---|---|---|---|---|
| Racing | 11, 15 | 19, 14 | 19, 18 | page, card (small), plain (large) | card, page (clear), plain (small) |
| Roguelike | 4, 13 | 17, 13 | 19, 15 | card, page (small), plain (large) | card, page (small), plain (small) |
| Together, of 80 | 43 | 63 | 71 | | |

The card's racing game was the only one where slowing for a corner beat holding the accelerator, and its laps were too short for what the person asked.

**The cards stay on quality; their cost is not proven.** The tokens of the four games built with the page were not reported, so the win mark above cannot be checked. A card is about 300 tokens to read, and the games built with one were 3% and 10% longer.

What this does not show: one run and one vote a game, people and answers made by AI, and the questions came as plain text, not on the app's card.

### 2026-12-27, a first horror, story, farming and jumping game, with and without a card for the kind

The same race with four new people and four new cards, without the plain AI side, which the race above had already placed last. The wording was frozen before the people were written. Every stage was a fresh helper, so all tokens were reported.

| Game | Page: hopes, marks | Page and card | Judge's order for the person | Judge's order as its kind | Tokens, page | Tokens, card |
|---|---|---|---|---|---|---|
| Horror | 18, 17 | 18, 17 | page (small) | page (small) | 34 | 33 |
| Story | 13, 16 | 15, 18 | card (clear) | card (clear) | 24 | 41 |
| Farming | 11, 16 | 17, 15 | card (clear) | page (clear) | 28 | 29 |
| Jumping | 16, 15 | 15, 19 | page (small) | card (clear) | 31 | 35 |
| Together, of 160 | 122 | 134 | | | 117 | 138 |

**Only the story card stays.** It was first both ways by a clear margin. It cost about 17 more, over the 10% mark: its story runs about 15 minutes against 1 to 5, as the person had hoped, so the extra went into the game. The owner saw both numbers and kept it on 2026-12-27. The horror card lost by a little. The farming card gave the person more of what they hoped for and a game with less to work towards. The jumping card made the better platformer and left out more of what the person had asked for, and the app's kind for it, "2D action or jumping", also holds games without a jump.

What this does not show: one run and one vote a game, so a small gap can be luck; which cards to keep was decided after the scores were known; people and answers were made by AI; questions came as plain text, and the page was the one before pictures. Tokens are thousands above an empty helper's, for asking and building as two helpers. After this race, step 5 of the page also says how to write down a picked picture; that line is not raced.

### 2026-12-27, three jobs on one game, with and without the game's notebook

An AI that knew nothing of the notebook wrote a week of messages from the owner of a finished farming game, and twelve marks. In the first message he settles how all visitors behave while asking for one visitor. In the second he asks for another visitor and repeats nothing. In the third he asks for a small sign and changes how often visitors come. Each message went to its own helper in its own copy of the game, once with `game/vision.md` alone and once with the notebook too. The notebook side called the app's own `GameNotebook` code from the shell, and its helpers got the app's own words when a page changed. Claude Sonnet built, and one Claude Opus judge played all six copies without knowing the sides.

| | Without | With the notebook |
|---|---|---|
| Marks, of 12 | 10 | 12 |
| Would the three copies agree if joined | no, three different visiting days | yes |
| Judge's order | | first, large |
| Tokens, three jobs | 81 | 82 and two short wakes |

The first helper wrote down all three rules, the second read them, and the third wrote the change of mind. The two helpers it touched were told, and each changed the visiting days in its finished copy with nobody asking.

What this does not show: one game and one run, with jobs chosen to depend on each other, which is what the notebook is for. Jobs that share nothing pay for the tool's text, about 400 tokens, and gain nothing. No GM passed anything on between helpers on either side, and a careful one could close part of the gap. The helpers ran outside the app's window. Tokens are thousands above an empty helper's; those of the two wakes were not reported.

### 2026-12-27, five game design guides, with and without

The guides: will this game work (pillars and what to leave out), "this is not fun" (kinds of fun and fixes), art direction, systems that fit together, and player feedback. An AI that had not seen a guide wrote four jobs for each, with ten hidden marks a job. Claude Sonnet did every job twice, once plain and once with the guide in its hands. Two Claude Opus judges a job did not know the sides and had the letters swapped. The pass marks were written first: a guide went to round two with more points and three votes of four, or after being shortened once if plain AI had under 85%.

| Round one, two jobs each | Plain AI, of 80 | With the guide | Votes, plain to guide | Tokens, plain | Tokens, guide |
|---|---|---|---|---|---|
| Will this game work | 66 | 63 | 2 to 2 | 27 | 36 |
| "This is not fun" | 55 | 72 | 2 to 2 | 52 | 70 |
| Art direction | 74 | 70 | 2 to 2 | 106 | 110 |
| Systems that fit | 74 | 71 | 2 to 2 | 68 | 82 |
| Player feedback | 75 | 76 | 2 to 2 | 76 | 77 |

| Round two, new jobs, guides cut to about 250 words | Plain AI, of 80 | With the guide | Votes, plain to guide | Tokens, plain | Tokens, guide |
|---|---|---|---|---|---|
| Will this game work | 65 | 68 | 2 to 2 | 59 | 58 |
| "This is not fun" | 72 | 76 | 2 to 2 | 54 | 62 |

**None of the five passed, so none goes in.** On every job both judges chose the same side, and in every row each side won one job of the two. Plain AI found the hidden cause, the unfair chair and the locked save without help.
The "not fun" guide came closest: it had more points in both rounds, because it kept helpers from changing more than the cause. In round one the judges still preferred plain AI's bolder sledging game over the guide's.

What this does not show: two jobs a round and one run each, so a small gap is luck; other models; a person who wants to learn design and not only get the game; and the guides opened by HeyGM itself, not handed over. Tokens are thousands above two empty helpers'. For "this is not fun" they cover the first of its two messages only; the second was not reported.

### 2026-12-28, the console guide (`game-consoles`), with and without

An AI that had not seen the guide wrote three jobs from beginners, with ten hidden marks each: a Godot game for Switch and PS5, a Unity game for Xbox and then PS5, and a finished Unreal game that must pass its first console check. The guide was frozen first. Claude Sonnet answered each job three times a side, both sides free to search the web. Two Claude Opus judges a job did not know the sides and had the letters swapped.

| Job, three runs a side, two judges | Plain AI, of 60 | With the guide | Votes, plain to guide | Tokens, plain | Tokens, guide |
|---|---|---|---|---|---|
| Can Godot get there | 56 | 58 | 2 to 4 | 64 | 53 |
| Getting into Xbox and PS5 | 56 | 54 | 5 to 1 | 98 | 73 |
| Preparing for the check | 47 | 50 | 2 to 4 | 95 | 69 |
| Together, of 180 | 159 | 162 | 9 to 9 | 256 | 195 |

**Equal answers for 24% fewer tokens, so it passes.** The saving is in looking things up: 143 tool calls against 260. It does not make the answers better. The guide lost the Unity job: its answers gave the console too late a place in the plan and said "I found no fee" where plain AI said joining is free.
After the race two facts were added to its Xbox page, that the forms ask for a registered business and that both Series models count. They are not raced.

What this does not show: answers in words, not a game put on a console; one kind of AI; the guide handed over, not opened by HeyGM; and the one line in the GM's guide and the skill's entry in each helper's list, which every job pays for whether or not it is about consoles. Money could not be read, only tokens. The saving shrinks as the facts age: they were read on 26 December 2026 and need reading again. Tokens are thousands above an empty helper's, for three runs.

### 2026-12-28, nineteen copied game skills, with and without

The skills were copied from gamedev-craft (MIT, by Nemanja Dragun), and ten of them held rules HeyGM had added. An AI that had not read a skill wrote the jobs for its topic: small browser games to build or repair, with ten hidden marks each. Claude Sonnet did every job twice, once plain and once told to open the skill first, which is kinder than the app, where the GM may not name it. Claude Opus judged without knowing the sides. The pass marks were written before any run. A skill went to round two with more points than plain AI, if it did not lose both votes. To stay it then needed three votes of four and 10% more points for at most 10% more tokens, or 20% more points at a higher cost.

| Round one, two jobs each, one judge | Plain AI, of 40 | With the skill | Tokens, plain | Tokens, skill | Result |
|---|---|---|---|---|---|
| Audio | 37 | 35 | 58 | 73 | out |
| Audit | 34 | 36 | 61 | 73 | goes on |
| Character animation | 31 | 33 | 71 | 83 | goes on |
| Concept | 38 | 35 | 36 | 44 | out |
| Controls | 39 | 40 | 75 | 64 | goes on |
| Co-op | 35 | 36 | 51 | 64 | goes on |
| Encounters | 32 | 33 | 71 | 77 | goes on |
| Feedback | 37 | 36 | 69 | 67 | out |
| Frame pacing | 40 | 40 | 63 | 80 | out |
| Level design | 39 | 37 | 83 | 82 | out |
| Loading | 30 | 32 | 55 | 56 | goes on |
| Loot | 38 | 39 | 50 | 56 | goes on |
| Movement | 37 | 36 | 66 | 66 | out |
| Onboarding | 34 | 33 | 59 | 66 | out |
| Playtesting | 37 | 40 | 61 | 77 | goes on |
| Recovery | 36 | 35 | 44 | 60 | out |
| Shipping | 40 | 40 | 62 | 61 | out |
| Vertical slice | 32 | 37 | 77 | 98 | goes on |
| Visual readability | 37 | 38 | 54 | 61 | goes on |

| Round two, two new and harder jobs, two judges with the letters swapped | Plain AI | With the skill | Votes, plain to skill | Tokens, plain | Tokens, skill |
|---|---|---|---|---|---|
| Audit | 78 of 80 | 77 of 80 | 1 to 3 | 60 | 75 |
| Character animation | 51 of 80 | 59 of 80 | 2 to 2 | 67 | 82 |
| Controls | 35 of 40 | 35 of 40 | 1 to 0 | 63 | 72 |
| Co-op | 75 of 80 | 74 of 80 | 2 to 2 | 67 | 89 |
| Encounters | 60 of 80 | 62 of 80 | 2 to 2 | 96 | 83 |
| Loading | 69 of 80 | 67 of 80 | 2 to 2 | 56 | 75 |
| Loot | 70 of 80 | 72 of 80 | 0 to 4 | 51 | 68 |
| Playtesting | 68 of 80 | 64 of 80 | 3 to 1 | 67 | 89 |
| Vertical slice | 71 of 80 | 75 of 80 | 2 to 2 | 83 | 90 |
| Visual readability | 37 of 40 | 34 of 40 | 2 to 0 | 73 | 82 |

**None of the nineteen passed, so they are out.** Over round one plain AI had 683 points of 760 and the skills 691, for 12% more tokens; in round two the skills cost 18% more. Loot won all four votes, but for 3% more points and 32% more tokens. Character animation came closest with 16% more points: the gain was all in one of its two jobs, a cafe game where its helper really stopped the feet from sliding, and it lost the other. Encounters used 14% fewer tokens for about the same points, and split its votes. Controls and visual readability could no longer reach three votes after the first judge, so they had no second one.

What this does not show: two jobs a round and one run a side, so a small gap is luck. Many jobs were easy for plain AI, which hides small gains. All games were small browser games. A helper that has worked for hours on a big game may need a reminder that a fresh one does not. Tokens are thousands above an empty helper's.

### 2026-12-28, a guide for games that stutter, freeze or run out of memory, with and without

Same method as the five guides above. Two small browser games: one kept a picture of every place ever walked past until the phone closed it, one started another drawing loop each round. One run a side for each game.

| Round one, two jobs | Plain AI, of 80 | With the guide | Votes, plain to guide | Tokens, plain | Tokens, guide |
|---|---|---|---|---|---|
| Stutter and memory | 80 | 80 | 0 to 2, 2 ties | 44 | 55 |

**It did not pass, so it does not go in.** Plain AI found both causes by measuring. By the marks written first, round two was not run. Tokens are thousands above two empty helpers'.
What this does not show: Unity, Godot, Unreal, a graphics card, a real phone, other models, or bigger games. Full marks on both sides mean these two games were too easy to tell a difference. The guide became a lesson for people (`website/src/content/docs/learn/stutter.mdx`).

### 2026-12-28, an engine the app does not list, with and without one line

The line, in `game/engine.md`: "read the official manual of the installed version, then make a tiny test run, before you build". Each side built the same small catch-and-dodge game in the same folder. Claude Sonnet, one run a side. The marks were written before any run: ten checks by a program, then two Claude Opus judges who did not know the sides, with the letters swapped, 20 points a game each. Tokens are the helpers' whole totals in thousands, not above an empty helper's.

| Engine | Tokens, plain | Tokens, with the line | Points, plain, of 40 | Points, with the line | Votes |
|---|---|---|---|---|---|
| Excalibur 1.0.1 | 91 | 97 | 33 | 29 | plain, both |
| LittleJS 1.31.6 | 100 | 139 | 30 | 33 | the line, both |
| Pyxel 3.0.8 | 95 | 97 | 33 | 30 | plain, both |

**Loss: 16% more tokens (333 against 286) for no better work.** All six games passed the checks, and plain AI won 4 of 6 votes. So the line does not go in, and the page no longer promises what it said.

What this does not show: one run a side, so a gap of a few points is luck; engines with an editor of their own; rare engines with little written about them. The helpers could look up documentation online, and nobody counted which ones did. A helper without that reach may need the line more.

### 2027-01-02, guides for crash reports and for updates, with and without

Two guides for a game that people already play: one makes the game report its own crashes, the other covers updates, going back a version and patch notes for each store. AIs that had not seen them wrote the jobs, with ten hidden marks each. Claude Sonnet did every job twice, once plain and once told to open the guide first. Claude Opus judged without knowing the sides. The marks for staying were written before any run. Tokens are thousands above an empty helper's.

| Job | Plain AI, of 20 | With the guide | Judge | Tokens, plain | Tokens, guide |
|---|---|---|---|---|---|
| 1. Sort 40 crash reports and repair the game | 20 | 20 | plain, small | 45 | 64 |
| 1. Make a first browser game report its crashes | 12 | 18 | guide, clear | 38 | 58 |
| 1. Repair an update that damages saves | 16 | 18 | guide, small | 37 | 45 |
| 1. Plan a first update on four stores | 17 | 19 | guide, small | 47 | 47 |
| 2. Make a LÖVE game report its crashes | 13 | 13 | plain, small | 44 | 65 |
| 2. Find out why a browser game freezes | 20 | 19 | plain, clear | 42 | 54 |
| 2. Get an update with a new save format ready | 15 | 17 | guide, small | 39 | 49 |
| 2. Save a broken update on three stores | 17 | 13 | plain, clear | 32 | 32 |

Between the rounds the crash guide lost its part on reading reports, which had gained nothing, and the update guide got more store facts.

**Loss for both.** In round two the crash guide had 32 points to plain AI's 33, for 38% more tokens, and lost both votes. The update guide had 30 to 32, for 13% more, and won one of two. A second judge was planned for round two and left out, because no likely score could still save either guide. One run a side, so a gap of a few points is luck.
The crash guide's advice to ask the player first made games kinder to their players and brought fewer reports: both round two judges preferred the game that asked at the moment of the crash, or sent a report without a name by itself.
