import { randomUUID } from "node:crypto";
import { said } from "@shared/i18n/said";
import { TASK_CARD_VIA } from "@shared/provenance";
import { assignedToGm } from "@shared/routingPolicy";
import type { BacklogStart } from "@shared/taskQueue";
import type { TaskRecord } from "../storage/taskRecords";
import { liveGate } from "../tasks/taskHolds";
import { isBuildRowShape } from "./buildRows";
import { handToGm } from "./gmHandoff";
import { servedTaskTitle, withReaderDataReminder } from "./readerData";
import type { StartSettle } from "./startSettle";
import type { StudioStarts } from "./starts";
import type { StudioCore } from "./studioCore";
import { withDeliverable, workShape } from "./workShape";

/**
 * Starting a task on request (docs/task-graph.md, "Tools"): the
 * GM's update_task start_now, the person's Start, and dropped work
 * started again as a fresh record.
 */
export class RequestedStarts {
  constructor(
    private readonly core: StudioCore,
    private readonly settle: StartSettle,
    /** `StudioStarts.personStarts`, which a person's start this accepts adds to. */
    private readonly personStarts: Set<string>,
    /**
     * Every start this makes goes in through `StudioStarts`, a start again's
     * start_now included, so each one passes the door any other caller uses.
     */
    private readonly starts: Pick<
      StudioStarts,
      "dispatchQueuedTask" | "startBehind" | "startQueuedNow"
    >,
  ) {}

  /**
   * update_task start_now: a queued row starts on the GM's word,
   * past the reasoning re-ask (the one operation the retired wait card's
   * button carried; cards/tasks/agents P0, WI-3), or on the person's Start
   * in the task record (`start-task`). A refusal is text; the person's
   * leaves out the tool's way around it. `from` marks the person's click on
   * the task card, which the history records as his. The GM reads
   * a reader's follow-up's title marked in every answer, a refusal or a
   * start from the backlog included, with the reminder after it
   * (`servedTaskTitle`); the person reads it as written.
   */
  async startQueuedNow(
    taskRef: string,
    options: {
      audience?: "tool" | "person";
      from?: typeof TASK_CARD_VIA;
      panel?: string;
      /** The person's Start that skips the GM's directions. */
      direct?: boolean;
      /** The GM starts it because a message of the person's asked. */
      personAsked?: boolean;
      /** What the GM's start from a studio stop rested on (`HostOps.startFromBacklog`). */
      basis?: BacklogStart;
    } = {},
  ): Promise<string> {
    const audience = options.audience ?? "tool";
    const record = this.core.intake.resolveTaskRef(taskRef, "task");
    const title =
      audience === "tool"
        ? servedTaskTitle(record, this.core.options.tasks.graph, "line")
        : record.title;
    const text = await this.startQueued(record, `${record.key || record.id} "${title}"`, {
      ...options,
      audience,
    });
    return audience === "tool" ? withReaderDataReminder(text) : text;
  }

  private async startQueued(
    record: TaskRecord,
    handle: string,
    options: Omit<NonNullable<Parameters<RequestedStarts["startQueuedNow"]>[1]>, "audience"> & {
      audience: "tool" | "person";
    },
  ): Promise<string> {
    const audience = options.audience;
    let { from, panel } = options;
    const refused = this.core.hostOps.startRefusal(record, audience, handle);
    if (refused) return refused;
    if (record.status === "active" && record.backlogSince != null) {
      return this.core.hostOps.startFromBacklog(
        record,
        audience === "person" ? "person" : "gm",
        from,
        panel,
        handle,
        audience === "person" ? undefined : options.basis,
      );
    }
    if (this.core.hostOps.startsUnsaved(record))
      return this.core.hostOps.startUnsaved(record, handle);
    // A task assigned to the GM is handed to it at once: its Start
    // asks the GM to do the work itself, so no directions turn waits
    // in between and no helper begins.
    if (assignedToGm(record)) {
      this.core.hostOps.pendingStarts.delete(record.id);
      const by = audience === "person" ? "person" : "gm";
      return handToGm(this.core, record, { by, from, panel }, handle);
    }
    // The person's Start waits for the GM, so his standing directions apply first;
    // its start_now finishes that press, or gives the ready sweep's pending start its go.
    const pending = this.core.hostOps.pendingStarts.get(record.id);
    if (pending) {
      this.core.hostOps.pendingStarts.delete(record.id);
      from = pending.from;
      panel = pending.panel;
    } else if (
      audience === "person" &&
      !options.direct &&
      this.core.hostOps.askGmFirst(record, from, panel)
    ) {
      return `${handle} is starting. Your GM applies your standing directions first.`;
    }
    const asPerson = audience === "person" || (pending !== undefined && !pending.ready);
    // A refused or deferred start above changes nothing.
    if (asPerson || options.personAsked) this.personStarts.add(record.id);
    // Publish before classification and routing, so both surfaces leave
    // Backlog while that work is still going. A known refusal above never
    // publishes. startOnRequest may already hold `starting`; this is the
    // shared board's copy of that attempt.
    if (!this.core.options.tasks.starts.startAttemptOf(record.id))
      this.core.options.tasks.starts.beginStartAttempt(record.id);
    if (liveGate(record))
      this.core.options.tasks.placement.setGate(
        record.id,
        null,
        said("recordStatusStartedOnRequest"),
      );
    // The GM's answer waits for nothing more: the task shows
    // Starting, and then its wait or its helper, on its tile; a wait the
    // tile does not name reaches the GM as an [gm-op].
    if (audience === "tool" && !record.shape?.program) {
      void this.starts.startBehind(record.id, {
        ignoreAsk: true,
        requested: {
          by: asPerson ? "person" : "gm",
          ...(from ? { from } : {}),
          ...(panel ? { panel } : {}),
        },
      });
      return `${handle} is starting. Its tile shows any wait, such as for room on its computer; you hear an [gm-op] if it cannot start or waits for something its tile does not name.`;
    }
    await this.starts.dispatchQueuedTask(record.id, {
      ignoreAsk: true,
      requested: {
        by: asPerson ? "person" : "gm",
        ...(from ? { from } : {}),
        ...(panel ? { panel } : {}),
      },
    });
    // A program stays open while the runner holds it; its first run is recorded on its timeline.
    const program = this.core.options.tasks.get(record.id);
    if (program?.shape?.program) {
      if (this.core.options.tasks.starts.startAttemptOf(record.id))
        this.core.options.tasks.starts.clearStartAttempt(record.id);
      return this.core.options.tasks.starts.programStarted(record.id)
        ? `Started ${handle}.`
        : `${handle} could not start.`;
    }
    await this.settle.settleStartAttempt(record, asPerson ? "person" : "tool");
    return (await this.settle.startOutcome(record.id, handle, audience)).text;
  }

  /** Person-requested dropped work starts as a fresh record, never an escalation. */
  startAgain(
    taskRef: string,
    audience: "tool" | "person" = "tool",
    panel?: string,
    // A message of the person's asked for it, as `startQueuedNow`'s.
    personAsked = false,
  ): { ok: false; text: string } | { ok: true; task: TaskRecord; started: Promise<string> } {
    const old = this.core.intake.resolveTaskRef(taskRef, "task");
    const refusal = this.core.options.tasks.starts.startAgainRefusal(old.id);
    if (refusal) return { ok: false, text: refusal };
    // Only declarations carry over: dispatch stamps, chosen accounts/models,
    // escalation floors and delivery outcomes all belong to the old attempt.
    const { kind: _oldKind, ...oldAsk } = old.shape ?? { kind: "unclear" };
    const shape = workShape(this.core.options.tasks, {
      ...oldAsk,
      ...(old.shape?.kind_source === "gm:declared" && old.shape.kind !== "review"
        ? { kind: old.shape.kind }
        : {}),
    });
    if (old.shape?.policies) shape.policies = { ...old.shape.policies, revision: 0 };
    // An offer row's kind and typed result are its offer's, which the
    // person's pick filed and no ask restates.
    if (isBuildRowShape(old.shape)) {
      shape.kind = old.shape.kind;
      shape.kind_source = old.shape.kind_source;
      if (old.shape.deliverable) shape.deliverable = old.shape.deliverable;
      if (old.shape.result_schema) shape.result_schema = old.shape.result_schema;
    }
    const fresh = this.core.options.tasks.starts.startAgain(old.id, {
      id: randomUUID().slice(0, 8),
      shape: old.intent ? withDeliverable(shape, old.intent) : shape,
      actor: audience === "tool" ? "gm" : "person",
      ...(audience === "person" ? { via: TASK_CARD_VIA } : {}),
      ...(panel ? { panel } : {}),
    });
    this.core.hostOps.starting.add(fresh.id);
    const started = this.core.settling.closing
      .finishWorkspaceRetirement(old.id)
      .then(() =>
        this.starts.startQueuedNow(fresh.id, {
          audience,
          ...(personAsked ? { personAsked } : {}),
        }),
      )
      .finally(() => this.core.hostOps.starting.delete(fresh.id));
    return { ok: true, task: fresh, started };
  }
}
