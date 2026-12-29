import { randomBytes } from "node:crypto";
import { appTool } from "../axi/appToolWords";
import { crewmateJobEndWake } from "../jobs/jobManager";
import type { TypedWake } from "../orchestrator/wakes";

/** How long the crewmate's call waits before the work goes on without it. */
export const VERSION_WAIT_MS = 20_000;

type Run<T> = { head: string; abort: AbortController; done: Promise<T>; told: boolean };

/**
 * Work of the app on the version a task offers, one run for each task: its
 * merge card waits a short while, and a longer run goes on without the
 * crewmate and wakes it as a finished job does. A newer version stops the
 * run of the one before.
 */
export class VersionRuns<T> {
  private readonly runs = new Map<string, Run<T>>();

  constructor(
    private readonly host: {
      /** What the crewmate's wake calls this work. */
      name: string;
      /** How a finished run reads in that wake. */
      ended: (result: T) => { failed: boolean; words: string };
      steer?: ((taskId: string, wake: TypedWake) => void) | undefined;
      now: () => number;
      waitMs?: number | undefined;
    },
  ) {}

  running(taskId: string): boolean {
    return this.runs.has(taskId);
  }

  stop(taskId: string): void {
    this.runs.get(taskId)?.abort.abort();
  }

  dispose(): void {
    for (const run of this.runs.values()) run.abort.abort();
  }

  /**
   * The result at `head`, or undefined while the run goes on without the
   * crewmate, which hears its end. `whole` waits to the end instead.
   */
  async result(
    taskId: string,
    head: string,
    work: (signal: AbortSignal) => Promise<T>,
    { whole = false } = {},
  ): Promise<T | undefined> {
    let run = this.runs.get(taskId);
    if (run && run.head !== head) {
      run.abort.abort();
      await run.done.catch(() => {});
      run = undefined;
    }
    run ??= this.start(taskId, head, work);
    if (whole) return run.done;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const waited = new Promise<undefined>((resolve) => {
      timer = setTimeout(() => resolve(undefined), this.host.waitMs ?? VERSION_WAIT_MS);
    });
    try {
      const result = await Promise.race([run.done, waited]);
      if (result === undefined) run.told = true;
      return result;
    } finally {
      clearTimeout(timer);
    }
  }

  private start(taskId: string, head: string, work: (signal: AbortSignal) => Promise<T>): Run<T> {
    const abort = new AbortController();
    const startedAt = this.host.now();
    const run: Run<T> = { head, abort, told: false, done: work(abort.signal) };
    this.runs.set(taskId, run);
    const ended = (exitCode: number, words: string) => {
      if (this.runs.get(taskId) === run) this.runs.delete(taskId);
      if (!run.told || abort.signal.aborted) return;
      this.host.steer?.(
        taskId,
        crewmateJobEndWake({
          jobId: randomBytes(4).toString("hex"),
          ownerId: taskId,
          command: this.host.name,
          exitCode,
          durationMs: this.host.now() - startedAt,
          // i18n-exempt: served to the crewmate in its wake
          tail: `${words} Call ${appTool("show_merge_card")} again.`,
        }),
      );
    };
    void run.done.then(
      (result) => {
        const { failed, words } = this.host.ended(result);
        ended(failed ? 1 : 0, words);
      },
      (caught) => ended(1, caught instanceof Error ? caught.message : String(caught)),
    );
    return run;
  }
}
