import type { GmEvent } from "@shared/events";
import { tellGmJobEnd } from "../bootRecovery";
import { type JobExit, JobManager } from "../jobs/jobManager";
import { shellGroupsOf } from "../placed/shellGroups";
import { JobEnds, type Told } from "../session/conversationRules";
import type { AppDatabase } from "../storage/db";
import { JobStore } from "../storage/jobStore";
import type { TaskService } from "../tasks/taskService";
import type { GmAgent } from "./gmAgent";
import type { StudioSupervisor } from "./studioSupervisor";

/**
 * The home's background jobs (R2): each end is told once (`JobEnds`), and
 * kept on its row until `attachOwners` names who hears it.
 */
export function startHomeJobs({
  db,
  tasks,
  now,
  onChange,
}: {
  db: AppDatabase;
  tasks: TaskService;
  now: () => number;
  onChange: () => void;
}) {
  let tellJobEnd: (end: JobExit) => Told = () => "later";
  const jobRows = new JobStore(db);
  const jobEnds = new JobEnds({
    store: jobRows,
    tell: (end) => tellJobEnd(end),
    now,
    log: (line) => console.warn(`[jobs] ${line}`),
  });
  const shellGroups = shellGroupsOf(tasks);
  const jobs = new JobManager({
    rows: jobRows,
    onExit: (exit) => jobEnds.exited(exit),
    now,
    onChange,
    shellGroups,
  });
  return {
    jobs,
    jobEnds,
    shellGroups,
    /** R2 wakes: the agent through its inbox (origin the `agent` stamp), a helper's next turn. */
    attachOwners({
      gm,
      supervisor,
      broadcastEvent,
    }: {
      gm: Pick<GmAgent, "notifyOp">;
      supervisor: Pick<StudioSupervisor, "watch">;
      broadcastEvent: (event: GmEvent) => void;
    }): void {
      tellJobEnd = (end) =>
        end.ownerId === "gm"
          ? tellGmJobEnd(end, {
              note: broadcastEvent,
              wake: (wake) => gm.notifyOp(wake, "agent"),
              taskTitle: (id) => tasks.get(id)?.title,
            })
          : supervisor.watch.deliverJobEnd(end);
    },
  };
}
