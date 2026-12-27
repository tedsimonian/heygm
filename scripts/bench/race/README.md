# HeyGM against plain AI

A guide, skill, command or extra step stays in HeyGM only if this race shows it helps.

## What counts as a win

Written before any run, and the same for the whole of HeyGM and for one guide:

- **Win:** clearly better work for at most 10% more tokens, or equal work for fewer tokens.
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

   Give one AI the GM's text (`seat.ts text <seat-dir> gm`) and let it act with `seat.ts gm`. When a helper starts, do the same with `seat.ts text <seat-dir> crew` and `seat.ts crew`. The app's instructions, commands and refusals are the real ones.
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

**Asking first gives about twice the points for about twice the tokens.** It does not meet the win mark above, which allows 10% more tokens. The owner chose to keep it on 2026-12-27, knowing that; its cost should still come down.
The older way, where the GM hands out a rough game in plain shapes, lost both its votes by a large margin and is gone.

What this does not show: one run and one vote a person, people and answers made by AI, and no run of plain AI with the same questions, which would likely do well too. For the last three, asking and building were two helpers that each read the instructions, so one helper doing both should cost a little less. For the first three the tokens of asking first were not counted. The shipped page differs from the raced one in how the questions reach the person, on a card, and that card has not been raced.

### 2026-12-27, a screen to change the game's own powers and talents (`jobs/board/`)

Claude Sonnet, thousands of tokens above an empty helper's. The marks were written before any run.

| Side | Runs | Lines added for it |
|---|---|---|
| Plain AI, building its own editor | 28, 27 | 616, 593 |
| With the `game-boards` skill, first version | 24, 22 | 101, 100 |
| With one-way lines | 33, 28 | 84, 82 |
| On Google's A2UI library, as shipped | 31, 30 | 72, 83 |

**About the same tokens: a tie on cost.** Five of the six boards opened at once. The sixth named its parts with a dash, which Google's library refuses; the app now takes a dash, and that board opens unchanged.
Plain AI's editors were good. What they lack: each is a program of its own that needs Python and an open terminal window, and a helper at work hears nothing of a change.
The first version had no one-way lines, so both its runs changed the game's rule to fit the tree. That is why `oneWay` exists; all later runs kept the rule.

What this does not show: two runs a side, one small game, one kind of AI, no blind judges, and not the cost of the GM's turn, which is the same on both sides.
