import { formatList } from "@shared/i18n/format";
import * as m from "@shared/i18n/messages.generated";
import { lineWords } from "@shared/jobQuest";
import type { TaskStatus, TaskStatusReading } from "@shared/taskPresentation";
import type { TaskDetail, TaskView } from "@shared/tasks";

/** How a job goes, in the words its pop-up says it in. */
const STATE: Record<TaskStatus, () => string> = {
  backlog: m.gameStateNotYet,
  queued: m.studioRestTurn,
  starting: m.studioRestStarting,
  working: m.shellWorkWorking,
  idle: m.shellWorkResting,
  interrupted: m.studioRestMidway,
  waiting: m.shellWorkNeedsYou,
  done: m.gameStateDone,
  dropped: m.feedStopped,
};
export const restState = (mark: TaskStatus): string => STATE[mark]();

/** The keys of the jobs this one waits for. */
export const restWaits = (task: Pick<TaskView, "waits" | "blockedBy">): readonly string[] =>
  task.waits?.filter((wait) => wait.kind === "dependency").flatMap((wait) => wait.taskKeys ?? []) ??
  task.blockedBy ??
  [];

/** The jobs it waits for by their titles, as one line. */
export function waitsLine(task: Pick<TaskView, "status">, titles: readonly string[]): string {
  const jobs = formatList(titles);
  return task.status === "open" ? m.studioRestAfter({ jobs }) : m.studioRestWaitsFor({ jobs });
}

/**
 * The newest word about the work itself: what the helper told, or what its
 * computer waits for (docs/macos-privacy.md). Never the checks' own lines,
 * which name a pull request by number.
 */
const helperWord = (task: Pick<TaskDetail, "activityLog">) =>
  task.activityLog
    .flatMap((row) => [row, ...(row.folded ?? [])])
    .filter((line) => (line.kind === "progress" || line.kind === "report") && !line.said)
    .sort((a, b) => b.at - a.at)[0];

/**
 * The one line under the job's title: what it asks of the person, what its
 * computer or its wait says, or the newest word about it. Undefined while
 * the record is read, null when there is nothing to say.
 */
export function restLine(
  task: TaskView,
  reading: TaskStatusReading,
  detail: TaskDetail | null | undefined,
): string | null | undefined {
  const { mark, reason } = reading;
  if (mark === "waiting") {
    const card = detail?.cards?.find(({ id }) => id === task.waitingCardId);
    return card?.title ?? (task.requiredAction && reason ? reason : m.studioRestAsks());
  }
  if (mark === "done" && task.closedReason === "merged") return m.jobAdded();
  // A computer still being reached says so for a moment; one out of reach is why the job stands still.
  const reach = task.place?.reach ?? "in-reach";
  const away = !["in-reach", "connecting", "reconnecting"].includes(reach);
  if (task.status === "open" || reading.wait || away || task.backlogSince !== undefined)
    return task.studioFiling?.verdict ?? (reason || null);
  if (detail === undefined) return undefined;
  const word = detail && helperWord(detail);
  return word ? lineWords(word) : null;
}
