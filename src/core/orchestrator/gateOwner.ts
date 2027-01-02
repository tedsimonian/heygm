import { formatDateTime } from "@shared/i18n/format";
import { seatTool } from "../axi/appToolWords";
import type { TaskRecord } from "../storage/taskRecords";
import { taskHolds } from "../tasks/taskHolds";
import { levelGateEnd } from "./intake";
import { gateOwner } from "./waitOwner";

/**
 * Whose a task's gate is, for a refusal served to the GM
 * (a plan, "close refusals name the GM's own way"): a
 * question reaches the person only when the person owns the wait. A
 * helper's declared wait on the person (`personWait`) or a parked
 * decision (`person`) is theirs; a time, an app update, a running job's
 * check-back and an allowance reset on open work each ends by itself, so the
 * refusal names that owner and the GM's way instead of the person's
 * decision.
 * Undefined when no gate holds the task, or a parked decision whose card no
 * longer holds the person's turn (`kept`, as `WaitOwners` reads it).
 */
export function gateOwnerWords(
  record: Pick<TaskRecord, "gate" | "status" | "delivery">,
  kept: (cardId: string) => boolean,
  reading = taskHolds(record, "close"),
): { owner: "person" | "other"; text: string } | undefined {
  const { gate, personWait, holds, decision, allowance } = reading;
  const owner = holds[0]?.endedBy === "person" ? "person" : "other";
  // i18n-exempt: served to the GM inside a close's refusal, never shown to a person
  if (personWait)
    return {
      owner,
      text: `its helper's last report waits on the user's decision. If the record or the user's earlier answers already settle what it asks, give its helper that answer with ${seatTool("steer_helper")}, which ends the wait; only a question the user alone can answer goes to them on a card.`,
    };
  if (!gate) return undefined;
  // A parked decision is the person's only while its card still holds their
  // turn, read as the next-move check and the ladder read it (`gateOwner`).
  if (decision)
    return !decision.ref || kept(decision.ref)
      ? // i18n-exempt: served to the GM inside a close's refusal, never shown to a person
        { owner, text: "it still waits on the user's decision." }
      : undefined;
  // i18n-exempt: served to the GM inside a close's refusal, never shown to a person
  const after =
    record.status === "open"
      ? "it starts by itself then, so leave it waiting."
      : "its helper goes on by itself then, so leave it waiting and close it once that turn reports.";
  // i18n-exempt: served to the GM inside a close's refusal, never shown to a person
  const nobody = "The user owns no part of this wait";
  if (allowance) {
    // i18n-exempt: served to the GM inside a close's refusal, never shown to a person
    const end = gate.ref?.startsWith("bucket:")
      ? `a ${gate.ref.slice(7)} model ${levelGateEnd(gate, "has allowance again")}`
      : `${gate.ref ? `${gate.ref}'s` : "the plan's"} allowance resets`;
    // i18n-exempt: served to the GM inside a close's refusal, never shown to a person
    return { owner, text: `it waits until ${end}. ${nobody}: ${after}` };
  }
  const at = gate.until !== undefined ? formatDateTime(gate.until) : undefined;
  const back = record.delivery?.checkBack;
  // i18n-exempt: served to the GM inside a close's refusal, never shown to a person
  if (back && back.until === gate.until)
    return {
      owner,
      text: `its helper looks at its running job again${at ? ` at ${at}` : ""}, waiting for ${back.waitingFor}. ${nobody}: the job's end or that time wakes its helper, so wait for its report, then close it.`,
    };
  if (gate.update) {
    // i18n-exempt: served to the GM inside a close's refusal, never shown to a person
    const where =
      gate.update.device === null ? "the computer the GM lives on" : "the computer it runs on";
    // i18n-exempt: served to the GM inside a close's refusal, never shown to a person
    const version = gate.update.version ? ` to ${gate.update.version} or later` : "";
    // i18n-exempt: served to the GM inside a close's refusal, never shown to a person
    return {
      owner,
      text: `it waits until HeyGM is updated on ${where}${version}${at ? `, or until ${at}` : ""}. ${nobody}: ${after}`,
    };
  }
  const reason = gate.reason?.trim();
  // i18n-exempt: served to the GM inside a close's refusal, never shown to a person
  return {
    owner,
    text: `it is held${at ? ` until ${at}` : ""}${reason ? ` (${reason})` : ""}. ${nobody}: ${after}`,
  };
}
