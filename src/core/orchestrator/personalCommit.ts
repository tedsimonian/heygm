import { said } from "@shared/i18n/said";
import { TaskService } from "../tasks/taskService";
import { gitFailure } from "../workspace/git";
import type { StudioCore } from "./studioCore";
import type { TaskRuntime } from "./studioRuntime";
import type { PersonalLiveDelegate } from "./studioSupervisorOptions";

/**
 * The end of a live helper turn (Step 4): stamp, lint and commit. The
 * commit and the lint land on the task's timeline (never the feed). It
 * answers whether the turn's work is saved, so only a saved report routes;
 * a commit that fails tells the GM instead (`commitFailed`).
 */
export async function commitLiveTurn(
  core: StudioCore,
  task: TaskRuntime,
  report: string,
  personal: PersonalLiveDelegate,
): Promise<boolean> {
  try {
    const commit = await personal.commitTurn(task.id, report);
    if (!core.options.tasks.get(task.id)) return false;
    if (commit.committed && commit.sha) {
      core.options.tasks.note(
        task.id,
        commit.touched.length > 0
          ? said("recordNoteStudioCommittedPersonalTouched", {
              sha: commit.sha.slice(0, 7),
              files: commit.touched.join(", "),
            })
          : said("recordNoteStudioCommittedPersonal", { sha: commit.sha.slice(0, 7) }),
        { news: true, data: { commit: commit.sha, touched: commit.touched } },
      );
    }
    if (commit.findings.length > 0) {
      const summary = commit.findings
        .slice(0, 8)
        .map((finding) => `${finding.severity} ${finding.file}:${finding.line} ${finding.rule}`)
        .join("; ");
      core.options.tasks.note(
        task.id,
        said("recordNoteStudioLintAtCommit", { count: commit.findings.length, summary }),
        { news: false, data: { findings: commit.findings } },
      );
    }
  } catch (caught) {
    commitFailed(core, task, caught);
    return false;
  }
  return true;
}

/**
 * A turn's commit failed: what the helper changed is saved in
 * the workspace but not committed, so the task stays open - never done
 * and "built in place". Git's words go on the timeline (its whole error in
 * the note's data) and to the GM, whose steer starts the helper's
 * next turn; that turn's report commits again. The idle ladder watches
 * the open task as any other.
 */
function commitFailed(core: StudioCore, task: TaskRuntime, caught: unknown): void {
  const record = core.options.tasks.get(task.id);
  if (!record) return;
  const reason = gitFailure(caught);
  core.options.tasks.note(task.id, said("recordNoteStudioPersonalCommitFailed", { reason }), {
    news: true,
    data: { commitFailed: caught instanceof Error ? caught.message : String(caught) },
  });
  if (TaskService.isClosed(record)) return;
  core.routeStudioEvent(
    task.id,
    {
      facts: {
        kind: "commit-failed",
        task: { id: task.id, title: task.title },
        helper: task.helper,
        error: reason,
      },
    },
    "agent",
  );
}
