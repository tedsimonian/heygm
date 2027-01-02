import { formatServedLocalTime } from "../prompts/timeZone";
import type { TaskRecord } from "../storage/taskRecords";
import { liveGates } from "./taskHolds";

/**
 * A time the GM set on a task, in the words its own reads serve
 * (#1162): an unstarted task's `start_after` `at_time`, or a started task's
 * `update_task` `hold`, in the person's time zone with the reason it was
 * given. The screens' queue line names only when the wait began, so without
 * these words the GM could not check the time it set against the
 * time it meant. A helper's check-back is its own timed wait, which
 * `studio_status` names as `checkBack`, and a wait for an outside event has no
 * time, so neither is one.
 */
export function servedHoldWords(
  record: Pick<TaskRecord, "status" | "gate" | "delivery">,
  zone?: string,
): string | undefined {
  const gate = liveGates(record).continuation;
  if (!gate || gate.until === undefined) return undefined;
  if (record.status !== "open" && record.status !== "active") return undefined;
  if (record.status === "active" && record.delivery?.checkBack?.until === gate.until)
    return undefined;
  const reason = gate.reason?.trim();
  // i18n-exempt: served only to the GM's and helpers' models, which read English
  return `${record.status === "open" ? "starts" : "held until"} ${formatServedLocalTime(gate.until, zone)}${reason ? `: ${reason}` : ""}`;
}
