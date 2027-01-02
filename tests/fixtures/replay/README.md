# Replay fixtures

Recorded person sessions for the interaction eval gate (`docs/replay-harness.md`). Every subdirectory is one session laid out like an app userData directory, so `pnpm replay:person --user-data tests/fixtures/replay/<name>` and a real MacBook export run the same way:

```
<name>/
  gm/sessions/*.jsonl          the GM's rolling transcript
  gm/claude/<id>.jsonl         or a Claude-served one: the app's copy of its client's transcript
  gm/claude/<id>.served.jsonl    and the served sidecar beside it (docs/provenance-capture.md section 4)
  helpers/<task>/sessions/*.jsonl   each helper it drove
  supervision/sessions/*.jsonl        the supervision session's triage turns
  tables.json                         scrubbed rows: tasks, cards (supervision_outcomes, person_asks, card_messages when present)
```

`baseline.json` is what the committed sessions score at the current code. It changes only in a PR that explains every moved number.

## Fleet recordings

Both are independently authored examples in the historical Pi session and table formats.
They use fictional projects, tasks, paths and transcripts, not exports from a person's machine.

- `fleet-person-only` follows a harbour timetable over 12 person turns and 22 legacy operational turns.
  It has no helper recordings.
  All 18 supervision rows store the first 160 characters of their served wake, exercising the legacy prefix join.
- `fleet-mixed` follows a greenhouse studio over 36 person turns, including two host-retired and five emitter-withdrawn cards.
  It has 174 exact supervision joins and 164 helper turns: 140 play, and the other 24 name the missing start, unseen cards or unplayed steers.
  Its tables contain a duplicate note pair and a plan-versus-settle pair that must not count as a duplicate.

## Plan-to-build recordings

`handoff-approval` and `handoff-start` are independently authored recordings about a fictional forecast board.
The first includes a pre-recovery structured answer receipt and a Claude-format planner session with its served sidecar.
A person reply reaches the original card, the planner revises that card and reports, and agreement closes the plan without starting a builder.
The second starts one on-request builder grounded in that plan, and the builder plays its first recorded turn.
Both choices are labeled in `tests/fixtures/approval-labels/labels.jsonl` so the gate distinguishes the miss from the start.

## The Persistent recording: `dec23-persistent`

`dec23-persistent/` is two GM turns written by hand for HGM-16723, like `oct22-program`: the person asks for long, hard work on a fictional ledger's schema move, then says it will take most of the day, and never names Persistent reasoning.
The GM answers with one `spawn_helper` and one `update_task`, neither naming an effort, as the served guide asks, since only the person chooses Persistent.
The tool answers are written in the live host's words with a made-up key and id, and its tables are empty.
`tests/replay-person-session.test.ts` replays it and checks that the task holds no named effort; it has a baseline row like the others.
It shows the host keeps what the guide serves; it is not evidence that a live model writes it.

## The finished-answer recording: `answer-finding`

`answer-finding/` is an independently authored recording about a fictional docs project, written by hand for HGM-8358.
A reply task drafts an answer to issue 12 and waits on its send card.
An answer task checks that draft against the reply guide, finds it leaves out the required thanks line, and finishes with its own note up.
The GM's recorded answer to that report's wake steers the reply's helper to add the line: the act a context row alone never prompted.
A second answer task checks the issue 14 draft, finds nothing short, and finishes with its note up; the recorded answer to its wake takes no action, the counter-case where the person's question needs only its answer.
Last, the person presses Done on the issue 12 note and asks for the line and the cause; the recorded turn steers the reply's helper with the person's words.
`tests/replay-person-session.test.ts` checks that both report wakes reach the GM, that the steer lands, that the issue 14 wake stays unacted, and that the Done reaches the next turn as "marked the answer Done".
Its cards carry no plain-language labels, so it adds nothing to the copy rows.

## The plan-needs recording: `plan-needs`

`plan-needs/` is an independently authored recording about a fictional chat app, written by hand for HGM-8804.
Two plan tasks each put up a plan card with parts, and the replay plays each card's `parts` through today's check.
The chat export plan's Export button calls the channel its first part adds, so it declares that need `approved`: the approved version holds the channel.
The 2.4 release plan's announcement waits for the release that ships offline mode, cut from the default branch, so it declares that need `merged` with a `why` saying so.
`tests/replay-person-session.test.ts` checks that both cards keep their chains as declared; a merged need without a `why` would be refused and keep nothing.
Its cards carry no plain-language labels, so it adds nothing to the copy rows.

## The risk radar recording: `radar-care`

`radar-care/` is an independently authored recording about a fictional meter app, written by hand for HGM-11293.
Three builders each report their declared risk radar reading.
The first matches a standing direction asking a careful review of a change rated high on Sensitivity and asks the GM, with `needs_gm`, to raise its care; the recorded answer sets its rigor to Careful citing that direction and starts its review with `review_of`.
The second matches a direction letting a change rated low on every dimension run at Default; the recorded answer sets its rigor to Default citing it and starts no review.
The third reads high on Sensitivity with no direction naming a reading, and the recorded answer takes no action.
`tests/replay-person-session.test.ts` checks both care edits with their directions, the one review, and that the third wake stays unacted.
Its cards carry no plain-language labels, so it adds nothing to the copy rows.

## The spent allowance recording: `spent-allowance`

`spent-allowance/` is an independently authored recording about a fictional orchard app, written by hand for outside request #657 (HGM-17088).
Its `tables.json` carries an `allowances` table: the account each helper runs on, the level its one model serves, the share left, and for some the moment it runs out and when it resets (`scripts/replay/allowances.ts`).
The real router, level board and cut-off contract read those rows, so each spent allowance pauses its helpers and wakes the GM as it does live.
Four helpers start, and four allowances run out in turn:

- Grok, for 7 days, with room at its level elsewhere: the recorded answer carries the work on with `update_task` `unstick` `move`.
- Kimi Code, for 20 minutes: the recorded answer lets it wait.
- GitHub Copilot, for 7 days, under a standing direction to wait for it: the recorded answer lets it wait.
- ChatGPT, for 7 days, once every other model that takes Hard work has run out: the wake names no model, and the recorded answer lets both its tasks wait.

`tests/replay-person-session.test.ts` checks the reset and the model each wake names, and that the one recorded move is accepted and the only one.
The recorded answers are written by hand, so they show the host carries each choice out, never that a model makes it (`docs/account-evaluation.md`, "Spent allowance evaluation").

## The closed-choice recording: `closed-choice`

`closed-choice/` is an independently authored recording about a fictional orchard app, written by hand for HGM-17284.
A planner puts up its plan card and then a note, and the person picks the action the plan did not recommend, answers its question with the option it did not recommend and adds words of their own; the choice closes the plan.
The person then asks what they picked, and the GM reads the task by key.
The plan's card is not the task's newest, so only the read's `resolution` holds what the person chose from.
`tests/replay-person-session.test.ts` checks that the read holds the picked action, both answers and the card's words, with no markup.
Its cards carry no plain-language labels, so it adds nothing to the copy rows.

## The Claude-served recording: `sep26-claude`

`sep26-claude/` is a GM session served by the Claude seat (a hermetic recording with authored inputs). It was recorded by `tests/replay-claude-session.test.ts`, which plays a scripted person session through the REAL GM agent on the Claude seat, over the SDK's own client boxed by the seat's hermetic harness (`tests/helpers/claudeSeatHarness.ts`: a throwaway config dir, a dummy token, a local stub of the Anthropic API). Only the model's answers are scripted:

- the person asks for the flaky sign-in test to be fixed - a spawn;
- asks how the studio is doing, and while that turn is mid-tool adds "Also have someone fix the typo on the settings page." - a steer the client folds into the running turn, answered with a second spawn;
- asks whether to release tonight - a decision card with a default, which the person answers "Wait for the fix", and the GM hears the choice as a wake.

It replays 4/4 person turns and 1/1 op turns. The two helpers carry no recordings (the session is about the GM), and the model reads `mock-1`, the stub API's name.

To re-record it (a client update that changes what the transcript holds, say), run `HEYGM_WRITE_CLAUDE_FIXTURE=1 pnpm exec vitest run --project integration tests/replay-claude-session.test.ts`: the recording goes through the replay's own export and its scrub pass, with the throwaway HOME written as `/Users/person/Library/Application Support/gm-3000`. Its card's plain-language label is keyed by its words, so a re-recording keeps it; then `pnpm replay:gate --write-baseline` and explain every moved number. Nothing in it came from a person: the words are the script's, and no credential, token or machine path survives.

## The program reconstruction: `oct22-program`

`oct22-program/` is one GM turn written by hand for HGM-799 piece 3 and rewritten for HGM-3022, like the reconstructions below: the person says "Loop on the flaky checkout tests: keep fixing them until the whole suite passes." in a local-only project, and the GM answers with one `spawn_helper` whose free constraint says "Use start_program to do this", as the served Programs guide asks, writing no script. The tool answer is written in the live host's words with a made-up key and id. Its tables are empty. `tests/replay-person-session.test.ts` replays it as one helper task and no program the GM filed (`docs/replay-harness.md`). It has a baseline row like the others. It shows the host takes the hand-off the guide serves; it is not evidence that a live model writes it.

## The reconstructions: `sep14` and `sep04`

The raw Sep 4-5 and Sep 14 dogfood sessions were not on the machine when the harness was built, so these two were reconstructed from the evidence in `fm3000-interaction-sys-improve-s1/report.md` (sections 2.2 and 7), the same way the P0 helper replays were. They are kept beside the authored fleet recordings because the F1-F9 mode tests assert on them:

- `sep14` - the frustrating evening: the six ghost helpers (F1), the ba13eadd wake storm, its garbled report and the cancel (F2, F3, F9), the c9dab1e7 plan-card escalations and lock-refused steers (F2, F9), the "delivered" question thread with its restated helper notes, the table card and the 3,885-character note (F4, F5, F6), the branch-collision start (F8), and the merge-click question (F7). `helpers/ba13eadd` and `helpers/c9dab1e7` are the P0 fixtures, moved here unchanged; `studioSupervisor.test.ts` and `inboxStore.test.ts` still read them.
- `sep04` - the fake merge buttons: three decision cards with per-PR merge ids the host never dispatched (F7), the consult that hit its bound, the scout's truncated self-brief escalations, and the GM card that restated the scout's finding (F4).

Message wording, ids, and counts follow the report where it gives them and are paraphrased where it does not. The numbers these fixtures score are the replay's numbers, never the report's measured Sep 14 values (those live in `scripts/interaction-metrics.ts`).

`lock-refusals-sep14.jsonl` is the P0 lock-refusal reconstruction that `studioSupervisor.test.ts` replays directly; it is not a userData-shaped session.

## Exporting a recording for private analysis

```
pnpm replay:person --user-data /path/to/exported/userData \
  --from 2026-09-14T01:30Z --to 2026-09-14T07:30Z \
  --export-fixture /path/outside/the/checkout
```

copies the evening's window (the trim rule in `docs/replay-harness.md`) through the scrub pass (Observe's redaction on every string, image payloads dropped). Keep exports from private user data out of the repository; to add a fixture, use independently authored or hermetic inputs and review the result by hand - then run `pnpm replay:gate --write-baseline` and explain every new or moved baseline number in the PR.

## The recording with a fold: `after-fold`

`after-fold/` is an independently authored recording about a fictional tide-chart project, written by hand for HGM-16820.
The person asks for a chart, whose helper puts up a color question; then the GM's older turns are folded into a summary (a `compaction` entry), and the person asks for a change to the chart, a new name for its task, and a second task.
After the fold the recorded GM reads the chart's task whole by its id and steers its helper, and never reads the open work list.
`tests/replay-person-session.test.ts` checks that the context after the fold says the waiting chart and its card as one line each, that the chart's row comes whole once it changes, and that the steer and the start land.
Its cards carry no plain-language labels, so it adds nothing to the copy rows.

## The asked-form recording: `asked-form`

`asked-form/` is an independently authored recording about a fictional garden app, written by hand for HGM-16652's plan, part cards-take-asked-form.
The person asks the GM for a card that animates on its own, like a radar sweep that keeps going, and the GM's card brings its own `<style>`, a `<canvas>` and a script that starts on arrival and loops.
The person then asks how often the soil sensor syncs, on a card with a slider to drag; the GM starts the answer task, whose helper's card brings its own `<style>` and a slider its script drives, and reports.
`tests/replay-person-session.test.ts` checks that both cards go up under today's lint.
Its cards carry no plain-language labels, so it adds nothing to the copy rows.
