# The durable inbox

Every steer and wake the host delivers rides one durable, lane-per-recipient inbox.
The whose-turn rule that decides whether a report wakes anyone is `docs/report-sort.md`.

## Service-owned lanes

The composition root declares a non-task consumer with `InboxStore.reserveServiceRecipient` before task recovery runs.
`StudioWatch` never delivers or deletes a declared service lane as orphan task guidance, including when a caller sweeps one lane directly.
The correction question and pending-case lanes declare their owners before boot recovery; their own consumer alone handles acknowledgement and withdrawal.
The gm and retired supervision lanes retain their existing ownership.

## Observing accepted rows

`InboxStore.onEnqueue` observes a new row after its insert, synchronously before the caller continues delivery.
A listener may schedule ancillary inbox work, never an external effect; the enclosing caller transaction includes those writes.
Each listener has its own savepoint, so a failed listener rolls back its ancillary writes without rejecting the original message or preventing later listeners.
The diagnostic contains no message or exception text.
Reads, delivery attempts and redelivery do not notify these listeners; the coalesced `onChange` notification remains the invalidation signal.

## The honest retry

Person-approved 2026-09-26 (the idle studio recovery specification, Q1: backoff forever).
A delivery attempt is a model turn.
A provider failure spends no attempt.
A task lane has nowhere else to go, exactly as the GM's lane has none.

- A `turn_failed` that `src/shared/authFailure.ts` does not classify as a sign-in problem releases its rows through `InboxStore.releaseAfterProviderFailure`: the attempt is given back, `failures` counts one more, `failing_since` remembers when the row first failed, and `next_attempt_at` is the backoff - 90 s, 3 min, 5 min, 10 min, then every 15 min, forever (`INBOX_BACKOFF_MS`).
  Nothing is ever parked for a provider failure; the row is delivered on the first attempt after the provider answers.
  The person's guidance marks are read in the order of their marks,
  whatever wraps them - pictures,
  a tracked answer's request or its cancellation (`guidanceMarkOf`) - and whatever their row order:
  a marked row waits behind a lower mark the conversation has not taken - one waiting out its backoff,
  spent,
  stuck at its provider,
  or carried by a native steer the session has not read yet,
  one still being sent (`StudioSteer.steering`) or one a computer that runs work answered undelivered,
  whose rows go back only at the turn's end (`StudioTurn.carriesUnread`) - both in the sweep (`StudioFacts.deliverableRows`) and as a new steer is recorded (`StudioFacts.markedBehind`),
  so a helper never declares a newer mark first;
  unmarked rows go on as before.
  One delivery takes what one prompt or steer carries as a prefix of that order, and the rest stays due for the next: the pending selection's 50 rows, the pictures one model request takes (`oneRequestOfRows`, below), and, for a computer that runs work, the rows' words and base64 pictures up to its link's 64 MiB frame less the room the order's envelope keeps (`SESSION_ORDER_ROOM`); a session on this Mac takes no frame limit.
  A prompt to a computer that runs work is then measured whole, the turn's context and the invoke envelope included (`ModelSession.promptOverflow`): while it would pass the frame, its last row leaves it unspent and stays due for the next prompt, down to its first row.
  The connection refuses an order longer than one frame before sending it (`Connection.ask`, `OrderTooLongError`), so it never cuts the link; a refused steer's rows go back on their retry ladder.
  A refused prompt ends its turn with the task open, and its rows spend an attempt as a refusal does rather than wait on the provider backoff, since the same words are refused however long a retry waits: a row no frame can carry is set aside, whole, after its last attempt, and the rows beside it go meanwhile.
  A Helper tab line or card reply always fits a frame; the GM's message has no such bound.
  A marked row whose order a computer's link refused with it alone keeps the refusal on the row (`refused`,
  `StudioWatch.releaseTooLong`):
  the refused order's length;
  a renewed conversation's reason the prompt led with is its context,
  not a row beside it.
  The refusal and the attempt its claim spent commit together, so a restart keeps both or neither.
  Every framed link has the same limit, so another work computer changes nothing for a row longer than any frame alone, though a row whose fit turns on its link's spelling can fit a computer whose link speaks a shorter one: a send fits once the whole order that would carry the row now fits one frame, rebuilt by the same writer as a sent order and framed as the connection frames it, pictures and invoke envelope included, without claiming or writing anything (`candidateFrameBytes`, `composePrompt`, `promptOrderArgs`).
  While a turn that takes steers runs there,
  that order is a native steer of the row's line alone,
  as the sweep sends the rows put back (`StudioWatch.sweepTaskLane`);
  otherwise it is the next prompt with its summary rule and context,
  which fits once fewer pending requests ride beside the row or the summary setting writes a shorter rule.
  A row whose line alone,
  in a steer in the shortest spelling a link may speak under the shortest request id,
  passes the frame is longer than any frame alone,
  and this computer's sessions have no frame at all (`StudioFacts.guidanceUnfit`,
  `shortestChannel`).
  The rebuilt order is the row as it goes back (`InboxStore.putBack`), without the replay note a cut turn adds, under the mark it would go back under; it counts a review assignment as last served and the backlog's lead line as part of the row.
  It frames the order as the task's computer's link would frame it now,
  its next request id and channel spelling included,
  read from the connection that owns the count whether or not a conversation is open there,
  so a task with no runtime is weighed the same way (`HomeConnection.framing`,
  `StudioMachines.frameRoom`);
  while no link reaches that computer it weighs the order in the shortest envelope any link gives,
  the shortest id and spelling,
  so missing link facts never keep a row out that a link could take.
  The refusal keeps only the bytes refused, never the link's allowance then.
  The count belongs to the home's one connection, shared by every work computer's link (`startConnection`): a work computer that reconnects may speak another spelling but finds the count where it was, and only a new home connection, as when this app starts again, counts from one, so an order a long-running home refused can fit after a restart.
  A row put back is marked `tried`, since the count can still grow before it goes; if the link refuses it again, the refusal is unsent, the row's ladder is spent at once and it is set aside again, still holding, and `again` keeps the attempts it had made, which its wake tells.
  Set aside,
  such a row stays set aside through the GM's next message,
  still holding the kept merge,
  until the order that would carry it then can pass;
  the merge's wait reads that current fit,
  never a copy kept on the approval,
  and the GM's wake,
  read later than it was queued,
  tells the refusal rather than the fit when it was queued (`refusedKind`):
  its message puts back only the rows the order that would carry them then can take,
  a row longer than any frame alone needs a move,
  and one too long only with what its order carried,
  or with its link's framing,
  goes once the next order that would carry it fits,
  as a steer into a running turn,
  a prompt with less beside it,
  a link that speaks a shorter spelling or this app's restart,
  which counts its orders from one again,
  can.
  The prompt a task resumed with no runtime takes is chosen and measured the same way (`StudioWatch.sweepTaskLane`).
  Within that order each GM's message comes after every row it put back (`leads`), even when a newer person mark sorts one of those rows behind it, so no prefix carries the message without them.
  Marked guidance the lane sets aside after its attempts leaves the kept merge approval standing and holds its merge on each such row (`KeptApproval.strandGuidance`,
  in the transaction of `StudioWatch.escalateTaskGuidance` that sets the rows aside and queues the GM's wake):
  later messages go on,
  and no later mark the helper declares lifts that hold - the GM's next message to the task puts those rows back on the lane,
  ahead of it,
  under new marks the helper then reads and declares;
  that message goes through the lane with them,
  and each row put back names that message's row (`leads`),
  so that message waits until the rows it put back go - also when they go over several deliveries,
  wait out a retry or are set aside again until a later message puts them back,
  when a waiting message that carries a mark takes a new one after theirs - while other rows go their own way,
  and a prompt lists none of those messages' tracked requests as pending meanwhile,
  nor the request of any row still unread,
  on its way or set aside,
  which arrives with its own row (`docs/delivery-rigor.md`,
  "Kept merge approval").
- A helper's retry never adds words its conversation already holds (`HeldWords`, `src/core/orchestrator/heldWords.ts`).
  A conversation keeps a failed turn's input - Pi drops only the failed reply when it next sends - so the rows of a provider-failed turn whose input the session read (`input_read`) stay held for that conversation, by its session id.
  The retry leaves their words out and opens with one short line saying the provider failed an earlier turn (`PROVIDER_FAILED_RETRY_LINE`); rows that arrived since go as usual, and a row the session never read goes whole.
  A row stays held while its own backoff keeps it off a newer row's turn, even when that turn fails too.
  A held row waits for the next turn rather than being steered into a running one, a renewed conversation holds none of them, and any other end of the turn that carried a row lets it go.
  Held rows live in memory only, so after a restart of this app each goes once more, whole.
  The GM's own lane keeps its own retry.
- A review's current assignment and the pending-requests snapshot are held the same way as the standing directions (`studioDirections.ts`):
  a turn sends each again only when it changed,
  or when its conversation never read it,
  started over or folded (`heldAssignment`,
  `heldPending`).
  A review assignment that changed after its conversation read it is sent as only what changed since that read (`heldReview`, `docs/review-handoffs.md`).
- Before a GM's or helper's Pi prompt is sent,
  its conversation and the prompt are measured against the model's context window,
  less the smaller of Pi's 16,384 and the session's compaction reserve,
  with Pi's own estimate (`PiRollingSession.fitsWindow`,
  `src/core/pi/rollingSession.ts`),
  as a local model's always were (`localInputFits`).
  One that cannot fit is shortened by Pi's compactor first; one that still cannot fit, or whose conversation alone already passes the window, ends the turn as the context limit with no request built (`contextOverflow`), since a summary request would carry the whole conversation.
  When the provider fails the summary request itself, the turn ends with that request's own failure and no context limit, so it takes the same retry or sign-in path as any provider failure; only Pi's refusal to compact (nothing older to fold, or already folded), a summary request the provider refuses as too long (Pi's `isContextOverflow`, or a connection closed as too big, `isMessageTooBig`), a summary request Pi's output clamp trimmed for room that stopped for length (`ObservedRequest.trimmed`), and a summary request that failed once its timeout had passed (`ObservedRequest.timedOut`), whose retry would send the same request again, count as the context limit (`summaryAtLimit`, `src/core/pi/summaryLimit.ts`).
  A prompt that fits is still preceded by a summary when Pi's next summary would no longer have room to be written (`summaryCrowded`,
  `docs/gm-runaway-hardening.md`,
  "Conversation length");
  that summary failing fails nothing,
  and one failing at the limit,
  or cut by the GM's watched request bound,
  lets that prompt be answered and ends the conversation as the context limit at the next one (`SummaryGuard.early`,
  `src/core/pi/summaryLimit.ts`).
  A model with no known window is not measured.
- A turn that failed on the model's context limit (`contextOverflow`) takes no honest retry: its conversation would only fail again, with its rows appended once more each time.
  Its helper continues once in a fresh conversation,
  and a second such failure there wakes the GM instead,
  and the task's next wake opens a new conversation (`docs/gm-runaway-hardening.md`,
  "Conversation length").
- A provider error Pi retries inside the same prompt is not a `turn_failed` until that retry fails or is cancelled (`holdingRecoverableAttempt`, `src/core/pi/failedTurns.ts`).
  A retry that succeeds is a clean turn: its report is kept, and the guidance is acknowledged.
  Each attempt's measured usage is recorded either way; only the provisional failure and its closing text are withheld.
- A turn the client began by itself, such as a Claude helper's turn after a background command ended (`docs/claude-client.md`), carries no lane row.
  When the provider fails it,
  the host leaves one carry-on row on the lane (`turn-resumed`,
  `stopped: "provider"`) and releases it through `releaseAfterProviderFailure` at once,
  so it rides the same backoff,
  wakes the GM once as an outage,
  and goes out as the helper's next turn when it is due;
  a carry-on row already waiting from such a failure counts one more failure instead of a second row (`StudioTurns.endTurn`).
  A lost sign-in, a turn too long for its model and a context-limit failure leave no row and keep their own paths.
  The restart's carry-on notice does not count that row, since it waits on the provider, not on a restart (`StudioWatch.announceCarryOn`).
- The provider answering on a lane - any clean turn - ends its outage (`InboxStore.endOutage`): every row still backing off is due at once.
- Attempts still count what the ladder was built for: a steer or a resume that throws, and a sign-in failure (which also raises the sign-in card, once).
  A sign-in the provider refuses as a turn starts, thrown instead of reported, is the same failed turn: the task stays open and idle with its working copy, and the sign-in card names it by its key and title.
  A task moved to another provider gets its lane back whole: its waiting rows are due at once with their attempts given back (`movedProvider`, `docs/task-record.md` "Moving a started task to another provider").
  Three of those still escalate loudly and stop.
  A refusal's row is due one `INBOX_GRACE_MS` after its attempt began; `pending` reads `next_attempt_at` instead of a fixed grace.
  A development or end-to-end run may shorten that grace with `HEYGM_INBOX_GRACE_MS`, so a journey that quits mid-turn sees its redelivery without waiting 90 s; a packaged build always uses `INBOX_GRACE_MS`.
  The sweep that delivers it runs on the app's tick, which such a run shortens too (`HEYGM_TICK_PERIOD_MS`, `docs/architecture.md` "One clock").
- Wakes to the GM,
  per outage:
  one at its first failure,
  one if it is still failing fifteen minutes in (the person:
  "'30 minute still down' is too late. can we make it 15?"),
  and one when an attempt succeeds after two or more failures.
  A failure to reach the provider at all is told once for its computer instead ("A computer that cannot reach the provider" below).
  The still-down wake is once per outage even across a restart (its once-identity, "The wake envelope" below).
  A lane whose model has answered since its last failure is not still down, though its outage ends only when that turn does: a retry that is working now, such as one a computer that runs work took up again after it quit, sends no still-down wake (`IdleLadder.checkStillDown` reads the runtime's `answeredAt` against its `failedAt`).
  A spent allowance gets no still-down wake: a lane whose newest failure reads as its plan's allowance running out (`isSpentAllowance`, the feed line's own reading of a typed class or a prose backend's words, `TaskTurns.lastFailure`) waits for the reset, so its first wake says it is told again only when it answers (outside issue #2037).
  Each failure is still its own line on the task's timeline, and identical repeats keep deduping as they always have.
- The feed says what happened and that the app tries again on its own,
  never asking anyone to try again:
  each failure the retry takes records its outage on its timeline row (`data.retry`:
  how many tries failed and since when),
  and the outage's rows share one fold (`providerOutageFold`,
  by when it began),
  so Activity shows one line per outage,
  updated by each failure and by the helper answering again (`answeringAgainLine`).
  A helper's turn the provider refused, its 400, reads "the provider refused the helper's request" (`studioProblem`); the GM's own failure and a forge's answer keep `plainProblem`'s words.
  A failure the retry does not take tells the GM instead,
  so its line never asks anyone to try again either:
  a task that fails closes,
  or closes as its merge when its change already merged,
  and its helper's failure is sent to the GM (`StudioSessions.finish`);
  a failed turn on a task that lives on,
  such as a report set aside,
  a lost sign-in or a turn too long for its model,
  wakes it with that failure (`StudioTurns.turnComplete`),
  and a cut-off's account wake tells it once for every helper on that account.
  A turn that failed on the model's context limit says instead that the helper goes on in a new conversation, whatever words the provider used (`contextOverflow` on its record).
  Words no rule names read "something went wrong - your GM is told" on both a Failed and a Problem line,
  and a program's task,
  which has no helper,
  reads "something went wrong" on its Failed line (`unretriedProblemSaid`).
  A named line that would ask to try again, such as "could not reach the provider", ends "your GM is told" instead, and a program's task keeps only what happened.
  The task's record and its stall card read the same choice as its newest Activity line (`failureProblem`):
  a failure the retry took says the app tries again on its own,
  or that it stopped and the GM is choosing what to do.
  A Problem line keeps naming the GM after its task goes back to the queue and loses its assignee, since only a helper's turn or merge leaves a failure on a task that lives on.
  While a task lane retries between turns its status reads "Retrying at its provider" (`workPosture.atProvider` `retrying`), on the desktop and the phone alike.
- Boot's `resetInFlight` already re-delivers, so a quit during an outage heals on its own.
- The Claude helper's provider error (a `result` the client marks as an error) is a `turn_failed` too:
  the session settles the turn the way Pi does and stays steerable,
  so its lane rows take the same retry instead of the task closing as failed.
  A transport that throws - the client process ending - still closes the task as failed.
  A task whose change has already merged closes as that merge instead,
  merged or landed,
  with the failure on its timeline as a problem (#574):
  a client that cannot launch on the turn that hears the merge never turns delivered work into a failed task (`TaskClosing.closeRecord`),
  and the GM's `task-failed` wake says it closed as merged.
- The GM's lane takes the same retry (W1 S9):
  a seat turn that failed at the provider releases its batch through `releaseAfterProviderFailure` instead of spending an attempt,
  and a clean turn ends the lane's outage.
  A spent allowance's rows are never due before its reset (`notBefore`, the cut-off's `resetsAt`).
  The spent-start and spent-allowance cut-off wakes name known reset times in the person’s local zone; the stored `resetsAt` remains an absolute instant.
  A turn that threw still spends its attempt and is due one grace later.
  A typed cut-off pauses the seat instead of retrying (`docs/architecture.md` §16.8):
  the person's live words are parked on the lane as theirs,
  nothing is attempted while it is paused,
  and the rows are due at once when it serves again or the person chooses "Try again".
  Any other failed seat turn puts the person's live and steered words on the lane through the same backoff,
  so the row is their one copy:
  the failure card's Retry makes the lane due now instead of re-sending them.

## Stuck at its provider

Approved by the person ("Ask the GM, and stop the retry after three identical refusals").
The same provider refusal in a row is no outage that waiting ends: the retry would ask the same refused request every fifteen minutes with no end.

- Each task-lane row counts the provider refusals in a row that met the same words (`refusal`, their hash, and `refusals`, migration `addProviderRefusals`); a failure in other words starts the count again, and a turn that goes through clears it (`endOutage`).
  A refusal is a request the provider refused (`isProviderRefusal`,
  the same reading as the helper's feed line,
  `studioProblem`),
  compared without the provider's per-response request id (`refusalWords`):
  an outage,
  such as an overloaded provider,
  keeps the honest retry however often its words repeat,
  and a sign-in failure,
  a typed cut-off and a full conversation keep their own ways back.
  It is read by its HTTP status where the client reports one, in Pi's words or the Claude client's: a 4xx other than those with a way back of their own (401, 403 and 407 a sign-in, 408 a timeout, 413 the context limit, 429 slow down).
  A client that drops the status, as Pi's Codex client throws only the body's message ("The '<model>' model is not supported when using Codex with a ChatGPT account."), is read by its words that the model is not available to the signed-in account: not supported, not found, does not exist, or no access to it.
  A request too big for the provider's connection ("WebSocket closed 1009 message too big", `isMessageTooBig`) is the whole conversation, so it takes the context limit's path (`contextOverflow` on `turn_failed`), never the outage retry.
  A model's safety filter refusing the conversation is a refusal too, read only from the typed fact the Claude client attaches, the turn's own assistant message stopping with `stop_reason` `refusal` (`ClaudeTurnFailure.refused`, carried on `turn_failed`), and compared by that fact and its category (`modelRefusalWords`), never by its words, which name a fresh message id each time.
  The recorded failure keeps that fact (`TypedFailure.refused`), so its feed line reads the provider refusing the helper's request, as a refused 400's does.
  The same words without that fact, such as a prose backend's, keep the honest retry.
  A custom connection's refused request carries the server's own reason beside its words (`serverReason` on `turn_failed`, [custom connections](custom-api.md), "P1: guarded transport"), which the count and the same-account record compare with the words (`refusalWords`), and which the wakes quote.
  A Claude Code policy under which the client runs a helper in neither permission bypass nor auto mode (`bypassWithheld` on `turn_failed`,
  [the Claude client](claude-client.md),
  "A policy that turns bypass off") is compared as one fixed fact (`turnRefusalWords`) and sticks the lane at its first refusal,
  since no retry can pass it.
- A model its account may not use (`codexRefusedModel`, [quota](quota.md), "A model the plan leaves out") sticks the lane at its first refusal too, since no retry, steer or restart can pass it.
  The notice names that model and the one way on, `unstick move`, which may pick another model of the same account.
  It is told for each task, since each needs its own move.
- At `STUCK_REFUSAL_LIMIT` (three,
  the person's "after the third identical failure") the lane is stuck (`InboxStore.holdStuck`):
  its rows are kept and never attempted (`stuck_at`),
  so there is no fourth try and no still-failing wake.
  Its status reads "Stuck at its provider" (`workPosture.atProvider` `stuck`, the `idle` state), the task record opens with that sentence and what happens next (`recordAttentionOf`), and the outage's feed line says it is stuck.
- The GM is told once (`provider-stuck`), with the provider's words, how many times and since when, and only the ways that can work:
  - a steer, which unsticks the lane so its kept rows go with the new words (`StudioSteer`, `InboxStore.unstick`);
  - `update_task unstick restart`,
    which lets the conversation go and opens a fresh one on the restart path the context limit uses,
    told why (`HelperRestart` `refused`),
    serving its brief and the kept rows (`StudioRenewals.unstick`);
    it also replaces a conversation the context limit filled twice (`changed: "context"`);
  - `update_task unstick move`, named only when the app has another model to move it to, which moves it in place to the app's pick with the refusing provider left out (`TaskMoves.requestMove`, "Moving a started task to another provider" in `docs/task-record.md`).
    While a spent allowance holds the lane too, it carries the task on at its own level instead ("A lane on a withheld account" below).
    A model the GM names itself still takes the person's words, and so does a pick that costs more ("A dearer model asks first" in `docs/task-record.md`).
- An answer keeps the same-words count, so an answer that meets the same refusal again makes the lane stuck at once and tells the GM again.
- While nobody answers, the lane holds nothing deliverable, so the task counts as idle and the idle ladder's reminders and then the stall card follow.
- A task on a computer that runs work moves among that computer's own sign-ins, so its notice names another model only when one of those serves it.

While a lane holds guidance a turn would serve, due or last tried within the last 15 minutes or waiting out its backoff, the idle ladder reads the task as moving (`docs/report-sort.md`, "The idle ladder").
A notice alone, or a row the sweep left past that bound, does not count: it would hide idle work for as long as it stayed.
The inbox sweep keeps an unfinished task's lane when its saved conversation is absent or its recorded activity is not yet resumable; neither fact makes the task gone.
A newly due wake, including an observed prerequisite merge, cannot send that task's older escalated guidance to orphan cleanup.

## The same refusal on one account

The person's pick A on the terms refusal ("one wake per account").
A provider can refuse an account rather than a request, such as new terms only the person can accept, and then every helper on that account meets the same words.
The host does not judge which kind a refusal is: it compares the account that serves the task (`AccountHolds.accountOf`) and the refusal's words (`refusalWords`), both facts it holds (`AccountRefusals`, `src/core/orchestrator/accountRefusals.ts`).

- The first refusal in some words on an account wakes the GM as before (`outage-failed`, or `turn-failed` for a turn with no guidance), with `sameAccount`: the other open tasks on that account.
  Its words say a refusal in these words on this account wakes nobody again, and that an account refusal is the person's to answer once, naming every helper on the account.
- A later refusal in the same words on that account wakes nobody, whichever task meets it, and its failure still lands on that task's timeline.
- A lane that gets stuck in those words (`STUCK_REFUSAL_LIMIT`) is told only when it is the task the GM first heard about; the others stop retrying silently, keeping their guidance until a steer.
- A turn on the account that goes through ends it, so a later refusal there is heard again.
- A model's typed refusal of a conversation (its safety filter, "Stuck at its provider" above) belongs to that conversation, never to the account, so it never counts here: each task that meets one is told as its own.
- The record is in memory: after a restart the next such refusal is told once more.

## A computer that cannot reach the provider

The person's "Start a task now to build it" on the session audit's third finding: one night's lost network sent the GM about 250 wakes, one for each helper's failure, still-down and recovery.
A computer that loses its network fails every helper's turn there the same way,
so the host tells it once per computer (`ComputerOutages`,
`src/core/orchestrator/computerOutages.ts`),
keyed by the computer the task runs on and the failure's class,
both facts it holds.
The class is a failure to reach the provider at all, read from the failure's words (`isConnectionFailure`, the "could not reach the provider" line of `plainProblem`): no name lookup, no connection or a connection dropped, such as the Claude client's "Can't reach the API server" (ENOTFOUND) and Pi's "fetch failed".
A sign-in failure, a cut-off, the context limit and a conversation too long keep their own ways back.

- The first such failure on a computer wakes the GM as before (`outage-failed`), with `sameComputer`: the computer, by its name, and the other open tasks on it.
  Only a lane the honest retry takes joins the outage; a helper's own turn takes it through its carry-on row ("The honest retry" above).
  Its words say a failure to reach the provider there wakes nobody until a turn there goes through, and that the first one that does wakes it once.
- A later such failure there wakes nobody, whichever task meets it, and its failure still lands on that task's timeline; the lanes keep the honest retry.
  Only the lane the first wake named says it is still down (`IdleLadder.checkStillDown`).
- The first turn on the computer that goes through ends the outage and wakes the GM once (`connection-back`),
  naming the other tasks that failed during it,
  whose kept guidance is due at once and goes on (`InboxStore.retryNow`).
  Their own lanes' recoveries that follow wake nobody (`IdleLadder.endOutage`'s `spokenFor`), and each still says on its timeline that it answers again.
- The record is in memory: after a restart the next such failure is told once more, and a recovery the lost record spoke for is told on its own.

## A refusal in a helper's report

The person's pick on the session audit's first finding ("Start a task now to build it").
A provider can refuse an account and say so only in words:
Antigravity's studio turns end normally with the provider's notice as the helper's whole answer,
and no usage,
which healthy Antigravity studio turns also carry.
Its program meets a typed refusal inside (a 403 with `PERMISSION_DENIED` in its own log),
but sends the studio turn only the words and an ordinary end,
so the host holds no typed fact and the lane is never stuck.
Whether such a report is a refusal is the GM's judgment, and the host acts on its reading.

- `update_task unstick move` with `refusal`,
  the provider's words quoted from the report,
  takes any started task,
  stuck or not (`StudioRenewals.moveOffRefused`);
  `refusal` with `restart` is refused,
  since a fresh conversation stays on the refusing account.
- The account the task's turns run on (`AccountHolds.accountOf`) is held as refused where it lives:
  the home's own through `AccountVault.noteCutOff`,
  a computer that runs work's own through the order `gm:sign-ins:hold-refused` (`computer-account-refusal`;
  docs/work-mode.md,
  "Its own sign-ins").
  It is the same `refused` cut-off a typed refusal records (docs/quota.md,
  "The cut-off on the account"),
  so routing starts no new studio work there and work still on it waits on its lane ("A lane on a withheld account" below),
  and the GM hears it once for the account.
- The task then moves to the app's pick off that provider, as a plain `unstick move` does; a hold that could not be recorded, such as on a computer without the change or a task no account can be held for, is said in the answer and the task still moves.
  The call answers as done when the hold took effect, even if the move was refused.
- Once the move answers,
  one card per account quotes the provider's words and says whether the task moved or stayed (`studioRefusedCard`),
  so its words never name a move that did not happen;
  Keep it held is its default,
  and Resume studio work there ends the hold where the account lives (`try-again` with the `studio-refused:` argument,
  `StudioRenewals.resumeRefused`;
  `gm:sign-ins:try-again` on another computer).
  The card comes down once no refused cut-off stands on its account, however the hold ended: the seat's own try-again, a new sign-in, a new client, or the account removed (`IdleLadder.checkCutOffs`).
- The task's record keeps one line saying the GM read its report as a refusal (`taskRecordStudioRefusedNote`).
- The account the GM's own seat runs on is never held this way (`refusals.seat`),
  the person's pick on the review of this change:
  a seat on a truly refused account meets the refusal on its own turn,
  and a wrong reading would otherwise stop the GM and all studio work on a shared account;
  the task still moves and the answer says the account was not held.
- The reading never pauses a sign-in or signs it out: the account's switch stays the person's.
  A wrong reading costs the account's studio work until the person's Resume, which the card offers in one click.

## A steer no turn took in

One rule for every rolling session, on both backends (the session contract's `takeUndeliveredSteers`, `src/core/session/session.ts`): a steer the session accepted but no turn took in - it landed after Pi's run made its last look at its queue, or no turn of the Claude client acknowledged it - comes back at the turn's end instead of being lost.
What comes back is not always the newest: a conversation on another computer refuses a steer that arrives before its turn starts there, and takes the later ones.
A stop that cuts a Pi turn first takes the steers Pi still holds out of its queue (`abort`, `src/core/pi/rollingSession.ts`), as the safe stop does.
Otherwise Pi reads its queue once more after a running tool returns and writes them into the cut turn, where no request carries them (outside issue #1507).

- **The GM's lane.**
  `GmSteers.redeliverUndeliveredSteers` parks the person's words the session gave back on the lane as theirs, and the drain serves them as the next turn.
  It finds each steer given back by the text it was sent as, oldest first, so a refused steer goes back even when a later one was read; text that matches none falls back to the newest steer still unmatched.
  A steer the Claude client still holds is not parked for the drain yet,
  since the client may answer it in a turn it starts by itself (`ModelSession.steersInQuestion`,
  `GmSteers.holdInQuestion`):
  its copy stays on the lane in flight,
  so a quit or crash still delivers it,
  and the lane,
  the seat and the busy signal wait as for a turn.
  Once the GM hears that the client read the steer,
  the copy is acknowledged and the turn that read it holds the message (`GmOwnTurns`,
  `docs/claude-client.md`);
  once that client is gone without reading it,
  or read it only after the conversation was let go,
  the copy is due at once.
  An idle client that has not read it within a tick is stopped, so the copy goes out once no reader is left.
- **A helper's lane.**
  The runtime's `StudioTurn` owns its phase and the inbox batch each turn carries,
  including the rows and words of each live steer,
  and finds each steer the session gave back by its words among the steers its session has not said it read (`StudioTurn.takeUnheard`,
  `StudioTurn.noteHeard`),
  a read counting only for the hand-off it names,
  never a later steer that carries one of its rows again;
  where more unread steers share the words than came back,
  all of them go back,
  so the helper may read one twice but never misses one,
  and words that match none fall back to the newest steers still unmatched.
  Those rows are re-parked, not acked (`InboxStore.reparkUndelivered`): due at once with the attempt given back, so the next turn reads them.
  A task that finishes re-parks them before it lists anything as never delivered.
- **Known tail race.**
  On a helper's lane, a steer pushed after the Claude client said `idle` but before the session read that `idle` can be delivered twice - the inbox's at-least-once, never a silent loss.
  On the GM's,
  a steer is read and then delivered again only when its client's input is ended while it holds the steer,
  as by a sign-in or a model change,
  or its conversation is let go then,
  as at the context limit.
  A purge lets it go too, and then deletes what still waits on the lane.
  A client asked for after the purge began, as that message's drain asks for one, attaches only once the purge is done (`GmSeat.forget`).
  One already being opened as it began stops before it makes its folders,
  or is closed as soon as it has opened,
  and the purge waits for that before it removes a folder.
  A person's message still on its way to a turn then rides no row:
  the purge deletes its record,
  and the hand-off drops it at its next look (`TakeBacks.dropped`).

## A quiet look's row

A waiting Claude helper's quiet look (`docs/report-sort.md`, "The quiet look") rides its lane as the supervisor's steer, once per request it keeps.
Its row is worth sending only inside the cache's hour, so it is never retried: a look its provider failed, or that an update or a stop of its computer cut, acknowledges its row, withdraws the `turn-resumed` row an update's pause left to carry it on, and wakes nobody, and the next timed wake meets any failure that still stands.

## Preparing a helper's first turn

`StudioTurn` carries the first brief's rows while dependencies install, before any model prompt exists.
A steer sent then stays pending on the durable lane, including when the inbox sweep runs, and follows the brief as the next turn.
Stopping preparation puts its brief back on the lane without spending an attempt and leaves the runtime stopped, so a sweep cannot start its prompt anyway.
A new person or GM message, or Start, resumes it with that brief and the pending guidance.
The idle witnesses do not count that deliberately stopped lane as deliverable work.
A cancel instead closes the task and records its unserved brief and guidance as never delivered.
Every turn exit takes its carried batch through the same phase owner before acknowledging or releasing its rows; no runtime field independently holds a second copy.

## A turn a quit or crash cut

A quit or a crash cuts the turn a lane's rows were in and leaves those rows in flight: nothing releases them on the way down.
The boot's `resetInFlight` puts them back on the lane and gives each its attempt back, the way a provider failure does, because a cut is not the helper refusing the message.
The row counts the cut instead (`cuts`, migration 74), so quitting three times inside one long turn never sets its message aside, and its three tries stay for what the ladder was built for.
It stays due one grace after its cut attempt began, so the next launch's sweep delivers it once that grace has passed.

- **The replay says what it is.**
  On a helper's lane,
  each cut row opens the turn that serves it with `RESTART_REPLAY_NOTE` (`laneTurnText`,
  `src/core/orchestrator/wakes.ts`):
  the app closed while the turn on it was running,
  that turn may already have done part of it,
  and the helper checks what took effect before it repeats a step.
  The message follows word for word; a row the turn carries beside it that no quit cut has no note.
  The excerpts that quote a lane's guidance (`laneText`: guidance set aside, guidance never delivered) carry no note.
- **The GM's lane** gets its attempts back the same way; its served turn is unchanged.
  A drain the quit catches before its turn starts stops there, so the rows it read stay on the lane undelivered and the next launch serves them.
- **A lane whose turn runs on a computer that runs work** stays in flight at boot, its attempt spent ("A lane on a withheld account", below).
  A stop or crash of that computer cuts its turn the same way:
  the turn's end says so (`turn_failed` with `cut`),
  and `InboxStore.releaseCut` puts its rows back by the same rule,
  attempt given back and the cut counted,
  so the replay carries the same note (`docs/work-mode.md`,
  "That computer restarts").
- **A turn no row was serving.**
  A quit cuts a Claude client's own continuation with nothing in flight to replay,
  so the quit leaves a `turn-resumed` row on its lane (`disposeAll`),
  and the next launch's sweep carries the helper on with it:
  its last turn stopped part way when the app closed,
  and it checks what took effect before it repeats a step.
  The same row carries on a turn the app paused for an update of the computer it runs on (`docs/devices.md`, "Updating").
  An update of this computer's own copy writes one before it stops the turn, naming no computer, and leaves the turn's input where it was: the words the turn read are in its conversation, and words its model never took go back on the lane (`docs/alpha.md`, "Saving work before an update").
  It is a turn of its own, served after a renewed conversation's reason and before the rest (`laneTurnText`), and never steered into a running turn (`deliverableRows`).
- **The launch names the interrupted studio, without claiming recovery before observing it.**
  Before the boot sweep,
  one feed line names each unfinished task whose lane holds a cut row or a `turn-resumed` row,
  and a turn still running on another computer (`StudioWatch.announceCarryOn`);
  a launch with none says nothing.
  Each task keeps timestamped recovery observations as host notes on its existing timeline, protected from compaction by `journal`.
  The model taking in its input,
  a reply beginning or an observed continuation records that the helper carried on by itself;
  a withheld account,
  an unreachable computer,
  an unavailable conversation or a failed reopen records why it has not.
  While an update holds the lane,
  this computer's own or that of the computer the task runs on,
  the reason is that update in the words its pause recorded,
  so a lane sweep meanwhile names no other (`StudioUpdates.updateWait`).
  Repeated observations of the same state write nothing, while a later automatic continuation records the changed outcome.
  `studio_status.restart` and the GM's next ordinary context read the latest observation and its time without starting or steering either agent.
  Pending recovery is not proof of a running turn, and neither writing nor reading these facts sends a wake.
  So a quit is the pause an update needs: the GM's core says so, stops no task for one and steers none after, and a kept merge approval stands across it (`docs/delivery-rigor.md`, "Ends").
- **What it costs.**
  A cut never spends a try, so a quit can come as often as it likes; the three tries still bound every refusal.
  A turn that itself takes the app down, such as one that runs it out of memory, is replayed once, then held ("A turn the app stops under twice", below).

## A turn the app stops under twice

A helper turn can be what takes the app down, such as one that runs the computer out of memory, and since a cut never spends a try, every launch would run that turn again.

- **Each process notes whether it stopped in order** (`RunNote`, `src/core/runNote.ts`).
  The home's process and a computer's work mode each write `run-note.json` in their own data folder as they start, before anything can deliver, and remove it as a stop in order begins: the home as its core's disposal begins, the work mode as its stop begins, so a stop that the shell's time limit cuts short still reads as a stop.
  A start that finds the note still there knows the last run ended without stopping in order: a crash, a kill or a power loss.
  It is a typed fact about the process, never read from a log or an error's words.
  A quit, an update and a restart the home asked all stop in order.
- **The count is kept on the lane's rows** (`crashes`, `stuck_crashes`, migration `addCrashCounts`).
  The boot's `resetInFlight` is told whether the last run ended unexpectedly.
  After an unexpected end each task lane whose turn it cut counts one more unexpected end on its cut rows, one past the most any row on that lane holds, and a lane with no turn running then keeps its count as it was.
  After a run that stopped in order every lane starts its count again, a lane waiting out its grace included, except a lane already held and a lane the boot keeps in flight for a computer that runs work.
  A turn on a computer that runs work counts the same way when that computer says its last run ended unexpectedly (`turn_ended` with `unexpected`, `turn_failed` with `cut` and `unexpected`; `InboxStore.releaseCut`), and a computer without that change says nothing, so its cut counts as a stop in order.
  Any turn on the lane that ends, however it ends, but for an update's cut, starts the count again (`InboxStore.answered`), so only ends in a row with no turn answering between count.
  The GM's lane and the lanes the boot keeps in flight for a computer that runs work never count at the home's own end.
- **At `CRASH_HOLD_LIMIT` (two) the lane is held** (`InboxStore.holdStuck` with the count): its rows are kept and never attempted, as a lane stuck at its provider is, and `update_task unstick` answers it the same way.
  A row that reaches the held lane afterwards, such as the end of a job the crash cut, a check's result or a timed wait's end, waits with the held rows, never attempted (`InboxStore.pending` and `deliverable`), so no turn runs on the lane until a steer, an unstick or a move answers it.
  Its account serving again (`InboxStore.endOutage`) leaves the hold in place, and so does every account switch (`switchTaskAccount`, `movedProvider` with `keepCrashHold`): the host's own off an account that ran out, the switch card's Move or Make active, a pin, and one handed on to another provider's model (`MoveAsk.keepCrashHold`); a move asked for this task, such as `unstick move`, the sign-in card's Move or a carry-on move, whose account way switches with the ask (`TaskMoves.requestMove`), answers it.
  The account-back wake leaves a held task out, since the crash-held wake speaks for it.
  Start from the backlog takes a held task out of the backlog and holds its left-the-backlog line with the held rows:
  `start_now` answers that the turn stays held until the GM steers it,
  restarts it or moves it,
  and the record's Activity line says the same (`HostOps.startFromBacklog`,
  `leaveBacklog` with `crashHeld`).
  Its status reads "The app stopped unexpectedly twice during its turn" (`workPosture.crashHeld`, the `idle` state, on the phone too), its record opens with the same words and what happens next (`recordAttentionOf`), its bar, the task board's menu and the phone's row menu offer no Continue, since Continue would run the held turn again (`recordBarOf`, `boardMenuOf`), the idle ladder's stall card comes up without its Nudge, and the host refuses a Continue sent another way, such as `task continue` or that card's earlier Nudge (`HostOps.continueStuckTask`), and the boot's carry-on line leaves it out.
  Its timeline says it was held rather than carried on, once per hold, so the record's Now line no longer reads the carry-on of the launch before (`StudioRenewals.tellCrashHeld`).
  Other lanes, including other tasks on the same computer, go on as before.
- **The GM is told once** (`crash-held`,
  once per hold by when it was held),
  naming the computer it ran on when it ran on another,
  with the ways that can work:
  a steer,
  which unsticks the lane so its kept rows go with the new words;
  `update_task unstick restart`,
  which opens a fresh conversation told why (`HelperRestart` `crashed`);
  and `update_task unstick move`,
  named only when the app has another model to move it to;
  while a spent allowance holds the lane too,
  that move carries it on at its own level (`StudioRenewals.unstickMove`),
  and the wake names the model that way picks.
  The boot tells it from the held rows themselves (`StudioRenewals.tellCrashHolds`),
  so a launch that ends before the wake is queued tells it at the next one;
  a hold on a computer that runs work is told as its cut turn ends.
- An answer keeps the count, so an answer whose turn the app stops under again holds the lane at once and tells the GM again.
- A quit, an update, a restart the home asked and a computer going out of reach keep the rules of "A turn a quit or crash cut" above.

## A report a failed turn kept

A helper's report counts as its turn's result only when the turn ends clean,
but the record keeps its words from the moment the report tool is called (`TaskTurns.holdReport`,
a `note` with `data.heldReport` and no feed line).
Both copies, the kept one and the counted one (`TaskTurns.recordReport`), hold the report's text and summary redacted, as a card reply's are; the helper's saved session keeps them as written.
So a turn the provider fails after the call, or a quit or a crash cuts, no longer loses the report.
Nothing routes on the kept copy: it wakes nobody, closes nothing and is not the record's outcome.
`TaskTurns.keptReport` reads it back until a later report counts.

- **The GM hears it.**
  The failed turn's wake (`outage-failed`, or `turn-failed` when no guidance rode the turn) names the report's headline, says it did not count, and says the helper's next turn names it.
- **The helper's next turn names it, once.**
  That turn opens with `keptReportNote` (`src/core/orchestrator/wakes.ts`),
  after a renewed conversation's reason and before the message:
  the report is kept but did not count,
  the helper checks what already took effect before it repeats a step,
  and reports again if the report still stands.
  The honest retry's own message follows word for word.
  A runtime names each kept report once (`keptReportTold`), so a restart names it again.
- **Nothing is replayed for it.**
  The host never treats the kept report as the turn's result and never repeats an effect the failed turn may have had; the helper checks, then reports.
  A task the Claude client's own exit closes as failed keeps the copy on its record and is closed as before.

## A lane of a started task in the backlog

A started task that went back to the backlog (`docs/task-board.md`, "A started task in the backlog") keeps its lane until Start (`StudioFacts.inBacklog`).
The host's own rows - a job's result,
a check's,
a timed wait's end,
a closed dependency,
a cut turn's carry-on - wait there:
a host steer answers `recorded-held`,
the sweep serves the lane only up to what a send let through (`StudioFacts.admit`),
and the reopen does not announce or carry its turn on.
A steer the person or the GM sends still goes out, as a turn that opens with a line that the task waits in the backlog, and carries what waited with it.
Start delivers what waited, with one line that the task left the backlog, in the same conversation, unless its turn is crash-held, when everything stays held ("A turn the app stops under twice").

## A lane of a resting builder

An approved change whose kept approval waits at the task's current version on something that moves without its builder ends the builder's conversation (`docs/report-sort.md`, "The idle ladder"; `docs/forge.md`, "A requested merge").
While no conversation is open,
`StudioFacts.keepRestingQuiet` runs before every read of what the lane delivers (`deliverableRows`),
before a host steer opens the conversation (`StudioSteer.steerInWords`) and before a job's result does (`StudioWatch.deliverJobResult`):
each row still due whose kind asks nothing of a resting builder (`quietWhileResting`,
`src/core/orchestrator/restingBuilder.ts`) gets one timeline line naming what it said and is acknowledged,
never delivered.
A row already in a turn's hands,
words with no kind,
and every other kind stay on the lane and open a conversation:
a host row a fresh repair (one answering the rested conversation's own work,
or a priority notice,
reopens it,
`OWN_WORK_ROWS`;
`docs/forge.md`),
the person's words the builder's own and the GM's the one that worked last (`docs/forge.md`,
"A repair of an approved change");
while a conversation is open,
or once the version moves or the approval ends,
nothing is kept back.
A background job's end is such a row, reopening the conversation the record names: its end can come after the rest, told at the next start after an app quit or crash, or sent by a computer that runs work after it reported the job count at zero.
A kind the list does not name is delivered, so a new wake never stalls an approved change in silence.
A kept row says its news in the catalog's words for its kind, never the wake's own text, which is written for the model (`restingNotedLine`).
Checks still running when the check watch stops at its bound are kept too, and wake the GM once for that version (`longChecksWake`); the kept merge reads those checks again on its own timer.

## A lane behind a hand-over of files

A GM `steer_helper` with `files_from` records its message on the task's lane when it is sent,
after a line about the files,
and holds the lane while the files cross (`StudioSteer.handingOver`,
read by `StudioFacts.laneHeld`).
Until the files arrive, that line says they did not, so a quit or a failed hand-over leaves a message that says so rather than none.
A task that has not started takes the files once it has, and one whose start failed waits open for its retry, so the files wait for that start too (`StartsBehind.nextStart`).
A task whose start has claimed it, its helper's conversation still opening, takes them in its folder at once, as a started task does.
Once they arrive,
the line is revised to say where they are (`InboxStore.revise`),
and the lane goes on:
the helper reads the line,
the message and every message recorded behind it,
the person's too (`after-files`),
together,
in the order sent.
A failed hand-over leaves the line as it is and wakes the GM once (`handover-failed`).

A steer whose message carried more pictures than ride with it crosses the same way (`StudioSteer.steerInternal`):
it is recorded when it is accepted,
with its place on the lane and any mark that holds the person's kept merge,
saying its other pictures did not reach the hand-over folder,
and it holds the lane while their copies cross.
Once they cross, its row is revised to name each copy that arrived by its path and to count those that did not (`withHandedNamed`); the send stays accepted, and the feed says once that the message is kept and how many did not arrive.
Until then its row also keeps what is still to cross,
its pictures and attached files (`crossing`),
so a quit or crash cannot leave the helper reading that they did not arrive:
the next launch's recovery holds each such lane first,
before job ends and the sweeps (`StudioSteer.resumeCrossing`,
`recoverAtBoot`),
and copies them again once the task's computer is in reach;
a lane whose computer is away stays held,
and the first sweep of it once the computer is back copies them before anything on it is read (`StudioSteer.resumeOwed`).
A person's reply under a card whose files cross (`StudioSteer.steerReplyWithFiles`,
`docs/task-card-tabs.md`,
"Typing") keeps them on its row the same way until its `files` fact names them (`filesCrossing`,
beneath any wrapper),
and the same recovery copies them again;
on a row that also has pictures crossing,
its files cross after them,
as its first send copied them.
A copy that fails leaves the row saying the files did not arrive and the feed saying why the reply could not be delivered (`CardActions.replyNotDelivered`); the lane goes on, and while the row is unread a later launch tries the copy again.
A GM steer naming the person's messages to a task not yet placed for its start crosses nothing and holds nothing:
its row counts the pictures past those that ride as the brief's,
which delivers them on the computer the task starts on (`docs/task-capture.md`,
"Pictures stay with the task").
While any hand-over holds the lane, every steer to the task is recorded behind it and read after it, whoever sent it.

## A lane on a withheld account

The cut-off contract on studio lanes (W1 S8;
`docs/quota.md`,
"Typed cut-offs"):
a typed cut-off is a fact on the account,
and a helper on a cut-off login waits without spending model turns until a fact changes.

- **Held before delivery, on one predicate.**
  A task lane is held while a typed cut-off stands on its account (`AccountHolds.cutOffHolds` in `src/core/orchestrator/idleAccountHolds.ts`, over `AccountVault.cutOff`): a refusal, a lost sign-in, or a spent allowance until the vault clears it at its reset.
  The wakes below read the same predicate, so a lane is held exactly when the GM has been told.
  A held lane is not attempted at all - no attempt spent, no backoff advanced, no session resumed.
  Every path that delivers a lane checks it:
  the idle boundary,
  the tick's sweep,
  a steer (which answers `recorded-held`:
  kept,
  goes out when the account answers again,
  and the GM will hear it;
  a person reply's card thread says so in its waiting line,
  `docs/card-threads.md`),
  a job's result,
  and a resume.
  A resumed task keeps its account even when it is withheld (`AccountSelector.reselectForResume` reads only `connectedSync`), so the record's account is read too, and the durable fact holds from the first read after a restart.
  The hold is a witness (`accountHeld`) of the helper's own turn only:
  the idle ladder neither nudges it nor wakes about it,
  but a card the GM owes (a person gate with no card up) is still owed,
  and its reminders still come.
  No new gate kind: the `quota-reset` gate clears only queued rows, and the lane predicate needs no sweep branch.
- **A model held for usage credits holds the lanes on that model.**
  While a hold on one model stands on the account (`docs/quota.md`,
  "A hold on one model"),
  the same predicate holds each task lane whose routed model is that one (`AccountServeability.modelHeld`,
  over `AccountVault.modelHolds`,
  or the row a computer that runs work said of its own account,
  `docs/work-mode.md` "Its own sign-ins"),
  as a spent allowance until its reset,
  on every path above;
  lanes on the account's other models go on.
- **A computer out of reach holds its lanes the same way.**
  A task whose helper runs on a computer that runs work is held while that computer is out of reach or back and not yet caught up (`StudioFacts.outOfReach`,
  read inside the same `laneHeld`),
  on every path above;
  a steer to its running turn answers `recorded-held` too,
  and goes into that turn once it is back (`docs/work-mode.md`,
  "The home's side").
  The boot's `resetInFlight` leaves such a task's in-flight rows in flight, because its turn went on there; once that computer is back and caught up, a row no turn there took goes back on the lane.
- **A kept steer names its hold.**
  A lane is held for one of several reasons: a cut-off on its account, its computer out of reach, an update, a move to another computer, a hand-over of files still crossing, or a cost limit on it or a task above it (`docs/usage.md`, "The cost limit").
  `StudioFacts.laneHold` names which one, and `laneHeld` is only whether it names any.
  A GM steer that answers `recorded-held` says that hold (`heldSteerText`),
  and for a cost limit the task it stands on and the card whose answer releases it,
  so a spending limit is never reported as an account that is not answering.
- **A task on another computer is held by that computer's own account.**
  Its helper runs on that computer's own sign-in (`docs/work-mode.md`, "Its own sign-ins"), so no cut-off on this Mac's accounts holds it.
  A cut-off its turn meets there is recorded on that computer's own account, and that computer tells this Mac with its sign-ins, whose rows carry it (`AccountView.cutOff`).
  The one predicate reads the account the task's conversation there is bound to (`StudioMachines.accountOf`,
  keyed `<account>@<computer>` so it never meets one of this Mac's ids) and the cut-off that computer last said stands on it (`cutOffOf`),
  so its lane is held on every path above,
  the same way.
  Before such a turn ends here, this Mac asks that computer its sign-ins again (`DeviceSignIns.refresh`), so the turn ends held even when the word that computer sends unasked comes late.
  The wakes below name it with where it is, "Claude on Mac mini", and a cut-off that computer has said nothing of since this Mac started is neither held nor called over (`known`).
- **Every other reason an account serves nothing holds nothing.**
  No client, an outdated one, or a read that says not connected (Pi or Claude) records no typed cut-off, so the turn is attempted and fails the way it always has: the sign-in card and the failed-turn wake follow.
- **A spent allowance waits for its reset, unless the task moves.**
  The turn that meets it also releases its rows with `releaseAfterProviderFailure(ids, {notBefore: resetsAt})`, so even without the hold the next attempt is the later of the backoff and the reset.
  A task on a spent Claude account with another account to go to, one whose Use on allows its project (`docs/subscriptions-tab.md`, "Use on"), moves there by itself when its turn ends, and its lane goes on there: a task of this Mac's among this Mac's accounts, and a task on a computer that runs work among that computer's own, by the one rule (`claudeRunOutTarget`; `docs/claude-client.md`, "Moving work between Claude accounts" and "On a computer that runs work").
- **What the hold cannot stop.**
  A Claude client may start a turn of its own when background work it runs finishes (`startAutonomousTurn`); the host observes it rather than delivering it, so one refused request can still go out.
  It spends no inbox attempt and folds into the standing fact.
- **One wake when it starts, one when it ends** (`AccountHolds.checkCutOffs`).
  `provider-cut-off {provider, class, since, resetsAt?, waitMs?, tasks, moving?}` goes out once per cut-off (`once: cut-off:<account>:<since>`) while a cut-off stands on an account with open tasks,
  naming every one:
  `tasks` wait,
  and `moving` move by themselves to another account (`AccountServeability.movesByItself`),
  so the GM is told to spawn no follow-up for them;
  it replaces the failed turn's own wake (the sign-in card still goes up for a lost sign-in),
  and the lane's still-down wake does not fire while it stands.
  `provider-back {provider, since, tasks}` goes out once when that cut-off is gone - the same one predicate;
  a failure after it speaks for itself (`once: provider-back:<account>:<since>`):
  the lanes' kept rows are due at once (`endOutage`) and delivered,
  and the sign-in card a held task's turn raised comes down,
  since nothing is left to sign in to (`studioSignInCardId`).
  The cut-offs already told are read back from their once-names (`InboxStore.wokenNames`), so a restart neither repeats the first nor loses the second.
  Both go out under no task ref, so a task closing never purges them.
  Each writes one `sort` row per task it names, with its facts (`rule:provider-cut-off`, `rule:provider-back`).
  A hold on one model goes out the same way, once per held model, with `model` in both wakes' facts and the model beside the account in their once-names (`<account>#<model>`), naming only the tasks on that model; its end - at its reset, or when a reading shows usage credits again - makes those lanes' kept rows due and delivers them.
- **When it runs.**
  On every tick, when a turn records a cut-off, when the vault records or clears one (`AccountVault.onCutOffChange`), and when a computer that runs work says anything new of its sign-ins (`DeviceSignIns`), so a held lane goes on the moment a fact changes rather than at the next tick.
- **Nothing moves a helper to another model on its own.**
  The GM decides any re-routing with its own tools:
  a follow-up on another model for a refused or lost sign-in,
  and for a spent allowance `update_task unstick move`,
  which carries the started task on in place at its own level (`docs/task-record.md`,
  "Carrying on at the same level").
- **A spent allowance's wake names each task's move.**
  Before it goes out,
  `AccountHolds.movesRead` asks the move itself what it would do with each waiting task now (`StudioRenewals.spentMove` over `TaskMoves.planCarryOn`),
  so the model a wake names is the one the move then picks while nothing changes in between.
  Each task in the wake's facts carries its `key`,
  its `level`,
  `moveTo` (the model,
  "on another account" when it keeps its own;
  absent when no model at its level can take it),
  `personWaits` (the person chose Wait on the card a spent allowance raised for that level,
  `SpentStarts.waitChosen`,
  kept until the reset or a restart of the app) and `personModel` (the model the person named for the task),
  and `waitMs` is how long the reset was away when the wake went out.
  Its words give the goal, that the work goes on, and what weighs on it: a long wait against a short one, and the person's own choices first.
  A standing direction to wait,
  or Wait on this allowance's card,
  is already the person's answer,
  so the task waits and no card asks it again;
  the GM asks when a direction says to ask,
  or when the wait is long and the person named the task's model.
  No length of wait is written in code: how long is too long depends on the work, so it is the GM's judgment (`docs/principles.md`, "Build the agent's reach, never its verdicts").
- **`unstick move` takes a lane a spent allowance holds**,
  on its whole account or on its one model there,
  held after a crash or by its provider's refusals too or not (`StudioRenewals.unstickMove`,
  the one rule the answer and every wake read).
  The spent allowance is read first, since a move off the provider keeps no level; a lane its provider kept refusing, or a crash holds, with no spent allowance on it moves off that provider.
  A started task nothing holds is refused in words that name what passes, and `unstick restart` on a spent allowance is refused naming the move, since a new conversation would meet the same allowance.
  The one move the host makes by itself keeps the model: a task on a spent Claude account moves to another Claude account whose Use on allows its project (`ClaudeRunoutMoves`).

## Requested helper responses

A GM message sent through `steer_helper` expects a response by default (`response_mode: expected`); `guidance-only` explicitly opts out.
Dispatch briefs, person messages and host operational wakes retain their existing semantics.
`InboxStore.requestResponse` commits the original message and its expectation together, before dispatch, retaining request identity, source message and session, target task and session, and original words.
A delivery failure retains that same inbox row and request identity; it never claims the helper read the request.
An optional `response_context` names a card and a person message on it;
the host records it in the card's current lifecycle,
which the GM is never shown,
and validates that reference on request and answer.
Pending expectations survive task closure, restart and compaction and remain readable in a by-key `tasks` read as `response_requests`.
The next host-started turn serves each current request in its guidance once and carries other pending requests in a recovery-context snapshot, selected by inbox identity rather than words.
That snapshot lists only requests whose rows the helper was handed:
a request whose row waits unread,
on the lane or set aside,
rides only with that row,
so its words never reach the helper before the row does.
The snapshot has an explicit end marker before any refreshed review assignment: earlier requests are context, not another current command, and the complete provider input remains intact.
The GM may explicitly cancel named pending requests for that task with `cancel_response_requests`; neither a report nor closing a task silently cancels one.
The cancellation rides its durable guidance as a typed fact, so the helper knows which expectations ended.

`report.responses` explicitly names every request answered, a stable response identity and `answered` or `not-yet-answered` status.
No ordinary report, next-report ordering, id mentioned in prose, or punctuation implies an answer.
`InboxStore.submitResponse` is the answer writer: it commits the exact text, authenticated contributor and one typed GM inbox row together, at the tool call, not the turn's end.
Multiple references in one report commit together or not at all.
`not-yet-answered` notifies the GM and leaves the request pending; a final answer clears only its explicitly named request.
Retries reuse the response identity and return its saved record; a correction uses a new identity and appends rather than replacing the earlier answer.
A helper's `reply` may carry the same correlated response:
the card line is then its exact answer,
saved with the line's message id (`studio_responses.card_message_id`),
so a report naming that response identity afterwards is the same response,
kept once with one notification (`docs/card-threads.md`,
"Shared cards").
When the line is on an open card,
that notification names the line,
which is the person's answer to the message the request was asked for,
so the GM does not write it again and the message ends on that card (`docs/task-capture.md`,
"Waiting for an answer").
An authenticated contributor may answer a named request for another task; that alone executes no effect, and its words on the card follow the shared-card rules (`docs/card-threads.md`, "Shared cards").
Long answers stay exact in the database and use the existing overflow owner in served wakes.
The wake has no task ref, so the originating worker's close cannot purge it.
Later ordinary reports, still-running jobs and report sorting cannot replace or suppress this row.

Saved, queued, delivered to a session and handled are separate facts.
A successful submission reports saved and queued, never read or handled.
`responsesDelivered` records the backend's witness that it read the exact served GM input; an attempted prompt alone records none.
The inbox's clean acknowledgement records handling, not correctness or understanding.
The existing GM drain, account holds, provider-failure retry and boot recovery deliver these rows at least once; stable response identity prevents duplicate saved answers.

After a successful turn, the supervisor subtracts the session's unread steer suffix before checking consumed response requests.
A consumed request with no matching response from that turn queues `response-missing` once for that request and turn, retaining the pending expectation and the turn's report as context, not as an inferred answer.
Its references name the consumed inbox row, report event and session's recorded report/reply calls; queuing that obligation and acknowledging consumed guidance commit together.
Unconsumed steers, provider failures and interrupted or update-paused turns are not missing-response evidence.
The remote session's ordered event lane supplies the same completed-turn boundary; an incomplete stream supplies none.
Adoption and event replay await asynchronous report callbacks before consuming later events, so recovery cannot declare an answer missing while its saved callback is still restoring it.
The GM decides whether to wait, request a repost or reassign, without a second queue, grace timer or recovery-count rule.
Correlated responses ride the work contract's current major: a computer takes work only on its home's major (`takesWork`), so the home and every computer that runs work keep their references.
Both model backends use the same tool schema and writer.
Shared card answers will use this same writer when card collaboration is implemented; existing card ownership and consent remain unchanged here.

## Taking back a message

A sender may take back or rewrite a message no turn was handed yet, and never one a turn holds.

- `InboxStore.withdraw(ids)` deletes the rows that are not in flight and answers their ids; a row in flight stays, to be acknowledged or released as usual.
- `InboxStore.revise(id, body)` gives a row that is not in flight a new body, with its id, place, attempts and backoff kept, and answers false for a row in flight or gone.
- `InboxStore.get(id)` reads one row, in flight or not, so its sender can tell where it stands.

Automation uses them (`docs/automation.md`, "Deliveries"): a pause, an edit or a delete takes back a scheduled prompt the GM has not read, and a later occurrence folds into the one still waiting.
The GM's close as done is another (`docs/task-record.md`,
"One close as done"):
its `drop_waiting` takes back guidance an idle helper no longer needs,
first letting go a row a turn was handed and never finished with,
since no turn runs to acknowledge it.
The person's own take back of their newest message is a third (`docs/task-capture.md`,
"Taking back a message"):
its words leave the GM's lane while no turn was handed them,
and its undo wake rides `InboxStore.enqueuePersonOnce`,
with the person's origin and a once-name.
A helper's priority notice is a fourth (`docs/report-sort.md`, "The priority notice"): a later change of its task's priority rewrites the unread notice, and a change back takes it off the lane.
A review's findings verdict is a fifth (`docs/delivery-rigor.md`): it takes back the handoff of the very version it read, still waiting for the reviewer's turn to end (`Reviews.takeBackRead`).

## The wake envelope

The primitives review's P3 (person-approved 2026-09-26): a wake carries typed facts and the ways out, and is rendered to prose once, where it is served.
The inbox row is the envelope `{v, origin, ref, facts, ways?, text?}`: `origin` and `ref` are the existing columns (the origin is the wake's kind for the reader), and the `payload` column holds `{v, facts, ways}` for a wake whose family has moved onto typed facts, or `{v, text}` for prose (`src/core/orchestrator/wakes.ts`, whose `WAKE_WORDS` gathers each family file's words, such as `idleWakes.ts`; the store's side is `InboxStore`).

- **One renderer.**
  `renderWake` turns an envelope into its prose,
  and nothing else composes a wake's sentence:
  the one drain (`drainWakes`,
  which the GM's `servedTurn` frames row by row and a helper's lane joins with `laneText`),
  the steer path's live steer,
  and the whose-turn ledger row,
  whose text the replay scorer matches against the served turn.
  It is pure, so every copy is the same bytes.
  `facts.kind` names the template; a fact the host computed with a side effect (an excerpt that spills to an overflow file) is computed once, by the emitter, and carried as the fact.
- **Byte-identical.**
  Moving a family changes no served text: its tests pin every variant's served text to what the prose template produced,

- **Dedupe by what a wake says.**
  A typed wake's identity is `{origin, ref, facts}` - the ref by the lane query, origin and facts as a hash of their key-sorted JSON - so a rebuilt wake with the same facts is not new information whatever its wording.
  Prose keeps the hash of its text, so a row queued or acked before the envelope still dedupes the same prose after it.
- **A failed start names its attempt.**
  A `queued-start-failed` wake carries `attempt` (`StartSettle.failedWake`), so a retry that fails as the last start did is new information and reaches the GM.
  Its `again` says the start before it failed for the same reason, and the words then say to change what stopped it before another try.
  The tries the app makes by itself while a failed start leaves the task in line, on every sweep or when its computer's sign-ins change, are one attempt, so the dedupe keeps them to one wake.
  A start someone asks for, a failure that takes the task out of line, or an app restart begins a new one.
- **An asked start's wait names its start.**
  An `asked-start-waits` wake carries `attempt`,
  a new one for each start the GM asks for (`StartsBehind.startBehind`),
  so a `start_now` that ends in the same wait as the start before it still reaches the GM,
  as its answer said it would.
- **Migration 48** wrapped every queued row as `{v: 1, text}`; no hash changed and no published view reads the inbox.
  A payload that is not an envelope reads as the prose it is.
  Reversible: each payload back to its rendered prose, with the text's hash.
- **Once per fact.**
  A wake that goes out once per fact names it: `once` on the typed wake (the still-down wake's is its outage, by when it began; the job bound's is its job, by id and start).
  `enqueueWake` records the name for the wake's task in `inbox_once` (migration 49), in the transaction that queues the row, and never queues a wake with that name about that task again; the emitter reads `InboxStore.woken` first, so a repeat spends no ledger row and spills no overflow file.
  The content dedupe above cannot carry this: it sees only a lane's newest row and one ack for five minutes, and these wakes carry per-emission measurements.
  No record that already existed could either - the task timeline is the person's history, and the whose-turn ledger names no fact and records no outage wake.
  A task's close purges its names with its rows.
  Heartbeat updates one `heartbeat-inspection` timestamp per cause in the same table.
  An `ask:` or `start-after:` cause is not a task ID, so a task closing does not purge that stamp.
  It records inspection, not resolution.
  Reversible: dropping the table undoes migration 49.
  A host steer on a task lane can name one too (the check watch's, and a browser return's, by its run, browser and count of returns): `enqueueSteerOnce` records it with the row, about the task, and the emitter reads `woken` before it steers.
- **A person's Start is a wake (`person-start`).**
  Start,
  a drag to Working,
  Start again and a host card's start-task press hold the task as Starting (`HostOps.askGmFirst`) and queue `person-start {move: "start"}` on the GM's lane with the press's `via` and `panel`.
  A held Start bypasses the operational wake-coalescing window, so an idle GM reads it without the three-second batching delay.
  A Start on a task assigned to the GM is held by no one and queues no `person-start`:
  it hands the task to the GM at once and queues `gm-task-handed` (`docs/task-graph.md`,
  "A task assigned to the GM"),
  which bypasses the window the same way.
  With the merge decision use on,
  Start leaves standing merge directions for the merge offer,
  except one heard from the person whose item names this task's kind,
  which the GM cites with `direction` and `direction_item` to set merging before the task starts (`docs/delivery-rigor.md`,
  "Merging set at start from a direction");
  otherwise only the person’s explicit words set merging for this task.
  The GM applies the other standing directions that bear on the task with `update_task` (`direction` names each one on the history line),
  then `start_now`,
  which finishes the held Start as the person's own.
  The inbox row is the saved copy: after a quit the next shared tick (`resumePendingStarts`) shows the task Starting again, and the row is redelivered as every in-flight row is.
  Once `start_now` has finished it,
  the start runs behind the GM's answer with the task queued (`docs/task-board.md`),
  so a quit before the helper begins leaves it for the next launch's ready sweep after its row is spent.
  The app starts the task as it is,
  and the record's Activity says why,
  in each case where the GM cannot answer:
  its seat is paused or its lane waits out a provider outage when the press happens (typed facts,
  `GmAgent.cannotAnswerNow`);
  the turn that read the wake failed or broke;
  that turn ended clean without starting the task;
  or the row is gone.
  A busy GM is none of these: the Start waits for its turn, no timer decides, and unreadable directions hold it as they hold all new work (`docs/knowledge.md`).
  A task that closes while its Start waits,
  such as one dropped from a terminal's `task stop` before the GM reads the wake,
  ends its Starting with the close and is never started as it is (`RecordCloses.close`,
  `HostOps.startPendingAsIs`).
  The ready sweep skips a held Start.
  A drag to Queued that waits sends the same wake with `move: "queue"`: directions apply to the record, nothing is held, and the sweep starts the task later.
  That notification still shares the operational batching window.
- **A queued task's first start is a wake (`ready-start`).**
  The ready sweep's first start of a task nobody asked to start shows it Starting and queues `ready-start` on the GM's lane (`docs/task-graph.md`, "A queued task's go").
  It shares the batching window, so one sweep's starts reach the GM as one turn.
  The GM applies the bearing directions,
  then `start_now`,
  or holds the task on a direction that says when such work starts;
  the cases where it cannot answer start the task as it is,
  as for a person's Start,
  and a turn that held it starts nothing.
  The inbox row is the saved copy: after a quit the launch's first start or shared tick shows the task Starting again from the row, which is redelivered (`HostOps.restoreSavedStarts`).
- **Every wake the host composes is typed.**
  The idle ladder - the nudge (`idle-nudge`,
  which also rides the stall card's Nudge),
  the stall wake (`idle-stall`),
  the wake a person gate owes (`idle-owed`),
  and their repeats,
  and the two reminders of a helper's request the GM left unanswered (`idle-asked`,
  `docs/report-sort.md`);
  the one wake per stay when the app's news reaches a started task in the backlog (`backlog-news`,
  `docs/task-board.md` "A started task in the backlog");
  the one wake per stay for a part of begun work with no next move,
  or for a helper's filing nobody judged (`next-move`,
  `docs/report-sort.md` "The next-move check");
  the honest retry's outage wakes (`outage-failed`,
  `outage-still-down`,
  `outage-recovered`) and the one wake when a lane is stuck at its provider (`provider-stuck`,
  "Stuck at its provider" above),
  the one wake when a lane is held after the app stopped under its turn twice (`crash-held`,
  "A turn the app stops under twice" above),
  the cut-off wakes (`provider-cut-off`,
  `provider-back`) and the job bound (`job-bound`,
  and `check-back-bound` for a check-back with nothing running);
  a helper's report (`report`,
  naming its open review when that review's last verdict was findings or blocked),
  a reviewer's (`review-verdict`,
  `review-unstated`,
  `review-orphan`),
  a failed turn with no guidance to retry (`turn-failed`),
  a personal workspace commit that failed at a turn's end (`commit-failed`,
  `docs/personal-panels.md`) and a failed task (`task-failed`);
  a settle the person chose (`settled`:
  refusals,
  failures and discards,
  except a healthy held queue wait,
  while a merge or land that went through wakes only when it frees open work that only a start begins or filed its story's after-merge steps or raised required actions,
  which it names,
  and is otherwise its feed line alone) and an answer's close (`answer-closed`);
  guidance set aside (`guidance-set-aside`);
  the quiet watchdog (`quiet`,
  `long-turn`,
  `steer-unread` for a steer two passes found unread,
  and `steer-queued` for guidance kept for a quiet turn's next one,
  `docs/work-mode.md` "What a quiet turn waits on");
  the home's limit on a helper request reached twice in a row by one tool (`request-limit`,
  `docs/work-mode.md` "The home's limit on a request");
  a queued start (`queued-started`,
  only for work the person named a model for that started on another model or with none recorded,
  naming the model that took it,
  whether its wait ended or,
  with `asked`,
  the GM's tool started it behind its answer - never one the person pressed Start on;
  any other start is told by the next context block's studio rows,
  and `queued-start-failed`,
  which says when the person pressed Start and with `asked` when the GM started it,
  saying with `open` that the task is still open for `update_task start_now` or a drop,
  and `asked-start-waits`,
  for a start the GM asked for that ended in a wait its tile does not name,
  such as for a computer out of reach or a sign-in there),
  starts a spent allowance stopped (`spent-start`,
  once per computer and level,
  listing the stopped tasks,
  in place of each one's `queued-start-failed`,
  once more with `reset` when the allowance reset,
  or with `back` when a reading showed it back first,
  while stopped tasks still wait,
  saying with `waited` that the person chose Wait so the GM starts them,
  and once per later start with `left` after the person chose Wait,
  once with `notOn` for the listed tasks the person's Run on model did not fit,
  `docs/routing.md` "A start a spent allowance stops"),
  a GM steer whose files were not handed over (`handover-failed`,
  saying how many of the files reached the task and that the message is kept),
  a wait that can never end (`dead-gate`),
  the person's hold behind other work ending when that work closed (`person-hold-ended`,
  once per stop,
  `docs/task-graph.md` "A hold behind another task"),
  queued side-effect work whose every wait closed with nothing merged (`nothing-merged`,
  once per set of waits,
  `docs/task-graph.md` "A side-effect task"),
  queued tag-moment side-effect work whose waits merged in more than one project (`tag-projects`,
  once per set of merges,
  the same section),
  a merge card from a computer running an older HeyGM whose steps name no moment (`steps-moment-unsaid`,
  once per card and steps),
  the open steps,
  side-effect tasks and kept steps filed before the update that asks for moments and still waiting on a merge with none (`moments-unsaid`,
  once,
  `docs/required-actions.md` "A step's moment"),
  queued work waiting on an answered plan whose wait no filed part carries (`plan-parts-wait`,
  once per plan and whether its chain was filed,
  `docs/task-graph.md` "A wait on a later plan"),
  a reader's offer row the person's pick filed (`build-row-filed`,
  naming the filed task,
  the offer and choice,
  and the issue's address the host read open,
  `docs/agents-reach.md` "A reader's offer rows"),
  a task answering on a model its routing did not choose (`model-unasked`,
  once per pair of models,
  `docs/claude-client.md`),
  the ask-first wait (`reasoning-wait`),
  a wait for a system no computer runs (`system-wait`,
  once per task and required system,
  `docs/work-mode.md` "Automatic starts"),
  a wait for the model the person named that no computer serves (`named-model-wait`,
  once per task and model,
  the same section) and an added computer Automatic leaves out of a project (`computer-left-out`,
  once per project,
  computer and reasons,
  with no task);
  a main thread freeze the freeze recorder saw while the person's projects hold HeyGM's own source (`freeze-recorded`,
  once per installed version,
  sent when the app first starts on the next one,
  `docs/freeze-recorder.md`);
  a card choice (`card-choice`,
  worded for the GM or the helper by `to`,
  a helper's with `browserGone` when its request card's browser was gone,
  `docs/task-browser.md`;
  an effect-free closing choice on a GM card is person-origin `[user]` speech,
  not an operational wake),
  the person's answer on a setup card (`project-setup`,
  plus a follow-up wake if a not-signed-in clone resumes once that host signs in,
  `docs/fleet.md`),
  a forge sign-in started from a gm card's `open` effect reaching `ok` with no resumed setup (`forge-sign-in`,
  told once,
  `docs/forge.md`);
  a job's exit (`job-exit`,
  `[gm-op]` or `[job]`),
  a schedule (`scheduled`) and the welcome (`welcome`);
  and the host's steers on a helper's lane - direct review findings,
  proof,
  publishing and re-read handoffs (`review-handoff`,
  `docs/delivery-rigor.md`),
  a renewed conversation's reason (`conversation-restart`,
  once per renewal,
  served first by `laneTurnText` so it rides the message that brought the helper back,
  `docs/claude-client.md`),
  a person's thread reply (`thread-reply`),
  a timed wait's end,
  a helper's check-back or the GM's hold (`timed-wait-over`,
  naming what it waited for,
  the job still running only when one runs,
  and,
  for a check-back whose time comes under a person gate,
  the card that still waits on the person;
  a check-back's goes once per check-back),
  the one ask for a check-back while a job runs (`check-back-ask`,
  once per job),
  a turn the app stopped part way that no other row carries on (`turn-resumed`,
  after a quit or for an update of its computer,
  "A turn a quit or crash cut" above),
  the check watch's wakes (`checks-settled`,
  the first failed check and the end,
  `docs/forge.md`),
  the person's return of a task's browser,
  or the person's grant of a saved sign-in to it (`browser-returned`,
  with `saved` for the grant;
  `docs/task-browser.md`),
  a page nothing answers at that the person opened in a task's browser (`page-unanswered`,
  once per outage,
  `docs/task-browser.md` "When nothing answers"),
  room coming free,
  from a browser's stop or a failed start,
  for a task whose helper's open the computer's browser limit refused (`browser-slot-free`,
  once per stop or failed start,
  `docs/task-browser.md` "What a helper has"),
  any guidance whose pictures the message keeps copies of (`attachments-kept`,
  which wraps it and names the copies),
  and the person's guidance while the person's kept merge approval stands (`kept-merge-guidance`,
  which wraps it inside any pictures and names the mark that holds the merge,
  `docs/delivery-rigor.md`).
  A computer's heavy-run line with a new choice queues `line-wait`, at most once per line in 30 minutes, including across restarts (`docs/heavy-runs.md`, "Capacity and pressure").
  A row from an older build that could not keep them is `attachments-dropped` and still says so.
  The person's own turn,
  live or parked on the GM's lane,
  is framed the same way (`person-turn`:
  the person's words under `[user]`,
  and the pictures' copies it names in `attachments`;
  a parked copy carries its message's id,
  `askId`,
  so the turn that serves it judges that message).
  The answer-delivery retry (`answer-missing`, `docs/task-capture.md` "Answer delivery") quotes the person's words once for the message nothing took effect after.
  It goes out once per message (once-name `answer-repair:<askId>`), skips the coalescing window, and is served alone: never batched with another row and never carried on a person's turn.
  A message the person took back (`taken-back`,
  `docs/task-capture.md` "Taking back a message") is told at stage `held` as a steer into the turn that holds it,
  and at stage `ended` as one row of the person's origin per message (once-name `taken-back:<askId>`) listing what to undo.
  A helper's answer to a request the GM asked for a person's message that still waits on it (`requested-response`,
  `AnswerDeliveryCheck.waitingOn`) is served alone the same way,
  so the turn that reads it reads only that message,
  or every message one steer's request was asked for when the steer named several (`docs/task-capture.md` "Waiting for an answer").
  The answer of a command that outlived its turn (`command-answered`,
  `docs/gm-runaway-hardening.md`,
  "A command that does not answer") is served alone the same way while a person's message still waits on it.
  A person's message sent while such a turn runs is parked for a turn of its own,
  as during the retry,
  and parked person words are served ahead of such an answer,
  with the answers left out of their batch.
  The seams a wake reaches the GM's lane by (`GmAgent.notifyOp`, `GmHooks.notifyOp`, the ladder's `notifyOp` and `steer`) take only a typed wake.
- **What stays prose** is what an agent wrote,
  never a sentence the host composed:
  the GM's steer and a dispatch brief - and the recorded job result the replay hands `deliverJobResult`,
  the one seam left wide for it.
- **A row an older build queued** is served as it was: prose as itself, and a `review-cap` from before its findings were typed by its `report` prose.
  The retired round caps' rows - the CI cap's `ci-cap`, the review cap's `review-cap` with the `review-verdict` facts it rode as `findings`, and an `idle-owed` held on either - still read, as an earlier count hold that places no hold, followed by the findings a review cap rode; no build since queues them.
  A known kind whose facts this build cannot word is served as data, never thrown, so one row cannot wedge its lane's drain.
- **The replay scorer and the miss deriver read a typed wake by its facts** (phase 6 of the primitives plan, with the one decision ledger; the person's call of 2026-09-26 carried it there).
  A whose-turn ledger row carries the facts of the wake it recorded, and the miss deriver reads a failed turn or task by them.
  The replay engine classifies each LIVE wake by the facts of the row it was served from, in the recorded half's vocabulary; the recordings are text and stay text.
  A prose row, and every row written before the ledger, is still read by its words.

## Notes

Moved verbatim from `AGENTS.md` on 2026-09-24; `docs/README.md` lists this page.

- The durable inbox (person-approved design `gm/data/inbox-supervision-port-s1/report.md`; a port of gm's inbox-doorbell steering, adapted - NOT copied - to the in-process transport).
  The `inbox` table (`src/core/storage/inboxStore.ts`) is gm_inbox generalized to a lane per recipient (gm | task id;
  the `supervision` lane retired with its reader,
  and rows a previous version parked there are reassigned to the GM's lane at boot) with ack-AFTER-handling:
  rows delete only when the consuming turn ends clean,
  failed turns release for a 90s-grace retry (3 attempts,
  then task lanes escalate loudly and stop;
  the GM's lane waits forever;
  since 2026-09-26 a turn the PROVIDER failed spends no attempt - "The honest retry" above),
  and boot resets in-flight rows (at-least-once - a rare duplicate over a silent loss),
  giving the cut turn's attempt back ("A turn a quit or crash cut" above).
  Every steer path rides it:
  the dispatch-time brief is the task's first row,
  a followup-queue backend's guidance and the person's busy-session turns are durable,
  a person turn steered into the GM's tail (Pi's run already past its last look at its queue,
  or ended while the turn is still closing) sits unread in Pi's queue with its row acked,
  so the turn's end takes it back and re-parks it (`GmSteers.redeliverUndeliveredSteers`),
  a helper steer its session gives back at the turn's end (`takeUndeliveredSteers`,
  on either backend:
  it landed after the run's last look at its queue) goes back on the lane due at once with its attempt given back (`InboxStore.reparkUndelivered`) so the next turn reads it,
  and `steer_helper` has two honest outcomes beyond delivery (`recorded-retrying`,
  `recorded-sending` for the GM's own steer,
  which answers once its row is recorded while delivery into the helper's turn runs behind the answer,
  `recorded-queued` for a message to a task that has not started yet - its start runs behind an earlier answer,
  it waits to start by itself,
  its start failed and it waits open for `update_task start_now`,
  or its start has claimed it while its helper's conversation is still opening (`StudioSteer.opensNow`) - which stays on its lane and reaches the helper right after its brief,
  and `after-files` for a GM message sent while its earlier message with files is still being handed over,
  which waits on the lane behind it so the two arrive in the order sent).
  A wake carries new information or it does not fire (interaction P0,
  WI-1/WI-2):
  a helper turn is routed only when it REPORTED - the helper `report` tool,
  else the turn's final message text (never a quiet look's,
  "A quiet look's row" above,
  or a priority notice's,
  `docs/report-sort.md`,
  "The priority notice"),
  which is its session's closing words (`turn_closed`:
  on Claude,
  the client's final assistant text,
  never what its earlier messages streamed),
  never an earlier turn's text re-sent - so an empty-text end (job result,
  card click) wakes nobody and the quiet watchdog covers a stuck turn;
  a report failing `reportPlausibility.ts` is a failed turn,
  never an outcome.
  Closing a task purges its lane and every wake whose `ref` names it (`InboxStore.purgeTask`, in the close's own transaction via `closeAndPurge`), a wake already in flight for a closed task is acked into a feed line, and a job outliving its task is a feed line; the replays in `tests/fixtures/replay/` pin the counts.
  A wake repeating its lane's last one (same recipient and ref: the newest row, or the newest ack inside `INBOX_DEDUPE_WINDOW_MS`) is not recorded (WI-3, `InboxStore.enqueueWake`, migration 22) - only wake paths use it; steers, briefs, and job results always `enqueue`, a job's end once by its job's id (`InboxStore.enqueueOnce`), and delivery attempts are never deduped.
  The wake diet (P3,
  WI-13,
  `WAKE_COALESCE_MS`):
  the GM's drain holds the first pending wake 3s for its siblings,
  then drains pending operational rows as ONE turn (reports,
  studio failures/stalls,
  script-fired card choices,
  queued-task changes,
  host settles - the five families,
  `routeStudioEvent` the one router for everything but a report,
  which `sortReport` answers first);
  a person turn is never delayed and carries the pending rows before its `[user]` line,
  except a Chrome click on a GM card:
  that closing choice is its own person turn with the card id/title and task id,
  separate from pending operational wakes.
  The `project-setup` wake,
  which tells how the person's explicit Start,
  Add project or Not now choice came out,
  a held `person-start {move: "start"}` and a `gm-task-handed` from the person's Start bypass that window:
  the person is waiting on them.
  The window is read from the clock, not a wall-timer, so a replay coalesces from its own frozen clock; `coalesceMs` injects it (0 = immediate) in tests.
  A job's end reaches its owner once, on whichever computer it ran and across any restart of either (`JobEnds`, `src/core/session/conversationRules.ts`): its row stays until its owner's lane kept the end, and the lane keeps each job's end once by its id.
  A helper's job a stop or crash cut off is its `job-exit` wake,
  once,
  saying it never exited (`quit` or `crash`);
  the GM's own is a feed line,
  not a wake (WI-13,
  `bootRecovery.ts`),
  and so is one whose task ended first.
  So is each background task a Claude client still ran when the client ended - by itself,
  or let go of by the quit,
  here or on that computer - so its helper never waits on it:
  a client that ends while its computer runs on tells it at once (`interrupted: client`),
  and the quit marks its row stopped,
  which the next boot tells (`quit`);
  a crash leaves the row unmarked,
  which the next boot tells as one that may have run on (`crash`).
  The replay measures `op_wakes_per_person_turn` as op TURNS (the report's "turns on operations") and still counts a person-carried escalation.
  Operational chatter is a feed line,
  never an `[gm-op]` (WI-5):
  queued guidance going out as the next turn (a bookkeeping `note` on the task that Activity shows once per task,
  its newest,
  through `data.feedOnce`),
  guidance a close left undelivered (kept on the task's timeline as a `note` with `data.undelivered`,
  the person's words with a line saying text files rode them,
  never their start or full-copy path,
  which stay on the row for the helper alone,
  or,
  where they never reached the helper's computer,
  a line saying so:
  `withoutFiles`,
  which the GM's set-aside excerpt uses too),
  a job outliving its task,
  and the receipt of an interrupt the GM itself requested (fable review Q4a).
  An ordinary note read or duplicate closure can notify its live helper author through `card-closed`; that author notification is not a gm operational wake.
  Putting a card aside writes no closing feed line and sends no author or outcome notification; reading a marked saved answer also sends no author notification.
  Apart from Start and setup outcomes,
  the person's own clicks wake nobody either:
  the GM learns of every real person resolution - dismiss or Chrome choice - and of every click on a task card's own buttons (Start,
  Continue,
  Drop task before or after the start,
  Close as done,
  and the task board's queue and unqueue,
  written on the task's history with `via: "task-card"`) from the bounded "what the person did outside this conversation since your last turn" section of its next context block (`renderPersonResolutions`:
  one list,
  newest first,
  the newest 32 within six hours and a count of the rest);
  a script-fired choice is recorded with `script:` on the card row and cannot masquerade as that person resolution.

## Pictures ride the row by reference

An accepted person message with pictures (main turn or card reply) owns copies of them (`src/core/attachments.ts`) before anything records or acknowledges it.
The inbox row stores the references (id, name, type, size, SHA-256 and a path under the attachments folder), never the bytes.
When the row is served - a prompt, a steer, a resumed task, a drained parked turn - the host reads each copy back and rides it as a Pi `PromptOptions.images` / steer image or a Claude image block.
A helper's brief row keeps the person's pictures its task came with the same way (`docs/task-capture.md`, "Pictures stay with the task").
A row rides at most `TURN_IMAGES_MAX` pictures; a steer's pictures past them are delivered into the task's hand-over folder while the row holds the lane, and named on it by path once they arrive, so a queued or retried row carries them as words.
A GM steer to a task not yet placed for its start leaves those to the task's brief instead, and its row says so.
One turn or steer serves the lane's due rows in order only as far as their pictures fit one model request (`oneRequestOfRows`,
read by `StudioFacts.deliverableRows`);
the rest wait,
in order,
for the next turn or the lane's sweep.
A send admits its row and every row before it when it is recorded (`StudioFacts.admit`):
a task in the backlog or stopped takes turns for those rows,
across the bound's batches,
a hand-over's wait and a reopened conversation,
and for no row added after them,
such as the host's own wake.
A newer send extends what is admitted, and a stop or a move to the backlog ends it, leaving the rows for Start.
The lane's sweep serves those rows on a task in the backlog too, such as once its computer is back in reach, and nothing after them.
A new steer to a running turn waits behind due rows still on the lane rather than passing them.
A copy that is missing or changed does not become words alone: the row stays on its lane, the feed says once that the message is waiting and which picture is unavailable, and it is served when the copy is back.
Delivery is at least once per app message (the row is the one message; a retry never makes a second), with no promise of exactly-once provider inference.
A model that says it takes no pictures refuses them by name (`refuseUnreadablePictures`), keeping the words and the row.
The GM never meets that refusal for the person's own message (`GmPictures`):
while its model's description says it reads words only,
a message with pictures waits on the lane,
steered or not,
and messages without pictures go on being served.
One host card,
`card-gm-pictures-unread` "Your GM's model cannot read pictures",
says so:
its default moves the GM to the model that reads pictures the automatic pick would choose (host op `move-flagship` with `provider/model`),
and with no such model it opens Settings.
The move, or a model that reads pictures picked in Settings, serves the waiting message with its pictures, and the card comes down once the lane holds no such message; another words-only model revises the card to name it.

Migration 73 freezes every outstanding `card-explain` envelope as its original prose before removing the live wake kind.
This includes in-flight rows that a restart may deliver again.
The original payload stays in `keep_open_backfill`; delivery metadata and identities remain unchanged.

## Exact completed-operation observations

A third unchanged failed completion, or a tenth unchanged working one, raises one possible-repetition wake through the direct lifecycle route, independently of quiet detection and report sorting.
The task owner commits its source checkpoint and repetition record in the same transaction as the inbox's once-identity and queued wake.
Recovery repeats that identity rather than creating another logical notice; the GM judges usefulness and any response within the original scope.
The source-side incremental reader, work-computer delivery and deterministic work checks are documented in [completed-operation repetition](tool-repetition.md).
