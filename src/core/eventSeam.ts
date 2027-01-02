import type { GmEvent } from "@shared/events";
import { feedLineFrom, feedRunOf } from "@shared/feed";
import type { CoreEventSink } from "./events";
import { type SharingService, studioMilestoneFor } from "./sharing/sharingService";
import type { ActivityStore } from "./storage/activityStore";
import type { StudioLiveText } from "./tasks/studioTranscript";
import type { TaskService } from "./tasks/taskService";

/**
 * The one event seam (docs/architecture.md, "feed lines only via the
 * `broadcastEvent` seam"): every event the app broadcasts passes here.
 * Feed-worthy lines are persisted (P10) so the feed survives restarts, then
 * the event reaches the renderer. Observe's live buffer rides the same seam,
 * so a session's in-flight turn is readable by any client without a second
 * stream; Observe and the work presentation attach once they exist, since
 * both are built after the agents they hear.
 */
export type EventSeam = {
  broadcastEvent: (event: GmEvent) => void;
  /**
   * The person's settled run whose line is Activity's newest, by id, or
   * null when the newest line is any other (docs/orchestrator-contract.md,
   * "Settled runs"): only that run's next step rewrites its line in place.
   */
  activityRun: () => string | null;
  /** The work presentation hears studio changes from here on. */
  attachPresentation: (hear: (event: GmEvent) => void) => void;
  /** Observe's live buffer hears every event from here on. */
  attachObserve: (observe: (event: GmEvent) => void) => void;
  /** The first launch hears each helper's start from here on (docs/first-launch.md). */
  attachFirstLaunch: (started: (taskId: string) => void) => void;
  /** The usage report hears every session's turns and tool runs from here on (docs/usage-report.md). */
  attachUsageReport: (hear: (event: GmEvent) => void) => void;
  /** A call hears every event while it is on (docs/live-voice.md); answers the unsubscribe. */
  listen: (hear: (event: GmEvent) => void) => () => void;
};

export function createEventSeam(options: {
  tasks: Pick<TaskService, "get" | "note">;
  activity: Pick<ActivityStore, "record" | "rewrite" | "withdraw">;
  sharing: Pick<SharingService, "record">;
  /** What each helper is writing now, for its Helper tab. */
  studioLive: Pick<StudioLiveText, "apply">;
  emit: CoreEventSink;
}): EventSeam {
  const { tasks, activity, sharing, studioLive, emit } = options;
  let observeEvent: (event: GmEvent) => void = () => {};
  let hearPresentation: (event: GmEvent) => void = () => {};
  let helperStarted: (taskId: string) => void = () => {};
  let hearUsageReport: (event: GmEvent) => void = () => {};
  const listeners = new Set<(event: GmEvent) => void>();
  // The run whose line is Activity's newest, with that line's row
  // (`feedRunOf`): the person's settled run on one setting
  // (docs/orchestrator-contract.md, "Settled runs"), or a copy's count of
  // what it sent so far (docs/devices.md, "How far the copy has gone"). Any
  // other line ends it, so a later step of the run rewrites its line in
  // place only while nothing else has entered Activity since.
  let runLine: { id: string; row: number } | null = null;
  const broadcastEvent = (event: GmEvent) => {
    // A feed line about a task is a row on that task's record (an earlier task's
    // rule 1): written there as news, and the feed reads it back as the
    // task's own line (docs/task-record.md, "What Activity holds").
    if (event.type === "gm_note" && event.taskId && tasks.get(event.taskId)) {
      tasks.note(event.taskId, event.text, {
        news: true,
        feed: true,
        data: { feedLine: true, ...(event.said ? { said: event.said } : {}) },
      });
      return;
    }
    // Studio changes only; streaming deltas must not scan the task table, and
    // a task write asks through its own change (`WorkPresentation`).
    hearPresentation(event);
    const line = feedLineFrom(event);
    const run = feedRunOf(event);
    if (run && runLine?.id === run.id) {
      if (run.withdrawn) {
        activity.withdraw(runLine.row);
        runLine = null;
      } else if (line) activity.rewrite(runLine.row, line);
    } else if (line) {
      // A task's own line already lives in task_events (P3: the feed is a
      // view over both tables); persisting it again would show it twice.
      const row = event.type === "task_event" ? null : activity.record(line);
      runLine = run && row !== null ? { id: run.id, row } : null;
    }
    // The studio half of the first-run funnel (docs/sharing.md): kept once each.
    const milestone = studioMilestoneFor(event);
    if (milestone) sharing.record(milestone);
    observeEvent(event);
    hearUsageReport(event);
    studioLive.apply(event);
    emit("gm:event", event);
    for (const hear of listeners) hear(event);
    // After the start reached every window, so its note follows the helper.
    if (event.type === "task_started") helperStarted(event.taskId);
  };
  return {
    broadcastEvent,
    activityRun: () => runLine?.id ?? null,
    attachPresentation: (hear) => {
      hearPresentation = hear;
    },
    attachObserve: (observe) => {
      observeEvent = observe;
    },
    attachFirstLaunch: (started) => {
      helperStarted = started;
    },
    attachUsageReport: (hear) => {
      hearUsageReport = hear;
    },
    listen: (hear) => {
      listeners.add(hear);
      return () => listeners.delete(hear);
    },
  };
}
