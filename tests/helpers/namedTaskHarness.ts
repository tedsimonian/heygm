/**
 * The named-task wake as the studio watch wires it (`StudioWatch`), over the
 * real card service, task service and inbox on one database: the look reads
 * open cards past the regions the host draws, their authors' revisions, the
 * task record with its typed start moves and the inbox's once-names, and each wake is recorded on the author's lane the way
 * `StudioSteer.cardAuthorWake` records it - a helper's steer row with its
 * once-name (`enqueueSteerOnce`), the GM's wake (`enqueueWake`).
 * A test drives the clock, the cards and the tasks, then calls `look`.
 */

import type { CardService } from "../../src/core/orchestrator/cardService";
import { NamedTaskWakes } from "../../src/core/orchestrator/namedTaskWakes";
import { authorWrittenBody, SettleFacts } from "../../src/core/orchestrator/settleCardFacts";
import type { StudioSupervisorOptions } from "../../src/core/orchestrator/studioSupervisorOptions";
import type { TypedWake } from "../../src/core/orchestrator/wakes";
import type { EmittedCardInput } from "../../src/core/session/tools";
import { GM_RECIPIENT, InboxStore } from "../../src/core/storage/inboxStore";
import { seedTask } from "../../src/core/tasks/seedTask";
import type { TaskService } from "../../src/core/tasks/taskService";
import { setup } from "./cardServiceHarness";

export type HeardWake = { lane: string; wake: TypedWake & { once: string } };

export function namedTaskHarness(start = 1_000) {
  let clock = start;
  const now = () => clock;
  const base = setup(undefined, now);
  const inbox = new InboxStore(base.db, { now });
  // A merge card carries the follow-up rows the host draws from the record, as in the app.
  const settle = new SettleFacts(
    { tasks: base.tasks, repos: { get: () => undefined } } as unknown as StudioSupervisorOptions,
    { now, taskDelivery: () => "direct-pr", reviewOpen: () => false },
  );
  const cards: CardService = base.make(undefined, undefined, {
    followupNotice: (taskId) => settle.followupNotice(taskId),
  });
  const heard: HeardWake[] = [];
  const wakes = new NamedTaskWakes({
    openCards: () => cards.values(),
    writtenBody: (card) => authorWrittenBody(card.body),
    revisedAt: (card) => cards.authorRevisedAt(card),
    tasksById: (ids) => base.tasks.getMany(ids),
    tasksByKey: (keys) => base.tasks.getManyByKey(keys),
    startMoves: (taskId, after) => base.tasks.startMoves(taskId, after),
    woken: (ref, once) => inbox.woken(ref, once),
    wake: (to, wake, ref) => {
      if (to.lane === "helper") inbox.enqueueSteerOnce(to.taskId, wake);
      else inbox.enqueueWake(GM_RECIPIENT, wake, "agent", ref);
      heard.push({ lane: to.lane === "helper" ? to.taskId : GM_RECIPIENT, wake });
    },
  });
  return {
    ...base,
    inbox,
    cards,
    heard,
    look: (changed?: readonly string[]) => wakes.look(changed),
    /** Move the clock on, as the next thing that happens happens later. */
    tick: (ms = 1_000) => {
      clock += ms;
      return clock;
    },
    now,
    emit: (taskId: string, input: EmittedCardInput) =>
      cards.emitHelperCard(taskId, input, "Helper", "model"),
  };
}

/** A started helper task, a task that waits for the person's Start, and their keys. */
export function seedAuthorAndNamed(tasks: TaskService) {
  const author = seedTask(tasks, {
    id: "guidance",
    title: "Draft design guidance for PR #2043's contributor",
    status: "running",
  });
  const named = seedTask(tasks, {
    id: "follow-up",
    title: "Build the design guidance the contributor asked for",
    status: "queued",
  });
  const basis = seedTask(tasks, {
    id: "basis",
    title: "Land the card layout the guidance builds on",
    status: "running",
  });
  return { author, named, basis };
}
