import { type CenterNode, staffedWaits } from "@shared/dependencyVisual";
import type { GmEvent } from "@shared/events";
import type { Slot } from "@shared/modelSlots";
import { nowGroupOf } from "@shared/nowPanel";
import type { TaskBoard, TaskView } from "@shared/tasks";
import { type LeaveMode, StudioRoster, type StudioStatus, type StudioWait } from "./roster";

// Side channel from the store's event stream to the studio, as a module ref
// rather than Zustand state (the emoteSignal pattern). The shell feeds the
// one shared roster as commands and the stage paints whatever it holds.
//
// Everything it needs reaches the renderer on the task stream: a helper is
// a `work` task while it is `active`, working while its host-derived posture
// is active and idle otherwise (the split `studioCounts()` makes in the core);
// its close says whether it comes home (done) or is put away (dropped).

let shared: StudioRoster | null = null;

/** The one studio the home view paints. */
export function studioRoster(): StudioRoster {
  shared ??= new StudioRoster();
  return shared;
}

/** How many helpers are working now, on every computer: the ambient music's studio level. */
export function workingStudio(): number {
  const roster = studioRoster();
  return roster.present().filter((id) => roster.statusOf(id) === "working").length;
}

export function studioStatusOf(activity: TaskView["activity"]): StudioStatus {
  return activity === "starting" || activity === "running" ? "working" : "idle";
}

/**
 * Its working is a background wait: the host's checks watch, or
 * local work it left running - a host job, a heavy run, the Claude client's
 * background list.
 */
export function studioWaitOf(posture: TaskView["workPosture"]): StudioWait {
  if (posture?.state !== "active") return null;
  if (posture.reason === "checks" && posture.batch)
    return posture.batch === "in-batch" ? "batch-running" : "batch";
  return posture.reason === "checks" || posture.reason === "job" ? posture.reason : null;
}

function centerNode(task: TaskView): CenterNode {
  return {
    id: task.id,
    key: task.key,
    blockedBy: task.blockedBy,
    deviceId: task.executionDeviceId ?? null,
    idleDependency: task.workPosture?.state === "idle" && task.workPosture.reason === "dependency",
    staffed: task.kind === "work" && task.status === "active",
  };
}

/**
 * The studio the Tasks panel lists under Waiting on you, a put-aside card
 * included: the one fact that pops a cartridge out of its slot.
 */
function applyPersonWaits(model: StudioRoster, tasks: readonly TaskView[]): void {
  model.setPersonWaits(
    tasks
      .filter((task) => task.kind === "work" && task.status === "active")
      .filter((task) => nowGroupOf(task) === "waiting")
      .map((task) => task.id),
  );
}

/** What the sequenced board says between helpers: who waits on whom, and who waits on the person. */
export function applyStudioDependencies(model: StudioRoster, tasks: readonly TaskView[]): void {
  model.setWaits(staffedWaits(tasks.map(centerNode)));
  applyPersonWaits(model, tasks);
}

/**
 * The board sequence each helper on the ring was last seen active at, by
 * orbit: its `task_changed`, or the board that seeded it. A board at or past
 * that sequence that no longer lists it as active work is the record's own
 * word that it is gone (`reconcileStudio`); an older board is not.
 */
const activeSince = new WeakMap<StudioRoster, Map<string, number>>();

function seenActive(model: StudioRoster): Map<string, number> {
  let seen = activeSince.get(model);
  if (!seen) {
    seen = new Map();
    activeSince.set(model, seen);
  }
  return seen;
}

/**
 * The ring holds only studio the sequenced board still lists. A
 * record can go with no close of its own - a start that failed before its
 * helper ran erases the task it was born with - and the stream says
 * nothing then, so the board the Tasks panel and the phone read is the
 * roster's last word: a helper it no longer lists as active work drifts
 * away, once the board has caught up with the change that sent it out.
 */
export function reconcileStudio(
  model: StudioRoster,
  board: Pick<TaskBoard, "seq" | "tasks">,
  now: number,
): void {
  const seen = seenActive(model);
  const listed = new Set(board.tasks.filter(inOrbit).map((task) => task.id));
  for (const id of listed) seen.set(id, Math.max(seen.get(id) ?? board.seq, board.seq));
  for (const id of model.present()) {
    if (listed.has(id)) continue;
    const since = seen.get(id);
    if (since !== undefined && since > board.seq) continue;
    seen.delete(id);
    model.leave(id, "away", now);
  }
}

function inOrbit(task: Pick<TaskView, "kind" | "status">): boolean {
  return task.kind === "work" && task.status === "active";
}

function leaveModeOf(status: TaskView["status"]): LeaveMode {
  return status === "done" ? "home" : "away";
}

/**
 * A helper whose task is active work takes the look its record says,
 * whether it is new, already on the ring (a board read again after a
 * reconnect), or on its way out (it arrives anew). `tier` undefined says
 * nothing new about its slot; null says it never routed.
 */
function place(
  model: StudioRoster,
  id: string,
  status: StudioStatus,
  wait: StudioWait,
  tier: Slot | null | undefined,
  now: number,
  settled: boolean,
): void {
  model.spawn(id, status, now, settled, tier ?? undefined, wait);
  model.setStatus(id, status);
  model.setWait(id, wait);
  if (tier !== undefined) model.setTier(id, tier ?? undefined);
}

/** Apply one fleet event to the roster. Every command is idempotent. */
export function applyStudioEvent(model: StudioRoster, event: GmEvent, now: number): void {
  switch (event.type) {
    case "task_started":
      model.spawn(event.taskId, "working", now);
      return;
    case "task_changed":
      if (event.kind !== "work") return;
      if (event.projectId !== undefined) model.setProject(event.taskId, event.projectId);
      if (event.executionDeviceId !== undefined)
        model.setPlacement(event.taskId, event.executionDeviceId);
      // A review is a host-shaped child of the builder. Its task's lifetime
      // owns the cue, regardless of whether its helper is running or idle.
      model.setReview(event.taskId, event.status === "active" ? (event.reviewOf ?? null) : null);
      if (event.status === "active") {
        seenActive(model).set(event.taskId, event.seq);
        const status = event.workPosture
          ? event.workPosture.state === "active"
            ? "working"
            : "idle"
          : studioStatusOf(event.activity);
        // The served slot rides the change (absent says nothing new, null
        // says it never routed): the helper's solid follows it.
        place(model, event.taskId, status, studioWaitOf(event.workPosture), event.tier, now, false);
      } else {
        seenActive(model).delete(event.taskId);
        model.leave(event.taskId, leaveModeOf(event.status), now);
      }
      return;
    case "task_report":
      model.signal(event.taskId);
      return;
    case "task_event":
      // Something sent reached the helper - words entering its turn, a
      // stop, a close, an edit - as the core announces it, never
      // when a message is only recorded.
      if (event.reached) model.signal(event.taskId);
      return;
    case "turn_failed":
      if (event.helper) model.nudge(event.taskId, now);
      return;
    default:
      return;
  }
}

/**
 * The roster at boot: every helper already out is placed on its slot,
 * settled. Restart is not a spawn - no re-emission theatre for work that
 * was already there.
 */
export function seedStudio(model: StudioRoster, tasks: readonly TaskView[], now: number): void {
  for (const task of tasks) {
    if (task.kind !== "work" || task.status !== "active") continue;
    if (task.executionDeviceId !== undefined) model.setPlacement(task.id, task.executionDeviceId);
    place(
      model,
      task.id,
      task.workPosture
        ? task.workPosture.state === "active"
          ? "working"
          : "idle"
        : studioStatusOf(task.activity),
      studioWaitOf(task.workPosture),
      task.tier,
      now,
      true,
    );
  }
  for (const task of tasks) {
    if (task.kind === "work" && task.status === "active" && task.reviewOf)
      model.setReview(task.id, task.reviewOf);
  }
  applyStudioDependencies(model, tasks);
}
