import { randomUUID } from "node:crypto";
import { capWithOverflow } from "../overflow";
import { namedModelDiffers, namedModelFor } from "./namedModel";
import type { SpentStarts } from "./spentStarts";
import { type StartSettle, startFailureReason } from "./startSettle";
import type { DispatchOptions, StudioStarts } from "./starts";
import type { StudioCore } from "./studioCore";

/**
 * Starts that run behind the GM's answer: a start the
 * GM asked for, and a record born active such as a review, whose
 * tool answers while classification, routing and the working copy go on;
 * and what waits for a task's start to run, such as a hand-over of files
 * (docs/inbox.md, "A lane behind a hand-over of files"). `StudioStarts`
 * dispatches each start and tells this one when a dispatch has run.
 */
export class StartsBehind {
  /** Starts running behind the GM's answer, until each has ended. */
  private readonly behind = new Map<string, Promise<void>>();
  /** Hand-overs waiting for a task's next start to run (`nextStart`). */
  private readonly awaitingStart = new Map<string, Array<() => void>>();

  constructor(
    private readonly core: StudioCore,
    private readonly settle: StartSettle,
    private readonly spent: SpentStarts,
    private readonly starts: Pick<StudioStarts, "dispatchQueuedTask">,
  ) {}

  /**
   * A start the GM asked for, run behind its answer: the
   * row is recorded and shows Starting at once, and the tool returns while
   * classification, routing and the working copy, which can take minutes on
   * another computer, go on. A wait for room shows on the task itself; a
   * failure reaches the GM as an [gm-op], and so does the model that
   * took a task the person named one for.
   */
  startBehind(
    taskId: string,
    options: Omit<DispatchOptions, "requested"> & {
      requested?: Omit<NonNullable<DispatchOptions["requested"]>, "behind">;
    } = {},
  ): Promise<void> {
    if (!this.core.options.tasks.starts.startAttemptOf(taskId))
      this.core.options.tasks.starts.beginStartAttempt(taskId);
    const attempt = randomUUID();
    const record = this.core.options.tasks.get(taskId);
    const audience = options.requested?.by === "person" ? "person" : "tool";
    // A backlog task is queued while it starts, so a quit leaves it for the
    // next launch's sweep; a failure puts it back in the backlog.
    const backlog = record?.status === "open" && record.startPolicy === "on-request";
    if (backlog) this.core.options.tasks.starts.queueForStart(taskId);
    return this.runBehind(taskId, () =>
      this.starts
        .dispatchQueuedTask(taskId, {
          ...options,
          requested: {
            by: "gm",
            ...options.requested,
            behind: true,
            ...(backlog ? { backlog: true } : {}),
          },
        })
        .then(async (failed) => {
          if (!record || this.core.disposed()) return;
          if (backlog && !failed) this.core.options.tasks.starts.keepOnRequest(taskId);
          await this.settle.settleStartAttempt(record, audience);
          // A failed start already told the GM (queued-start-failed).
          if (failed) return;
          // A wait the tile names, or a start, needs no word; any other wait
          // is told to the GM, whose answer no longer said it.
          const outcome = await this.settle.startOutcome(record.id, "It", audience);
          if (outcome.shown || this.core.disposed()) return;
          this.core.routeStudioEvent(
            record.id,
            {
              facts: {
                kind: "asked-start-waits",
                task: { id: record.id, title: record.title },
                words: outcome.text,
                attempt,
              },
            },
            "agent",
          );
        })
        .catch((caught: unknown) => {
          console.warn("[studio] a start behind the GM's answer failed:", caught);
        }),
    );
  }

  /**
   * The start of a task that runs behind the GM's answer, while it
   * runs: a message or a hand-over of files to the task waits for it.
   */
  startingBehind(taskId: string): Promise<void> | undefined {
    return this.behind.get(taskId);
  }

  private runBehind(taskId: string, start: () => Promise<void>): Promise<void> {
    const running = start();
    this.behind.set(taskId, running);
    void running.finally(() => {
      if (this.behind.get(taskId) === running) this.behind.delete(taskId);
      this.startRan(taskId);
    });
    return running;
  }

  /**
   * Resolves once a start of the task, the one running now or the next,
   * has run, whatever came of it: a hand-over of files to a task that has
   * not started waits on it.
   */
  nextStart(taskId: string): Promise<void> {
    return new Promise((resolve) => {
      this.awaitingStart.set(taskId, [...(this.awaitingStart.get(taskId) ?? []), resolve]);
    });
  }

  startRan(taskId: string): void {
    const waiting = this.awaitingStart.get(taskId);
    this.awaitingStart.delete(taskId);
    for (const resolve of waiting ?? []) resolve();
  }

  /**
   * A record born active whose start the GM's answer did not wait
   * for (a review). One that could not start stays open, waiting
   * for update_task start_now or a drop, and the GM hears so.
   */
  startTaskBehind(
    taskId: string,
    title: string,
    start: () => Promise<unknown>,
    /** The model the GM's words named; the review is routed on its own. */
    named?: string,
  ): Promise<void> {
    return this.runBehind(taskId, () =>
      start().then(
        (started) => {
          // A start that went back in line has started nothing yet.
          if ((started as { helper?: string } | undefined)?.helper === "queued") return;
          const took = this.core.options.tasks.get(taskId)?.model ?? null;
          const model =
            named && namedModelFor(named, took, this.core.options.router?.servedChoice(taskId));
          // Only a model other than the one named is news.
          if (!model || !namedModelDiffers(model)) return;
          this.core.routeStudioEvent(
            taskId,
            {
              facts: {
                kind: "queued-started",
                task: { id: taskId, title },
                model,
                asked: true,
              },
            },
            "agent",
          );
        },
        (caught: unknown) => {
          // A quit stopped it; it did not fail (`dispatchOnce`).
          if (this.core.disposed()) return;
          const reason = startFailureReason(caught);
          this.settle.settleOutsideStart(taskId, caught, true, false);
          if (this.spent.failed(taskId, caught)) return;
          const open = this.core.options.tasks.get(taskId)?.status === "open";
          this.core.routeStudioEvent(
            taskId,
            this.settle.failedWake(
              {
                task: { id: taskId, title },
                error: capWithOverflow(reason, "queue-start-failure"),
                asked: true,
                ...(open ? { open: true } : {}),
              },
              caught,
            ),
            "agent",
          );
        },
      ),
    );
  }
}
