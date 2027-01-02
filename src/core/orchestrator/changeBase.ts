import type { RepoView } from "@shared/repos";
import { branchWorkGoesInto } from "@shared/workingBranch";
import type { TaskRecord } from "../storage/taskRecords";
import { defaultBranchName } from "../workspace/changeReading";
import { landingBranch } from "../workspace/localLand";

/** The branch a project's own changes merge into; a `local` merge lands in the project's folder. */
export type ProjectBranch = (repo: RepoView, local: boolean) => Promise<string | undefined>;

const projectBranch: ProjectBranch = async (repo, local) => {
  if (local) return landingBranch(repo.path, repo.workingBranch);
  return repo.workingBranch?.trim() || defaultBranchName(repo.path);
};

/**
 * The branch a change goes into, for the question whether a direction permits
 * the merge; undefined where it cannot be read, never a guess.
 *
 * The request's own base first, since a request can be moved where the
 * project lives, then the branch the task's work goes into, then the
 * project's own. A `local` merge puts the work in itself, so a request left
 * from before the task moved to it says nothing.
 */
export async function changeMergesInto(
  record: TaskRecord,
  repo: RepoView | undefined,
  requestBase: string | undefined,
  local: boolean,
  ofProject: ProjectBranch = projectBranch,
): Promise<string | undefined> {
  if (requestBase && !local) return requestBase;
  if (!repo) return undefined;
  const own = branchWorkGoesInto(record, repo);
  return own || (await ofProject(repo, local).catch(() => undefined)) || undefined;
}
