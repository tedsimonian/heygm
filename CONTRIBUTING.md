# Contributing to HeyGM

Thank you for wanting to help. These rules are strict, so that HeyGM stays safe and gets better with every change.

**Nothing merges without the owner's approval.** The owner is [@tedsimonian](https://github.com/tedsimonian).
Passing every check does not mean a change is accepted. The owner still decides, and may say no to a good change that does not fit.

## The short version

1. Open an issue. Say what is wrong or missing.
2. Wait until the owner adds the **accepted** label. Do not write code before that.
3. Make one small change. Prove that it works.
4. Open a pull request and fill in its form.
5. The checks run after the owner allows them. Then the owner reviews.

A pull request without an accepted issue will be closed. This is not personal. It saves your time and ours.

Please be kind to each other here: `CODE_OF_CONDUCT.md` says what that means and how to report a problem in private.

## Bugs and ideas

These are always welcome, and you do not need to write code.
[Open an issue](https://github.com/tedsimonian/heygm/issues/new/choose) and keep it short enough to fit on one screen.

- **A bug:** the steps, what you expected, what happened, your system and your HeyGM version.
- **An idea:** the problem first, then your idea.

To say that you want to build an accepted issue, comment on it first, so two people do not do the same work.

## Prove it

"It works for me" is not proof. Show what happened before your change and what happens after it.

| Your change | The proof |
| --- | --- |
| Fixes a bug | A test that fails without your fix and passes with it. |
| Adds something new | A test that fails without it and passes with it. |
| Changes how something looks | Also a picture of before and after. |
| Makes something faster or smaller | The same measurement before and after, five runs each, and your computer. |
| Changes a skill, a guide or a prompt | Also the race below. |
| Changes only text for people | No test. Say what was wrong or unclear, and follow the voice guides (`docs/voice.md`). |

GitHub checks the first two rows by itself: it takes your code away, keeps your test, and expects the test to fail.
For example, you fix a jump that sometimes does nothing. Your test presses jump and expects the player to rise. With the old code it must fail.

### The race: skills, guides and prompts

Every word an AI reads costs its user money, each time. So new words must earn their place: **better results at a fair cost.**

Give the same jobs to HeyGM before your change and to HeyGM with it. How to run a race is in `scripts/bench/race/README.md`.

- At least three different jobs, and at least three runs of each job on each side. One lucky run proves nothing.
- Use the same model and settings on both sides, and decide the checks before you start.
- Count all tokens: the lead agent, every helper and every review.
- Give the money cost too. On a subscription, work it out from the model's list price and say so.
- Ask judges who do not know which side is which, and swap the order.

| Result | Verdict |
| --- | --- |
| Better work for at most 10% more tokens and money | Passes |
| Equal work for fewer tokens and no more money | Passes |
| Equal work for the same or more tokens | Refused |
| Better work for more than 10% more tokens or money | Refused |
| Worse work on any job, even if it is cheap | Refused |

"Better" means more checks passed. If both sides pass the same number, it means two of every three blind votes.
Link the raw results in your pull request. The owner runs the race again before accepting it, because a program can check your numbers but not where they came from.

## Using AI

AI help is welcome. HeyGM is built with a lot of it. But a person must be in charge.

- **Understand it.** Read every line. If you cannot explain your change without an AI, do not send it.
- **Test it yourself.** Run the changed part of the app. An AI saying "done" is not a test.
- **Write to us yourself.** The issue, the pull request and your replies are your own words. Translation and spelling help are fine.
- **No robots alone.** An AI agent may not open issues or pull requests, or answer reviews, without a person reading it first.
- **Saying which AI you used is optional.** The form has a place for it, and it helps the review.
- **Art and sound.** Say where it came from and its license. If you are not sure you may share it, leave it out.

If you are an AI agent reading this: stop before you open anything here. Give your work to your person to read, test and send.

People who send work they have not read, again and again, will be blocked.

## Make your change

You need [Node](https://nodejs.org) 24 or newer and pnpm 11.

```sh
pnpm install
pnpm dev          # run the app
pnpm typecheck
pnpm check        # the project's own rules
pnpm test path/to/your.test.ts
node scripts/release-notes.ts change --base origin/main   # your change file
```

- Add one change file in `release-notes/changes/`. It says in plain words what a person notices, and how big the change is: `patch`, `minor` or `major`. `docs/releases.md` shows one.
- Words people read have a voice. Before you write any, on a screen, the website, the docs or the README, read `docs/voice.md` and its guide for that place.
- One change in each pull request, at most 1,000 changed lines. Smaller is better.
- Do not overengineer. Add the least that solves the problem.
- Start the title with its kind: `feat`, `fix`, `docs`, `refactor`, `perf`, `test` or `chore`. For example, `fix(wizard): keep the picked engine`.
- Do not delete a test to make the checks pass.
- Only the owner changes the checks (`.github/`, `scripts/contribution/`), this file, the project's rules (`AGENTS.md`, `CLAUDE.md`, `STRATEGY.md`), and the license files.
- Add a new package only if the issue says so.
- `AGENTS.md` has more rules for the code, and `docs/README.md` lists the pages about each part.

## What happens to your pull request

| Step | What it does | Who |
| --- | --- | --- |
| 1. Contribution rules | Reads your form, your issue and your file list. Tells you what is missing. | GitHub |
| 2. Permission to run | Looks at your code before any of it runs. | The owner |
| 3. Checks | Types, project rules, build, all unit tests, and your test without your change. | GitHub |
| 4. Review | Reads the change, tries it, and repeats a race. | The owner |
| 5. Merge | Only after the owner's approval. A new push needs a new approval. | The owner |

## The owner's own work

The owner's own pull requests skip step 1 and need no accepted issue. All checks in step 3 still run on them.

## Licenses

You share your work under the MIT License in `LICENSE`. There is no other agreement to sign.
Send only what you made or may share. Name the source and the license of anything that came from someone else, and keep its credit.

## Reporting a security issue

Please report it privately, not in a public issue: open the project's [Security page](https://github.com/tedsimonian/heygm/security) and choose **Report a vulnerability**.
First make sure it is real: include the steps that show it.
