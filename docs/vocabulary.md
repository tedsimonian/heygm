# The vocabulary (plain-language pass)

The code side of the plain-language pass.
How the app sounds, and who speaks where, is `docs/voice/app.md`.
The design skill’s [Vocabulary](../.claude/skills/heygm-design/copy/Vocabulary.prompt.md) owns the rule and its say / never-say table.
Its computer naming row covers local screens, other screens, shared copy and the docs site.
The [glossaries](../.claude/skills/heygm-design/copy/glossary/README.md) carry the same distinction for translations.

## Notes

Moved verbatim from `AGENTS.md` on 2026-09-24; `docs/README.md` lists this page.

- The vocabulary (roadmap 1.5,
  the plain-language pass;
  the design skill's `copy/Vocabulary.prompt.md` is the ONE home of the rule and its say / never-say table - extend it first,
  then implement;
  the person adopted the restored wording,
  keeping "the checks",
  "bring it up to date",
  "version",
  "where the project lives",
  "sign-in",
  "project" and the "Continue:"
  prefix):
  every string the app shows is written for someone who has never opened a terminal - your project,
  a pull request,
  the checks passed or failed,
  a branch,
  a working copy for the isolated copy,
  merge,
  a commit,
  your plan's allowance,
  your sign-in,
  a stronger model - and a technical name appears only where the person chose it (a model,
  a provider,
  a plan),
  where it is the thing itself in mono (a PR number,
  a key,
  a SHA),
  or one click deeper (the record card's evidence rows;
  Observe,
  which is exempt outright,
  as are the exporters,
  a helper's report and everything under `docs/`).
  `src/shared/vocabulary.ts` is the table's code side (`DELIVERY_WORDS` for delivery prose, `PROJECT_DELIVERY_WORDS` for compact project badges and policy choices, `AUTONOMY_WORDS`, `RIGOR_WORDS`, `CHECK_WORDS`); the setting is shown as Rigor, and its visible labels are Quick / Default / Careful for stored quick / standard / reviewed, respectively, so a feed line, a Settings row and the fact strip never disagree; `src/shared/plainProblem.ts` is the error row's (a feed line maps a raw error to what happened and what to do, the raw text staying on the record and in Observe), and the delivery feed lines (`src/core/tasks/taskFeed.ts`) are authored from the event's data, never its record text; the stored values (`direct-pr`, `reviewed`, `green`) are unchanged.
  The completion pair is labelled `Merge the pull request` / `Add it to the game` by the posture,
  `Merge in the next batch` on batched pull requests (whose click puts the change in line for its next batch,
  an earlier task),
  and,
  where the click keeps the person's approval (`docs/delivery-rigor.md`,
  "A kept merge approval"),
  `Merge when checks pass` while checks are pending or unreadable,
  and `Merge after fixing errors` when checks fail (`Merge the pull request`,
  or `Merge in the next batch` on batched pull requests,
  while the person's override passes the checks at the card's version),
  a host settle result reads `Merged #N on GitHub.` / `Merged "title" into <branch>.`,
  naming the branch a local merge went into,
  a refusal `Cannot merge: ...`,
  and the strip names the project,
  the helper's model (labelled Model,
  as every surface labels a model),
  care,
  pull request and checks when those facts are known.
  The rule governs the app's own words; no prompt carries it to the models, and the GM and studio write their cards in the words they judge clearest, technical terms included (`STRATEGY.md`).
  A banned-word lint is deliberately not added - "the checks failed" needs the word checks.
  A card the app itself writes that no recording holds is read by hand against the table in `tests/fixtures/plain-language/labels.jsonl` (`plain`, keyed by `cardLabelKey` = sha256 of title and body), and the end-to-end spec that shows it fails when its words no longer match a row.
- The five sentence habits (contract 4.58,
  an earlier task;
  home in the design skill's `copy/Vocabulary.prompt.md`,
  "How a line reads";
  `CARD_AUTHORING` carries them):
  one fact per sentence in at most 25 words,
  one name per thing with the full name where two things share a number,
  the doer named,
  the thing said literally,
  three or more actions in a row as a numbered list.
  They came out of a trial of ASD-STE100 on five real cards: the full standard was not adopted, because its dictionary rejects the table's own words ("pass", "fail", "fix", "now", "why") and its text may not be reproduced, so no word list of it lives in the code or the prompts.
  MEASURED, never linted: `clear_copy_share` in the replay gate scores a hand reading filed in one row per recorded card of `tests/fixtures/plain-language/labels.jsonl` (`clear`, with `clear_note` naming the habit that broke).
- A pull request a card body names by its number is a link to its page (the design skill's `copy/Vocabulary.prompt.md` table row and `components/cards/TaskRecord`,
  "Pull request links"):
  `CARD_AUTHORING` asks the author for `<a class="gm-mono" href="its page">PR #N</a>` with a page a tool answered,
  and `pr_link_share` in the replay gate scores a hand reading filed in the same rows of `tests/fixtures/plain-language/labels.jsonl` (`pr_links`,
  with `pr_links_note` naming the number that stayed text).
- A card about a change (home in the design skill's `copy/Vocabulary.prompt.md`,
  "A card about a change";
  `CARD_AUTHORING` carries it):
  it says near its start whether people using the project will notice it,
  naming any loss beside any gain,
  and a card recommending for or against a change also says how serious the problem is and what people would notice,
  lose or risk.
  MEASURED, never linted: `change_effect_share` and `change_stakes_share` in the replay gate score hand readings filed in the same rows of `tests/fixtures/plain-language/labels.jsonl` (`affects` and `stakes`, each with a note).
- How a card names a task's start (the design skill's `copy/Vocabulary.prompt.md` table row;
  `CARD_AUTHORING` carries it):
  file means the backlog alone,
  where work waits for Start;
  start is for work begun now,
  or with its moment for work that starts by itself ("starts once HGM-12 merges");
  a decision proposing new tasks lets the person file or start each.
  The GM's reply and feed line after `create_task` follow it ("Filed HGM-12 in the backlog",
  "waits in the backlog",
  "starts when HGM-11 finishes";
  `src/core/orchestrator/gmTaskTools.ts`,
  `intake.ts`).
  MEASURED, never linted: `task_verb_share` and `section_question_share` in the replay gate score two more hand readings in the same rows (`task_words` and `sections`, each with a note).
- What a device is called (the person's "computer everywhere" for the Linux plan):
  `src/shared/deviceNames.ts` owns the shared device terms in code:
  "this computer",
  "another computer",
  "the computer where your GM lives",
  and "a computer" or "a phone" by the system a device reports (`deviceNoun`).
  The design skill’s computer naming row decides when to use a computer’s name instead.
  Saved ids keep their older names (the `mac` device kind, `this-mac` for where a task runs), and macOS's own names for its settings stay where the sentence points at macOS.
