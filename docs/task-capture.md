# Task capture: every person ask lands in a task

Task-system phase P1 (design record `task-system-design-s1/report.md`, section 6; person requirement 1 and decision D1).
P0 made a task a durable record; P1 makes sure nothing the person says falls outside those records.

## The rule (D1, person's words)

"if it was an 'answer' to something,
that 'something' should have been a task at some point,
right? in that case,
it should attach to that task. become its own task only when it's truly an independent one-off trivial prompt from the person that has no connection or consequences to anything else."

So: attach first.
An ask about existing work lands on that work.
A task of its own exists only for a genuinely standalone one-off, and only when the model asserts it.

The GM's answer is its own card (person: "you should answer such questions with a neutral card that belongs to GM, and simply mention the related tasks in the card is enough").
The ask attaches to the answer's own record, which is headed GM and names the tasks it is about in its words and in `related`; each named task's record gains a `related` link to it.
Only a decision whose buttons act on a task, and a review relay, carry `task_id`.
An answer given while the GM handles a helper's report saves that report as its record's origin, and the message that report's work covers ends on it as it would on a card about that work.

## Mechanics

1. `gm:converse` opens a `person_asks` row before the GM turn runs (`TaskService.capture.openAsk`, policy in `src/core/orchestrator/askCapture.ts`).
   The hint is the task the open card points at: an explicit `taskId` on the turn (the P4 record card), else the visible card's `taskId`, else the decision row a visible GM decision card carries.
2. The GM's attributing tools accept `ask_id`:
   a message this turn has read,
   a message the session accepted as a steer into the running turn,
   any open message a finished reply has read,
   or the empty string for operational work unrelated to a person message.
   Which message work serves is the GM's to declare: its description tells it to name the message on work that comes from a click on its card or a report on its work.
   The host checks only typed facts (`AskEnding.nameRefusal`): a message still waiting for its own step is refused as unread, and one that has ended - answered, or its notice closed - is refused with a reason saying it ended.
   A steer counts from the moment the session accepts it,
   because a session that tells a steer's read only when the turn ends has already put its words before the model;
   whether the steer was read for delivery still waits for that read,
   so one handed back unread loses what this turn credited to it by name and is delivered again (`GmAgent.holdsWords`).
   Omission uses the latest message the turn holds only when the turn holds the person's messages alone.
   Beside any other source the turn holds - a card choice,
   a helper report,
   an automation run,
   a notice - an attributing call that leaves `ask_id` out is refused,
   listing every held source by the name `ask_id` or `origin` takes,
   so the GM names the message,
   names the other source with `origin`,
   or gives `ask_id` "" (a turn's authority read from its wakes let a report's turn act on the person's words,
   and the person's words lose theirs beside a report).
   That refusal comes after the filing refusals below, which name automation runs and unread steers more exactly.
   Work filed or started with `spawn_helper` or `create_task` keeps one source:
   naming `origin` (an automation run,
   card choice or helper report the turn read) makes that its source in place of the latest message,
   and a call naming both a message and an automation run's `origin` is refused;
   a card choice or report named beside a message keeps the message.
   A helper's word the GM reads - a report,
   a reviewer's verdict or report,
   a response it asked a helper for - is named by the task that sent it,
   by its id or its key;
   a reviewer's word or a response from a task an automation leads to also takes that run's names (`turnOriginOf`).
   An `origin` the turn cannot name is refused, listing every source the turn holds, with each wake no origin names marked as one, and only calls that then pass: each name `origin` takes, each message the turn holds by `ask_id`, and `ask_id` "" or `origin` left out where the checks after it take them (`unknownOriginRefusal` in `withAskAttribution`).
   When the turn read the person's message and an automation's run,
   a filing that names neither is refused,
   naming the message and each run,
   so the work keeps the run it answers,
   with its rule's notes and standing answers,
   or takes the message by name (a round served beside parked person words took the message and lost its automation).
   Likewise,
   while the running turn holds a person message accepted as a mid-turn steer that the session has not yet marked read,
   beside any read report,
   card choice or automation run,
   a `spawn_helper` or `create_task` call that names neither `ask_id` nor `origin` is refused,
   naming each unread steered message and each read source,
   rather than silently saving the other source;
   an explicit empty `ask_id` still declares work unrelated to the person's message.
   The person's authority is decided for each action from the source it names, never once for the turn (`src/core/orchestrator/turnSources.ts`, `GmAgent.authority`).
   The turn keeps one ledger of what it holds: the person's messages it read or accepted as steers, and every other inbox row it read (`GmTurn.sourcesRead`).
   A message the person sent into this turn - live words,
   a parked person turn,
   a steer - is the only kind it holds for authority;
   a message a helper's requested answer or the output-only retry carries back is attributed and judged for delivery,
   but gives no authority,
   since that turn serves the helper's answer or an answer-only retry,
   not a message the person just sent (`GmAgent.heldMessages`).
   A named message the turn holds gives the person's full authority,
   with its words;
   a call naming only messages from earlier turns files under them and resolves its authority as a call naming no message;
   a card choice the person made gives that card's choice,
   and an answer-closed wake,
   even one carrying the app's automatic choice,
   is a notice;
   a helper report relaying words the host verified gives the app actor the person's wake for the action naming it (the hands card those words ask for,
   another `app_change`),
   never typed authority;
   an automation run a person set gives its own scheduled authority;
   anything else gives none.
   A call naming nothing in a turn that holds no person message takes the one source the turn holds,
   or none when no held source grants any,
   and is refused when held sources disagree;
   a call giving `ask_id` "" takes the least the held sources give instead.
   Every consent check reads that authority:
   knowledge writes and the directions they cite,
   steer and settle words,
   app changes,
   schedules,
   card holds,
   cost limits,
   program bounds,
   studio-stop and override words.
   A turn itself runs outside every action's selection (`AskCapture.outsideActions`), so a turn woken by work an earlier action started attaches only the messages it reads.
   The host pins that selection for the action's whole asynchronous execution (`withAskAttribution` and `AskCapture.withAsk`),
   including pictures and complete text files carried in a brief,
   and attaches only that selected ask,
   or with `emit_card`,
   `spawn_helper`,
   `create_task` or `steer_helper` every message its `ask_id` list names,
   with `attached_via = tool:<name>`:
   - `spawn_helper` -> the new task; `steer_helper`, `interrupt_helper`, `settle_task`, `update_task` (including `start_now`) -> the named task.
   - `emit_card` with `task_id` -> that task: a decision a `card_raised` event whose resolution `act()`/`close()` record as `card_resolved`, and a review relay (with `review_task_id`) an `answered` event carrying the body.
     A note with `task_id` and no `review_task_id` is refused (`NOTE_NAMES_TASK_REFUSAL` in `src/core/pi/cardLint.ts`).
   - `emit_card` decision without `task_id` -> a new `decision` task,
     open,
     person gate `ref = card id`,
     living as long as its choice remains open,
     including while put away:
     the person’s choice closes it `done/answered`,
     Decline,
     on the card or in its record,
     is a choice and closes it `done/answered` too,
     `close_card` closes it `dropped/superseded`,
     and the sweep closes one whose card is gone anyway `dropped/superseded`.
     Putting it away retains the open card and its Tasks row; Show the card brings it back (cards/tasks/agents P0; migration 28 closed every park row and logged it in `park_row_backfill`).
   - `emit_card` note without `task_id` files a `question` task born `done/answered` with the body as outcome; the person's message attaches to it.
     Revising the card in place revises the same row.
   - `related` on either card names the tasks it mentions,
     by id or key;
     the host links the card's record to each with a `related` edge (`linkRelated` in `gmLine.ts`),
     so each task's record shows the answer,
     and refuses an unknown one.
     A line written under a card with no body links the same way (`docs/card-threads.md`, "GM card threads (phase 2)"),
     and so does a write on someone else's card ("Shared cards" there).
   - The operate tools that still file through `filingOperations` in `gmTools.ts` are `schedule_prompt`,
     `record_knowledge` (`docs/knowledge.md`),
     `flag_missed_escalation`,
     `flag_duplicate`,
     `personalize` and `install_plugin` (`setup_repo` and `unregister_repo` are retired);
     each files an `operation` task `done/settled` with the tool result as outcome,
     in the repo's project or Scratch.
3. At turn end (`AskCapture.endTurn`) every open ask the backend read closes, apart from one whose words wait on the lane for a retry.
   One nothing attached goes to the hinted task, else becomes a standalone `question` task in Scratch titled by the ask's first sentence with the turn's closing text as outcome; either way `attached_via = host:fallback`.
   A task the app erases (a spawn that failed before its helper ran,
   a withdrawn operation) leaves no message naming it:
   each message whose first task it was takes the earliest task it still attaches to,
   or none,
   so a later tool or this step files it as one nothing attached (`AskStore.releaseTask`),
   and the record's export still imports.
   A failed turn,
   whether its model resolves with a failure or throws,
   puts the person's live words and read steers back on the lane with their original ask ids;
   a cut-off that pauses the seat keeps them due for when it serves again.
   Those messages stay open, and the turn that serves their words again attaches and closes them.
   A message refused before any turn (standing directions unreadable, no session) also waits on that lane with its original ask id.
   Retry makes the saved words due and drains the lane; it never opens a second ask or keeps a separate in-process copy of the message.
   A running turn computes one `TurnEnd` in `runTurn` after the model settles, and `closeTurn` uses that value for the lane, capture, decision, reply, delivery check and recovery rather than reclassifying the mutable turn fields.
   A quit mid-turn is reconciled at the next boot the same way, apart from a message whose parked words are still on the lane (`AnswerDeliveryCheck.waitingOnLane`), which stays open for the turn that serves them.
   Its question task's outcome reads "hit a problem: the app closed before this turn ended".
   A normal quit leaves the turn it cuts as a crash does: the session it lets go of settles that turn, and a turn that settles once the agent is disposed files no message, acknowledges no lane row and judges nothing.
4. Operational `[gm-op]` wakes open no ask and get no fallback.
   Their tool calls still write the task-side records.

Turn scope is the asks whose inputs the backend witnessed with `input_read`: Pi when the user message enters context, Claude at its acknowledgement.
Pi shrinks a picture past the model's size (2000 pixels a side by default) and adds a line saying so after the message's words,
so its read names the words the input was given with whenever the served words are those plus only such lines (`givenWords` in `src/core/pi/rollingSession.ts`):
a message with a phone screenshot is read like any other.
A person steer opens its ask immediately, but an in-flight action keeps its selected source even when the steer is read.
New actions can name any message this turn has read, or any open one a finished reply has read; unrelated operational actions select no message rather than inheriting the turn's person words.
An unread ask stays open without a task attachment or reply from the earlier turn, and its parked person turn supplies its own read witness later.
Only a turn end that names an ask closes it (`AskCapture.endTurn` takes the asks it ends), so nothing else files a message before the turn that reads it.

## Context block and prompt

The `[gm-op]` context carries the started work in `studio`,
the unstarted work as a `backlog` count per project,
and an `about` line when a hint exists (`docs/orchestrator-contract.md`,
"What a context carries").
Unstarted and closed work are not listed here and stay reachable on demand through the `tasks` tool.
`GM_PROMPT_CORE` gained one rule before the six classes: every turn is about a task, find it first, pass its `task_id` to a tool that acts on it, and name it only in words and `related` on an answer.
The C5 dispatch extractor parses the new lines as noise (`tests/extract-dispatch-corpus.test.ts` pins that the fleet parses identically).

## Attribution quality

`attached_via` is the metric: the share of `host:fallback` rows in `person_asks` says how often the model failed to name the task.
The floor is code; the ceiling is the prompt, the index, the about line and the pin-by-card.

## Answer delivery

A person message the GM read and then did nothing visible about is a hidden answer:
its closing words are never a card,
and the reply line (`docs/composer.md` "The last turn") is one sentence beside the message,
not an answer the person can accept,
so the message still needs one.
Each message saved from an earlier task on is followed until a card the person accepts answers it ("How a message ends" below);
a message saved before it keeps the older rule,
which only checked that at least one action took effect after the GM read it.
The host never judges whether an answer is right (`src/core/orchestrator/answerDelivery.ts`,
the pure rule and the served words;
`askEnding.ts`,
how a message stands;
`answerDeliveryCheck.ts`,
the stateful check;
`GmAgent` records the facts).

What the GM did is recorded where the call succeeds (a typed result,
never the words) for every message the running turn had read when it took effect,
or,
when the call named a message with `ask_id`,
for that message alone (`AskCapture.namedAsks`);
`emit_card`'s,
`spawn_helper`'s,
`create_task`'s and `steer_helper`'s `ask_id` may name a list instead,
such as a question and the correction sent after it,
and the call is then recorded for each message it names (work started for a correction alone left the question with no work running once its card closed,
and the app forced a second answer):

- a card shown or revised (`emit_card`, the Settings hand-over card, the app's approval card for a held `use_integration` call), with the card's id;
- the closing words written into the card's replies, for a reply under a GM card or a done task's kept note (`CardService.recordGmThreadAnswer` returns whether it wrote), with the card's id;
- a line the GM writes alone in the thread of someone else's open card,
  such as the helper's card the steer-not-answer refusal sends it to (`emit_card` with that card's id and `reply`,
  a `reply-only` write that is no closed card's clarification),
  as a reply with the card's id,
  when it ends a person's question in that thread (`answers_message`);
  a line that ends none is a comment,
  which brings the card forward for nobody,
  so it is recorded only for the messages typed under that card,
  and a message sent from the main input keeps its retry and notice;
- a line the GM writes in the thread of its own card with a write that leaves the card as it was (`emit_card` with that card's id and `reply`,
  named or not;
  `OwnCardWrite` in `cardEmit.ts`),
  as a reply with the card's id,
  and a call that leaves `body` out,
  which writes the line alone (`onReplyAlone` in `gmTools.ts`) and is the only write a required-action card takes,
  since it keeps the app's own body and controls;
- work started,
  steered,
  stopped or settled (`spawn_helper`,
  `steer_helper` - including a steer the app only saved because the helper's account is held,
  which an earlier task owns the status of - `interrupt_helper`,
  `settle_task`,
  a task dropped or started,
  a link changed);
- a setting or operation recorded (`create_task`, `update_task`, `schedule_prompt`, `remember`, `forget`, a `record_knowledge` write that changed the collection, `personalize`, `install_plugin`, a flag, an applied `app_change`, which `cancel_schedule` is, a `use_integration` change or send that ran);
- a card closed (`close_card`), and a reaction (an emote mark in the turn's words, `src/core/orchestrator/emoteMarks.ts`);
- a reply a live call's voice was handed to speak,
  recorded for each spoken message it answers (`spoken`,
  `GmAgent.spokenOnCall`,
  `docs/live-voice.md` "The bridge");
  a reply that reaches no live session,
  because the call ended or its window's link dropped,
  records nothing.

Never recorded:
a refused or thrown call,
a lookup (`studio_status`,
`tasks`,
`locate_project`,
`app_state`,
`supervision_log`,
`knowledge`,
`integrations`,
a `use_integration` read),
a `record_knowledge` call repeating an earlier request,
and a graph refusal returned as text.
A refused `emit_card` is saved as an attempt with its typed reason, `helper-owns` or `card-refused`, and voids a later reaction.
A call giving `ask_id` "",
or a filing that names an `origin` and no message,
is recorded for no message (`AskCapture.credited`):
it declares work that answers none of the person's messages,
so it never counts as the answer of a message the turn read,
and taking that message back never lists it for undoing.
A message that arrives mid-turn is judged only by actions after it; a steer the session never read goes back on the lane carrying its message id, with none of this turn's facts, and the turn that serves it judges it.
A line in a card's thread that ends a person's question (`answers_message`,
`CardMutation.answered` or `OwnCardWrite`'s line) is also recorded for the open message typed as that line under that card (`AskRecord.typedUnder`) once the running turn holds its words,
read or accepted as a steer (`GmAgent.holdsWords`),
with no `ask_id` needed:
a session that tells a steer's read only when the turn ends otherwise left a message answered in its thread with no fact,
and its retry raised the notice.

The state is saved on `person_asks` (migration 62): `delivery` (`pending`, `held`, `covered`, `retrying`, `unresolved`, `legacy`), `delivery_facts` and `notice_card_id`.
Every row from before migration 62 is `legacy` and never checked; every row from before piece 2's migration is unfollowed and keeps the older rule.
`TaskService` is the only writer.

The check runs at the turn's end, after reply capture and the GM's close-out, so the normal output is saved first:

1. A failed or paused turn judges nothing:
   its messages are `held`,
   the failure keeps its card and its honest retry,
   and the turn that serves the words again judges them (parked rows carry the message id in their `person-turn` facts).
2. A followed message is `covered` while its own work runs, while a request asked for it waits for its answer ("Waiting for an answer" above), while a card that can answer it is up, or once its answer is accepted; a message with none of these is missing its answer.
3. A missing answer gets one retry: the typed `answer-missing` wake (`docs/inbox.md`), once-name `answer-repair:<askId>`, served alone at the person thinking level.
   For a reply under the GM's own card whose card was not refused,
   the wake names one place,
   that card's thread,
   with the card's id and the person's message number,
   and says to change the card only when the answer changes what it says:
   a wake naming two places had one answer written in both.
   For a message that was not a reply under a card, the wake says it has no number for `answers_message`, to leave that field out, and to name the message with `ask_id`, quoting its `open_asks` id: that id written unquoted in `answers_message` makes the call unreadable, which the model client refuses before any app tool sees it.
   When such a message's card was refused because a helper's card owns the work,
   the wake says that a line on that card does not answer it and to send the card again with `answering` true,
   and names no thread to answer in (#505):
   a line there is a comment,
   and a retry that sent the GM back to that card ended the message in its notice.
   During it every tool that starts, steers, stops or closes work or changes a setting answers with a refusal as text (`ANSWER_ONLY_REFUSED_TOOLS`); `emit_card`, `close_card`, `link_tasks` and the lookups stay, and an emote mark still plays.
4. A retry that still leaves the answer missing raises one task-less host notice,
   `card-ask-<askId>`,
   titled "Your GM may have missed your message":
   the host reads only typed facts,
   so an answer the person took from a card's thread can escape it.
   It shows the person's own words escaped,
   in a lit quote labelled with when they sent it,
   then one reason line from typed facts:
   the newest card shown for the message when its own author closed it before the person chose (named by title),
   else a typed refusal,
   else,
   with no card or reply at all,
   that the app saw none;
   a message with other cards or replies gets no reason line.
   Its words are saved facts (`docs/i18n.md`, "Saved facts"), so each window and the phone word them in their own language.
   It offers **Ask again** (default; host op `ask-again`, a fresh person turn with the same hint, linked `retryOf`) and **Leave it** (runs nothing).
   Ask again loads and verifies the message's retained pictures before accepting the fresh turn, preserving their names alongside the original words and complete text-file references; a picture-only message is sent too.
   A missing or changed picture refuses the whole resend and explains in Activity that the message needs to be sent again with the picture, rather than sending only its words or remaining pictures.
   Older messages with no retained picture copies keep their text-only retry.
   It never quotes closing words, refusal text or an error, and the host's own record for it files no helper task.
   The message ends `unresolved`.
5. A card that can answer the message, offered on the stage after its notice, takes the notice back: the message is `covered` again and waits on that card.
   `AnswerDeliveryCheck.withdrawNotices` does so whenever a card goes up, is revised or leaves its close-out hold, at every turn's end and sweep, and on a take back.
   A notice for a message the person took back ("Taking back a message" below) comes down for good.
   A helper's card still held for its close-out takes nothing back until it reaches the stage, since the person sees neither until then.
   While its notice is up the GM may still name the message on work, so that work's card can be the one.
   The message keeps `notice_card_id`, so if it goes unanswered again the same notice comes back, with no second retry.
   An author's explicit withdrawal rechecks coverage through the existing answer-delivery sweep, without accepting the answer on the person's behalf.
   Putting a decision aside keeps its answering offer available and does not withdraw it.
   Every message has its own one retry and its own notice: a newer message about the same work never shares an older message's.
   A notice the person answered, with Ask again or Leave it, is gone, and its message stays ended.

After the messages a turn read, its end checks the other covered messages (`AnswerDeliveryCheck.readOpen`).
An accepted answer becomes final, and a message whose work ended with no answer gets its retry.
It reads the threads of only those that may have moved, since the end holds the main thread and few messages move between two turns.
`WaitingThreads` (`src/core/orchestrator/waitingThreads.ts`) keeps the last reading's thread in memory for each message it found waiting, and that thread may only say that its message still waits.
It says so while none of its tasks was written since and no card whose choice filed its work was raised on a task again.
Its own work must also still run, a request asked for it still be open, or the card it waited on still be up and able to answer it.
Every other message is read again in full, and nothing is ever finalized, retried or noticed from a kept thread.
Work can leave a thread or end only by one of those writes, and work that joined since only makes its message wait longer.
So the end leaves every message, retry and notice as a reading of all of them would.
The boot reads every open message (`AnswerDeliveryCheck.sweep`), which also refreshes the kept threads.
So does the check soon after a close or a card's answer while no GM turn runs (`GmAgent.checkAnswersSoon`).

Boot reconciles from the saved facts: a message stranded mid-turn is judged as uncovered, a retrying message whose wake was served is judged now, and a message whose parked words are still on the lane waits for them; the once-name and the fixed card id rule out a second retry or notice.
Operational wakes and card clicks open no message and are never checked.
A `/feedback` message the app turned into a feedback task itself while the GM could not answer (`docs/feedback.md`,
"When the GM cannot answer") is attached to that task (`attached_via` `host:feedback`),
which counts as its own work as a spawn does (`AskThreads.coverage`),
and `covered` at once;
the GM never sees it,
so the reading of whether the GM can answer skips it (`AskStore.latestForGm`).
The local model's own no-output check is separate: it looks only at the messages its own turn read.
The replay and the developer evaluations wire the agent with `answerDelivery: "observe"`, which judges nothing; the replay's observational `asks_without_action` row reads the recording (`docs/replay-harness.md`).

## How a message ends

From the person's words: "i like the idea that each person ask has a "thread" and perhaps each "thread" has to have a card as its conclusion".
A message may run any number of tasks and cards;
the plans,
questions and consents along the way stay as they are,
and the message ends on a card the person accepts as its answer (`src/core/orchestrator/askEnding.ts`).
The host reads only typed facts: the saved message, the task graph, the cards and the person's own response, never the words of a card or a message.

What piece 2's migration adds to `person_asks`: `followed` (every message saved from then on), `continues`, `answer_card_id` with `accepted_at`, `answered_at` and `helper_asked_at`.
`continues` is never written; only the one-time step in **The update** below reads it.

Each message is its own thread: the message and the work it caused.
One module owns the walk (`src/core/tasks/askThreads.ts`,
`AskThreads`):
the thread a message ends on,
the messages above a task (`asksAbove`),
the GM's open list,
the notices and where a closed task's outcome goes all read it,
and the You asked line reads the same origin (`threadOrigin` in `taskOrigin.ts`).

- **Its work.**
  The tasks the message attached to,
  and every task that carries their work on:
  parts,
  builds on a plan (`basis`),
  retries,
  branches taken from them,
  replacements (`replaced-by`),
  a stronger model (`escalated_to`) and the tasks a merge filed or set to start from its story's after-merge steps (the host's own `discovered-from` link,
  `TaskGraph.continuations`,
  which counts as the task's filing for the `before` cutoff,
  for the message's own work and for `asksAbove`;
  a helper's other follow-ups stay outside it),
  walked by `TaskService.capture.askCoverage`,
  which reads each message's tasks once.
  Work handed over - a replacement, a retry, a branch, a stronger model - always stays in the thread.
  A part, a build on a plan and a task a merge filed belong to their nearest origin (**A task's own origin** below): the walk takes one in only when it has no origin of its own, or when its origin continues this thread.
  Attribution and escalation edges are read as typed metadata, without decoding each task's entire timeline.
  Coverage reads only task identity, title, status, close reason and creation/start times from the task row, and child identities in their existing order, without composing specifications, shapes, execution or delivery payloads.
  A read of every open thread shares these task fields and successor edges across its messages; these facts are discarded after the synchronous read and invalidated by task writes, including rollback.
  A cold card dismissal or choice uses the same narrow readers without needing a board read to prime them.
  A terminal answer-task choice still reads its own task's shape for eligibility; it does not compose the other covered tasks.
  The message's own work is the part of it the GM's tools acted on for the message,
  or the feedback task the app started for it (`acted` on the same read),
  and anything filed or started after it;
  a task the message only pointed at,
  such as the card it was typed under,
  which nobody acted on since,
  is not working on it.
- **Tied, not its work.**
  Two actions tie a message to a task without making the task its work (`tie` on the `ask` event,
  `TaskService.capture.attachAsk`):
  a `steer_helper` that asks for an answer,
  which is its default,
  and a change the GM tried there before it takes effect (`update_task`,
  `settle_task`,
  `interrupt_helper`,
  `link_tasks`,
  `flag_missed_escalation`,
  `flag_duplicate`).
  Every task change the GM tries is tied first,
  whatever path it takes,
  and only the outcome it records as taken effect makes the task the message's work (`settle_task`'s `ok`,
  including a close as done,
  each `update_task` path's own effect,
  a link that changed and a flag that went through);
  a refused one leaves the tie,
  so the task's own answering card can still answer the message,
  and the message no longer waits for the task to close.
  A steer that only passes guidance on (`guidance-only`) makes the task its work as before, unless the message is already tied to that task: a steer there, such as "carry on" after an answer, leaves the tie as it is.
  A tied task is about the message, so its cards count as above, but the work after it is not walked (`asksAbove` with ties left out).
  The GM's reads of open messages (`open_asks`, `open_work`) list a tied task while the message waits on it for an answer (`AskEnding.listedWork`).
- **Waiting for an answer.**
  Each response request the GM asks for a message is saved on that message's `ask` event (`TaskService.capture.tieRequest`,
  from `StudioSteer`),
  and on each message a steer's `ask_id` list names,
  so every one of them waits for that answer (`ResponsePolicy.alsoAsks`).
  The message waits on it while the request is open and its task is open, and while its answer is still waiting unread on the GM's lane, whether or not its task has closed (`InboxStore.requestOpen`).
  A helper that answers not yet, or never answers, keeps it waiting until the task closes, so the message never waits longer than its task; a request the GM cancels waits no longer.
  An answer a message still waits on is served in a turn of its own,
  as the one retry is,
  never batched with other wakes and never carried on a person's turn (`AnswerDeliveryCheck.waitingOn`),
  so nothing else in that turn counts toward the message.
  A person's message sent while that turn runs waits on the lane for a turn of its own,
  as during the retry (`AnswerDeliveryCheck.servedAlone`),
  and parked person words are served before a waiting answer.
  The turn that reads the answer (a `requested-response` wake) reads the message too (`AnswerDeliveryCheck.adopt`): a follow-up asked or work started in it stays the message's, a card shown in it is shown for the message, and the message is judged when that turn ends, so an answer written only as closing words gets the one retry below.
  A command run for the message that outlived its turn is such a wait too (`AskEndingHost.commandOpen`):
  the message reads as working while the command runs or its answer waits unread,
  and the turn that reads the `command-answered` wake reads the message.
  Several messages asked of one long task each wait on their own requests and end on their own answers; the messages one steer names share its one request, and the turn that reads its answer reads every one of them.
  A helper that answers with `reply`'s `response` writes its answer as a line in an open card's thread,
  where the person reads it:
  the message is then accepted on that card (`AskEnding` reads `InboxStore.answeredLine`),
  and the `requested-response` wake names the line and tells the GM not to write it again;
  a closed card's dated clarification does neither for that response,
  so the message keeps its relay sentence and the one retry.
  The GM's own clarification ends nothing unless it names the person's newest message on that card:
  that line is the message's reply (`noteTyped` records `kind: reply`),
  so the retry the wake asks for can land.
  The steer that asks for the response tells the helper so, and that an interim line is neither its response nor the person's answer.
- **A task's own origin.**
  A task's origin is the message that filed or started it, an automation run, the card whose choice filed it, or the task whose report passed the person's words on (`threadOrigin`).
  A message or an automation starts a thread of its own: a thread that reaches such a task only through a part, a plan or a merge stops there, so work another message started on top of this one's never ends this message.
  A click on a card and words a report passed on continue the thread of the card's task, or the reporting task: the task joins the thread once that task is in it, and a click on a card the record never raised on a task continues none.
  The host's own delivery child, a review or a repair assessment, has no origin: it is always part of the work it checks, whatever turn filed it.
  Starting queued work (`update_task` `start_now`) is never an origin: the task stays in the thread that filed it.
  The You asked line reads the same origin,
  so the line and the thread agree,
  apart from the report and follow-up routes,
  which the line follows and a thread never does;
  past a follow-up a helper found,
  the line names the task it was found on and quotes no message (`docs/card-authoring.md`,
  "The You asked line").
- **Its own thread.**
  Two messages about the same work each keep their own thread and each end on their own; they can end on the same card.
  An answer once recorded never moves: work linked afterwards belongs to the newer message.
- **The update.**
  The update to one thread per message keeps each message open at it from losing work its merged thread held.
  The migration lists each followed,
  unended message with the message whose thread it was in (`ask_thread_carries`);
  one step at the next start (`AskEnding.carryThreads`,
  before the boot's answer check) reads that merged thread once as it stood and attaches the message to its still-running work as `host:carried`,
  or marks an attachment it already had there,
  such as the host's fallback,
  as carried (`threadCarried` on its `ask` event),
  ties it to the tasks of the cards that thread waited on or was answered from,
  carries its response requests,
  the other messages' card,
  reply and reaction facts and its spent helper ask,
  and marks it carried in the same write.
  A carried attachment counts as acted on;
  one the step added (`host:carried`) is never quoted as where work came from,
  and one it marked keeps the quote it had;
  the step raises no retry,
  notice or helper ask,
  and runs once.
- **A card that can answer it.**
  A card about its work that its author marked `answering`,
  a merge card's merge,
  the app's merge line on a story note,
  or a card the GM showed for the message;
  it counts only when it was shown since the message.
- **Accepted.**
  The person's choice on a decision about its work that is not still asking (`asking`,
  `continues`),
  or Done or Got it on a note that can answer it (`CardService` reports each response through `personResponded`).
  A reply waiting under the note keeps that reply's message open; Got it and Done still accept the note for every other message it can answer.
  A choice, a sign-off or a settled line while a reply waits accepts nothing.
  Putting a taskless note or an already-completed task's note away as read also acknowledges the message when the note qualifies as its answer; this ends no work.
  Reading an active task's note accepts nothing: a saved answer still waits for explicit Done.
  An explicitly answering helper card on an active answer-deliverable task also counts when its admitted choice qualifies to close that task, even with `asking` set.
  Ask acceptance and task completion for that admitted answer-task choice share `taskResultResponse`; continuing cards, held writes, browser handoffs and pending replies do not qualify.
  The author judges whether the requested result is supplied, including a ready plan that offers further work, rather than a prerequisite question or consent.
  The host checks attribution, the admitted choice and offer freshness, never card meaning or button wording.
  CardService saves choice acceptance through TaskService in the resolution transaction before task closure, preserving the original offer and submitted answers.
  The normal `answer_task_closed` handoff remains pending until the GM recovers and handles the choice; acceptance alone neither authorizes nor proves later work.
  The person's response is accepted per message: for each message whose work or ties include the card's task, or for which the GM showed the card.
  A choice counts whether it lands before or after the reply that showed the card finishes: `personResponded` also reads the threads whose reply is still running.
  A decision closed without a choice answers nothing; a reply, a question or a new message keeps the message open.
  Two replies are the exception:
  a line its author signs off (the person's direction A),
  and a line its author marks as settling its decision (#454,
  `docs/card-threads.md` "Settled by your reply"),
  a helper's or the GM's on its own card.
  When the person's line under a helper's answering card says,
  in any words,
  that they need nothing more from it,
  the helper answers it with `reply`,
  naming the message in `answers_message` and setting `signs_off` (`CardThreads.signOff`).
  The helper judges the words;
  the host checks only typed facts (`signOffRefusal`):
  its own open answering card of an active answer task,
  the message the card waits on,
  no merge,
  write or browser hand-off for the person,
  not `asking`,
  not `continues` and not an interim line,
  refusing anything else with its reason and writing nothing.
  An accepted mark resolves the card as read (its past card names the helper,
  never a click of the person's;
  a card the person had seen stays on their screen ended,
  with one Close,
  as `close_card` keeps one),
  accepts it as the answer through `personResponded` (`signed-off`),
  and closes the answer task `done/answered` through `taskResultResponse`,
  the same ending as Done.
  The close is the helper's,
  never a choice of the person's:
  its line reads "signed off under the answer" with the helper as its actor,
  Activity says its helper signed the answer off under the person's reply (`feedSignedOff`),
  and,
  as for Done,
  no result receipt or `answer_task_closed` wake goes to the GM (`DeclaredCloses.closeAnsweredTask`).
  The GM signs off its own card the same way:
  when the person's line under it says they need nothing more from it,
  the GM answers with `emit_card` as a reply alone,
  naming the message in `answers_message` and setting `signs_off` (`CardThreads.signOffFromGm`).
  The host checks typed facts only (`gmSignOffRefusal`):
  the GM's own card on the stack,
  the message the card waits on,
  no merge,
  settle,
  write or host action (a required action's Confirm and Not now) and no browser hand-off for the person,
  not `asking` and not `continues`.
  An accepted mark resolves the card as read through the same path and accepts it through `personResponded` (`signed-off`),
  so each message the card was shown for takes it as its answer;
  a decision card's own filed row closes `done/answered` as a choice would close it.
  Work the choice started keeps the message working until it ends; then the accepted card still answers it.
  The step that handles the click attaches that work to the message only when the GM names the message on it (`ask_id`).
  Closing the GM's own card is never an acceptance;
  when `close_card` closes the card a message a step has read was waiting on,
  and leaves it with no answering card up and no work running,
  its answer says so,
  and that the retry or the notice follows when the turn ends unless the message gets an answer,
  as a fact and never a refusal.
  The GM's answer in a card's thread is accepted:
  its closing words under the card the message was typed under,
  or its line alone on someone else's open card,
  even one shown before the message,
  when that line ends a question there or the message was typed under that card.
  So is a reaction to a message that asks nothing, the GM's own judgment.
  So is a reply the call's voice spoke for a spoken message whose own work never started: the person heard it, so no output-only retry follows it and holds the next spoken message.
  Once its work has started, the spoken words were only that work's start, and the message is judged by its work's ending as any other.
- **Seen.**
  Once all of a message's work has ended, an answering helper card the person saw since the message is its answer (`AskEnding.seenAnswer`), from the card's `seen` observations (`CardStore.seenCards`).
  Only a sighting of the card's current version counts - its current offer, and its current released update once there is one - so a revision the person never saw is still asked for.
  A merge offer never counts, and neither does a lifecycle its own author withdrew.
  An answering card still up keeps the message waiting on it as before; a seen answer counts only when none is up.
- **Answered.**
  An accepted answer becomes `answered_at` once the GM has nothing queued that could start more work for it.

Who writes a missing answer, in the person's order:

An answer the person saw (**Seen** above) skips all three: the finished report stands, the GM is not asked and no notice goes up.

1. The helper whose task is the message's last running work:
   when it reports finished with no answer accepted,
   up or seen,
   its report is refused once (`HELPER_ANSWER_ASK`,
   the same words whatever the messages),
   and every message that needs its card is marked asked in that one refusal (`helper_asked_at`);
   its second finished report stands.
2. The GM,
   through the retry above,
   once all of the message's work has ended with no answer:
   the wake names the work that ended (`workEnded`),
   and the GM shows the answer or links the task that took the work over with `link_tasks`.
3. The app's one notice.

At most one closing note: when work closes without the person's click, `TaskClosing` asks `AskEnding.closingPlace` where its outcome goes.
A card speaks only for its own task:
the close line or merge line is written only on a card of the closed task,
and no card the person already chose on or closed is ever put back on the stack (the person's pick "Its own note").

- The task's own card shaped as an answer that is still up is revised first, even when a later message asked about it or the message's answer is another card.
- The accepted or recorded answer is revised when it is a card of the closed task and still up;
  one the person already chose on stays down,
  and a drop they did not make is told on the task's own closing note instead,
  while a note they closed tells nothing more.
- Other running work of the message, or a handover, puts up nothing.
- Work another task carries on closes done with no outcome of its own, so it puts up nothing; when the task carrying it closed first, that task's held-back outcome is placed once (`docs/task-record.md`, "Work carried on by another task").
- An answering card of the closed task that is up is revised.
- When the message's answer,
  accepted or up,
  is a card of other work,
  that card keeps its words:
  a drop,
  merge or release with the GM's sentence goes up as the task's own closing note,
  not marked as the answer,
  when no card of the task is on the stack;
  a finish puts up nothing.
- An answer the person saw puts up nothing.
- Otherwise the app's one closing note goes up, marked as the answer.
- Work no message of the person's covers, such as work the fleet started, puts up a note only when it merged or released and nothing of the task is on the stack.

Open-thread reads list every followed, unended message in one query (`TaskService.capture.openThreadAsks`), each message decoded once.
Each call reads current storage, and only the turn's end keeps threads between two readings ("Answer delivery" above).
The GM's turn facts list the open messages (`open_asks`),
one per row:
each one's id,
when it was sent,
how it stands and the work that still runs for it,
newest first and at most `OPEN_ASKS_LISTED` of them,
with a notice still up counted as unanswered;
a later turn carries only the rows that changed and the ids that left,
the note beside them (`open_asks_note`) says how they read,
and `open_asks_unlisted` says how many older ones are not listed,
so a count that moves sends that line alone;
`open_work` lists every one,
one per row,
with its words.
These rows never repeat the person's words, which are in its conversation.
After a fold the facts list every open message until the next whole context,
since the fold's summary may have lost the older ones' words:
`open_ask_lines` gives each one's id,
how its words begin and how it stands,
and a message that changes comes as its row (`docs/orchestrator-contract.md`,
"A fold serves a compact context").

## Taking back a message

The person may take back their newest message to the GM within one minute of sending it (`TAKE_BACK_WINDOW_MS`, `src/shared/takeBack.ts`, one constant and not a setting).
A view asks with `gm:conversation:take-back`,
or sends a replacement with `replaces` on `gm:converse`,
which takes back the newest message and opens the new one as its correction in one write;
a replacement keeps no window,
since the view marked the draft while the message could still be taken back.
A call's voice sends one too when the person's words after a pause finish its last request (`docs/live-voice.md`,
"The bridge");
a call shows no draft,
so its replacement keeps the window and replaces nothing past it.
The message a spoken replacement took back shows nowhere, and gets no undo wake when its delivery record holds nothing it caused, as that wake lists it.
`person_asks.taken_back_at` holds when it was taken back and `correction_of` the message a replacement took back; `TaskService.capture` is their only writer (`takeBack`, `openAsk`).
The answer names how far the message had got, and the GM's agent runs each step (`TakeBacks`, `src/core/orchestrator/takeBack.ts`):

- **Not read yet** (`withdrawn`): its words leave the lane (`InboxStore.withdraw`, `docs/inbox.md`) and the message closes on the capture floor; no wake follows.
  Its reply line becomes the typed `withdrawn` line, sent with its `askId`, since no turn will write one.
- **Being read** (`stopping`):
  the running turn is told at once,
  and from then on every work-changing tool credited to the message is refused,
  beside the answer-only gate in `gmTools.ts`:
  a call whose `ask_id` names it,
  alone or in a list,
  or a call naming no message and no `origin` in a turn that read it.
  A call naming only other messages, alone or in a list, `ask_id` "", or a filing's `origin` with no message goes through, and the message's delivery record leaves it out too (both read `AskCapture.credited`), so the undo below never lists it.
  The steer into the turn is best effort; the refusal holds without it.
- **Already acted on** (`undoing`):
  once no turn holds the message,
  one wake of origin person,
  `taken-back`,
  asks the GM to undo what the message caused,
  listed from its delivery record by tool,
  and each task by the id its tools take and its key,
  and to close with one line saying what it undid and what it cannot undo.
  Its once-name, `taken-back:<askId>`, keeps it to one wake per message, across a restart too.
  A replacement's words ride the wake, and the GM keeps what they still ask for.

A taken-back message has ended: it is no open thread, gets no answer retry and no notice, and its delivery is covered.
The take back, alone or by a replacement, ends what the answer check started for it (`AnswerDeliveryCheck.takenBack`): its one retry still waiting on the lane leaves it, and its notice, if one is up, comes down, so a replacement sent after the notice went up never leaves it standing over the message it replaced.
A retry a turn was already handed finds the message covered when that turn ends, and raises nothing.
Outside a turn that read it, naming it in `ask_id` is refused on every tool (`AskEnding.nameRefusal`); inside that turn, only the work-changing tools above refuse it.
Each round of the last turn above the input carries the message's `askId`, `sentAt` (when the core accepted it, which the minute runs from) and `takenBack`, so a view draws the control and words the mark itself; a conversation round carries `takenBack`, and a replacement `replaces`, the words of the message it took back (`docs/composer.md`, "Taking back").
The undo wake's turn reads no message, so its closing line would stand nowhere: the core keeps it as the reply line of the message taken back and sends it with that message's `askId` (`TakeBacks.replyTargets`, served from the `ended` wakes the turn was handed).
A turn that read the newest message keeps its line there, even when the undo wake rode the same turn, as a replacement's does.

## Where a reply was typed

A message the person typed as a reply under a GM card keeps that card's id and its line's number in the card's thread on its own row (`person_asks.typed_card_id` and `typed_line`);
both are empty for a message typed in the main input and for a row an older build saved.
Every reader of the line a message was typed as reads that saved pair,
never the card's newest line of the person's,
so two unanswered replies under one card each keep their own line,
across a restart too.
Those readers are the context line that tells the GM which message to name (`answers_message`),
the one retry's card and message (`aboutCard` on the `answer-missing` wake),
the closing words that count as an answer under the card the message was typed under (`AnswerDeliveryCheck.creditReply`),
and the reply a `spawn_helper` `from_card` line is recorded against (`writeStartedLine`).
A `from_card` on a card the message was not typed under, such as a helper's card, whose replies open no message, still records the person's newest reply there.
Words a helper's report passes on from a reply under its card keep that line's number beside the copy (`personWords.line`), and so does the origin of work filed from that report.

## Pictures stay with the task

A person message's pictures,
however they reached the input (pasted,
dropped or chosen),
are kept as the message's own copies when it is accepted (`docs/composer.md`,
"Files"),
and its ask row keeps their references in `images_json` (id,
name,
type,
size,
SHA-256 and the copy's path under `<userData>/attachments/`,
never the bytes).
A row an older build saved holds the types alone and has no copies to name.
Whatever task the message attaches to, by a tool or by the fallback, holds its pictures, with one exception below: `TaskService.capture.pictures` reads them from every `ask` event on the task that carries no `refused` mark, in the order the messages attached, so a message about two tasks lands on both.
The exception is a steer's messages, which attach marked `refused` before the steer's checks.
Being attached keeps them about the task; it does not make their pictures eligible for the brief.
Only the steer's record on the task's lane clears the mark (`TaskCapture.acceptAsks`, in the transaction that writes the row, so a failed write leaves the mark), so a message whose steers were all refused never reaches the task.
Another tool attaching the same message never clears it, since those tools attach before their own checks.
The `tasks` query by key lists them by name and copy (`pictures`).

The helper that takes the task is briefed with them (`StudioBrief.briefPictures` in `studioBrief.ts`):
the task's own pictures,
then those of the work its brief carries forward - its basis,
the task it was discovered or escalated from,
the attempt it replaces - each picture once by digest.
Routing reads the same sources first, so that helper runs on a model that reads pictures (`docs/routing.md`, "Pictures").
The first `TURN_IMAGES_MAX`,
the most one model request carries,
ride the first turn as images,
split as a steer's are (`ridingAndMore`),
and every copy delivered into the task's folder is verified against the digest its message recorded;
the brief's pictures section,
right under the person's words,
names every copy by its path in the task’s `temp/handover/` folder on the computer running it,
says how many did not fit,
and counts a copy that is gone instead of sending its name as if it were there.
When a copy is gone, the section tells the helper to say so plainly and ask the person to send it again, rather than answer without it.
The brief's inbox row keeps the riding copies (`attachments-kept`), so a retried or re-presented first turn carries them again (`docs/inbox.md`, "Pictures ride the row by reference").
`spawn_helper` hands the action's selected message's pictures to the brief directly,
because the brief goes out before the message attaches to the new task;
the other messages its `ask_id` list names attach before the start reads the task's record,
so the brief carries their pictures too,
and a planned task reads them from its record whenever it starts,
after a relaunch too.
A spawn on a project that runs on Automatic starts through the queued start at once,
so that start carries the message's pictures and files too (`dispatchQueuedTask`'s `message`);
one that waits for room reads them from its record when it starts.
Supported text attachments and other attached files (non-text, >5 MB text, or non-UTF-8 text, up to 25 MB together) keep typed references to their kept copies (name, path, size and digest) on the ask, alongside the picture references in `images_json` (`kind: "text"` for text files in overflow, `kind: "file"` for kept copies under `<userData>/attachments/<message id>/`); non-picture files over 25 MB up to 1 GB (or files overflowing the 25 MB kept-file budget) stay on their computer with nothing copied at send and record `{ kind: "reference", name, path, bytes, sha256, computer, computerId }` on `images_json` and `keptFiles` through the same unified path for home and work computers alike.
A task reads those references from its asks,
its own card choices (`card_resolved` `keptFiles`),
its saved `"chose"` origin (`data.origin.keptFiles`,
when filed or started from a gm card choice or answer-closing choice so queued,
relaunched,
or retried starts still carry them),
and the same source tasks at dispatch;
an immediate spawn also receives the selected ask’s references before capture attaches it.
Pictures,
complete text files,
and kept attached files all go through the one verified hand-over writer (`deliverHandover` / `handOverFiles`) for both home and work computers,
with private file permissions and digest-qualified names;
referenced files (`kind: "reference"`) are never copied at send or brief time,
and instead the brief or steer (`referencedFilesLines`) names the computer,
path,
expected sha256,
and `heygm-files-axi get <computer>:<path>` (or local read on the same computer),
telling the helper to say so plainly and ask for the file again if the computer is out of reach or the file changed.
A remote computer that cannot receive handed files refuses the start or steer with the existing update request;
a missing or changed text copy refuses the start rather than supplying only its preview,
and a missing or changed kept attached file is reported plainly in the brief or steer so the helper asks for it again rather than answer without it.
No helper task is filed.
A `steer_helper` carries the pictures of every message its `ask_id` names,
in order and each once by digest (`AskCapture.actionPictures`),
with the GM's guidance,
kept on its row the same way,
so a set the person sent over several messages reaches the helper whole.
Only the pictures that ride are read for it; one whose saved copy is gone is left out, the next takes its place, and the row counts it as not arrived, a line a steer sent straight into a running turn carries too.
Every steer splits its pictures the brief's way (`ridingAndMore`,
then `handOverMore` in `pictureHandover.ts`):
the first `TURN_IMAGES_MAX` ride with the words,
and each one past them is delivered into the task's `temp/handover/` folder and named by its path at the end of the guidance - a `steer_helper`,
a reply under a helper's card,
a choice and a Helper tab line alike.
The split runs after every check of the steer, so a refused steer copies nothing; a computer that cannot receive the pictures past those that ride refuses it before its lane changes, checked again for a `files_from` steer once the source's files are prepared, since the task may have been placed meanwhile.
The row keeps the riding copies and the named paths, so a queued or retried steer carries every picture; the steer's record keeps them all.
A steer is recorded on the task's lane when it is accepted,
and holds the lane while its pictures past those that ride cross,
as a hand-over of files does (`docs/inbox.md`,
"A lane behind a hand-over of files"),
except a `steer_helper` to a task not yet placed for its start,
below,
whose brief delivers them instead.
A remote computer that cannot receive handed files refuses a steer with more than four pictures with the same update request, and nothing is sent; that same exception sends nothing to a computer, so it is not refused.
A `steer_helper` to a task that waits to start and whose start has not yet read the computer it runs on (its live entry, made just before that read) copies nothing past the riding count.
Its row says how many more there are and that the brief's pictures section names them, since the brief reads the pictures of every message attached without a `refused` mark and delivers them where it starts.
The steer decides this and records its row in one step, with nothing a start could run between them.
The GM's own copy of a message rides the first four and one line saying how many more came: starting or steering a helper from that message gives the helper every picture.
A reply under a helper's card already goes straight to that helper with its copies (`docs/card-threads.md`), and a reply under a GM card is a person message like any other.

## What capture does not do

No card renders a task id.
An open GM decision card does not light the rail: the strip counts working, idle and queued studio, never decisions.

## Notes moved from AGENTS.md

Moved verbatim from `AGENTS.md` on 2026-09-24; `docs/README.md` lists this page.

- Capture (task-system P1,
  design section 6,
  person decision D1 - "attach first";
  `docs/task-capture.md`):
  every `gm:converse` opens a `person_asks` row BEFORE the turn runs (`src/core/orchestrator/askCapture.ts` over `TaskService.capture.openAsk`);
  the GM's tools select the read message they address through `ask_id` (empty for unrelated operational work) and attach it to the task they act on (`attached_via = tool:<name>`),
  and `AskCapture.endTurn` files whatever is still loose - on the hinted task (the open card's task,
  or the turn's `taskId`),
  else as a standalone `question` task in Scratch (`host:fallback`;
  the share of these is the attribution metric).
  `emit_card` refuses `task_id` on a note unless it relays a review (an answer is the GM's own and names its tasks in `related`),
  a task-less decision files an open `decision` task keyed by its card id (a choice,
  Decline included,
  or close_card closes it;
  putting it away does not),
  and the operate tools file `operation` tasks through one helper.
  `[gm-op]` wakes open no ask.
  Never add a second ask writer,
  and never let a GM card with `task_id` count as the helper's card (`cardEmitter` in `studioSupervisor.ts` reads the emitter off the id:
  `card-gm-` vs `card-<taskId>-`).

Catalog changes, including project settings, file their operation once in the core dispatcher.
`appActionRecorded` attaches the action's selected ask to that operation; `filingOperations` does not wrap them.
Theme, panel arrangement and panel instructions (a `direction` scoped to the personal workspace) use `app_change`; removal stays in `personalize`.
