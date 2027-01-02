import type { StudioApproval } from "@shared/approvalMode";
import type { startHomeStudioRecords } from "../tasks/homeStudioRecords";
import type { TaskService } from "../tasks/taskService";
import { ActionGate, type ActionGateOptions } from "./actionGateService";
import { trustedPlaces } from "./trustedPlaces";

/**
 * The home's action gate over its task record, every helper call outside
 * its first-step pass under a mode other than Full access (docs/action-gate.md).
 */
export function actionGateAtHome(
  tasks: TaskService,
  approval: (machineId: string) => StudioApproval,
  studioRecords: ReturnType<typeof startHomeStudioRecords>,
  models: ActionGateOptions["models"],
): ActionGate {
  return new ActionGate({
    task: (taskId) => tasks.get(taskId),
    approval,
    grant: (taskId, key) => tasks.gateAllowances.find(taskId, key),
    spendGrant: (taskId, card, key) => tasks.gateAllowances.spend(taskId, card, key),
    transcript: (record) =>
      studioRecords.studioTranscripts.of(record, tasks.timeline(record.id), false).lines,
    trusted: (record) => trustedPlaces(record.repoDir),
    models,
    record: (taskId, verdict, text) => tasks.noteActionVerdict(taskId, verdict, text),
  });
}
