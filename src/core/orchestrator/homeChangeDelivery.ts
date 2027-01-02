import type { BatchHoldRow } from "@shared/batches";
import type { PresentationFile } from "@shared/changePresentation";
import type { GmEvent } from "@shared/events";
import { englishOf, saidLine } from "@shared/i18n/said";
import { PULL_REQUEST_COMMENTS_WAKE } from "@shared/pullComments";
import { fileSettingsSaid, noChecksSaid, repoConfiguredEvent } from "@shared/repos";
import { pushBatch } from "../batches/combine";
import { batchesViewOf } from "../batches/viewSources";
import type { StepRunner } from "../freeze/passSteps";
import type { StandingDirections } from "../knowledge/directions";
import { type AppPaths, helperCardPicturesDir, helperEvidenceDir, helperTempDir } from "../paths";
import { retakeStoryFiles } from "../pi/cardFiles";
import type { PlacedSessions } from "../placed/placedSessions";
import type { Runbooks } from "../runbooks/runbooks";
import type { InboxStore } from "../storage/inboxStore";
import type { TaskService } from "../tasks/taskService";
import type { ProjectContributions } from "../workspace/projectContributions";
import type { RepoRegistry } from "../workspace/repoRegistry";
import type { ChangeDeliveryOptions } from "./changeContext";
import { type ChangeDelivery, createChangeDelivery } from "./changeDelivery";
import { ChangePresentations } from "./changePresentations";
import { GithubGatewayService } from "./githubGateway";
import type { GmAgent } from "./gmAgent";
import { createOwnBatches } from "./ownBatches";
import type { StudioSupervisor } from "./studioSupervisor";
import type { Ticker } from "./ticker";
import { WorkflowEvidenceService } from "./workflowEvidence";

/**
 * Home wiring for delivering a change (docs/forge.md): the evidence reader, the
 * saved stories, the project's own batches, the delivery tools and the GitHub
 * gateway a helper's tools reach, built together because each reads the others.
 */
export function startHomeChangeDelivery({
  tasks,
  repos,
  forgeFor,
  accountForge,
  accountOfSignIn,
  directions,
  placed,
  paths,
  workspace,
  runbooks,
  ticker,
  inbox,
  broadcastEvent,
  beforeAct,
  later,
  step,
  holdUpdates,
  boardRows,
  playtests,
  triesReviewRule,
  isGame,
  judge,
}: {
  /** The playtester HeyGM's checks of a game run through (docs/game-map.md). */
  playtests?: ChangeDeliveryOptions["playtests"];
  /** The trial's notes serve whoever works on HeyGM, so an installed copy takes none (docs/review-trial.md). */
  triesReviewRule?: boolean;
  isGame: (repoId: string) => Promise<boolean>;
  judge: ChangeDeliveryOptions["judge"];
  tasks: TaskService;
  repos: RepoRegistry;
  forgeFor: ConstructorParameters<typeof WorkflowEvidenceService>[0]["forgeFor"];
  accountForge: ConstructorParameters<typeof GithubGatewayService>[0]["accountForge"];
  accountOfSignIn?: ConstructorParameters<typeof GithubGatewayService>[0]["accountOfSignIn"];
  /** The standing directions, whose heard person-origin rows a kept write may name as its yes. */
  directions: Pick<StandingDirections, "standing">;
  placed: Pick<
    PlacedSessions,
    "copies" | "bringBranchHome" | "checkedOut" | "unpushed" | "adoptBranch"
  >;
  paths: AppPaths;
  workspace: ChangeDeliveryOptions["workspace"];
  runbooks: Pick<Runbooks, "isOn" | "mapPart" | "cardSection" | "wakes" | "subscribe">;
  ticker: Pick<Ticker, "now" | "register">;
  inbox: InboxStore;
  /** The freeze recorder's step runner (docs/freeze-recorder.md, "Work outside the pass"). */
  step: StepRunner;
  /** One board push and presentation refresh for writes spread over turns (`ChangeDeliveryOptions.holdUpdates`). */
  holdUpdates: () => () => void;
  broadcastEvent: (event: GmEvent) => void;
  beforeAct: () => Promise<void>;
  /** The board's rows, which the stuck rule reads of a held batch's repair (`batchHoldFactsOf`); null before the board is built. */
  boardRows: () => readonly BatchHoldRow[] | null;
  /** Owners built after this one, read when a callback runs. */
  later: {
    supervisor: () => Pick<StudioSupervisor, "settling" | "reportIntake" | "mergeDirections">;
    gm: () => GmAgent | undefined;
    projectContributions: () => Pick<ProjectContributions, "prepareTask">;
  };
}) {
  const workflowEvidence = new WorkflowEvidenceService({
    tasks,
    repos,
    forgeFor,
    writeElsewhere: (taskId, deviceId, artifact) =>
      placed.copies.writeArtifact(taskId, deviceId, artifact),
    partsElsewhere: (deviceId) => placed.copies.writesArtifactParts(deviceId),
    evidenceDir: (taskId) => helperEvidenceDir(paths, taskId),
    tempDir: (taskId) => helperTempDir(paths, taskId),
    filesElsewhere: (deviceId) => placed.copies.writesEvidenceFiles(deviceId),
    fileElsewhere: (taskId, deviceId, name, file) =>
      placed.copies.writeEvidenceFile(taskId, deviceId, name, file),
  });
  const presentations: ChangePresentations = new ChangePresentations({
    tasks,
    mediaDir: (taskId) => helperCardPicturesDir(paths, taskId),
    head: (taskId) => changeDelivery.publication.presentationHead(taskId),
    branch: (taskId) => changeDelivery.publication.presentationBranch(taskId),
    mapPart: () => runbooks.mapPart(),
    cardSection: (taskId, id) => runbooks.cardSection(id, tasks.get(taskId)?.repoId ?? undefined),
    retakeFiles: homeStoryFileRetake(tasks, placed, (taskId) =>
      helperCardPicturesDir(paths, taskId),
    ),
  });
  const prepareContribution = (taskId: string) =>
    later.projectContributions().prepareTask(taskId, tasks);
  const batches = createOwnBatches({
    repos,
    forgeFor,
    ticker,
    tasks,
    presentations,
    inbox,
    late: () => ({
      comments: changeDelivery.comments,
      settling: later.supervisor().settling,
    }),
    mergeDecision: (record, review, head) =>
      later.supervisor().mergeDirections?.current(record, review, head),
    approvalsRead: () => later.supervisor().mergeDirections?.approvalsRead(),
    gm: () => later.gm(),
    note: (fact) => broadcastEvent({ type: "gm_note", ...saidLine(fact) }),
    // The Batches panel reads the project again (docs/forge.md, "The Batches panel").
    checksRead: (repoId) => broadcastEvent({ type: "batch_checks", repoId }),
    stalled: {
      view: (own) => batchesViewOf({ repos, batches: own, tasks }),
      rows: boardRows,
    },
    git: {
      push: async (input) => {
        await beforeAct();
        return pushBatch(input);
      },
    },
  });
  const changeDelivery: ChangeDelivery = createChangeDelivery({
    step,
    playtests,
    reviewTrialFile: triesReviewRule ? paths.reviewTrialFile : undefined,
    games: { isGame, teachesMaps: () => runbooks.isOn("game-craft") },
    judge,
    holdUpdates,
    tasks,
    repos,
    workspace,
    presentations,
    prepareContribution,
    // The forge seam (git integration PR 1.1): GitHub is the REST forge with
    // the app's own GitHub sign-in (PR 1.2), read at each request. A 401
    // asks the sign-in service to look again; its health read is the proof.
    forgeFor,
    batches: () => batches,
    guidanceChangedWork: (taskId) =>
      later.supervisor().settling.approvals.guidanceChangedWork(taskId),
    mergeQuestionOn: () => later.supervisor().mergeDirections?.enabled() === true,
    onNote: (text, taskId) => broadcastEvent({ type: "gm_note", text, taskId }),
    steer: (taskId, wake) => {
      if (wake.once === undefined) inbox.enqueue(taskId, wake);
      else if (!inbox.woken(taskId, wake.once))
        inbox.enqueueSteerOnce(taskId, { ...wake, once: wake.once });
    },
    commentsWatched: () => runbooks.wakes().has(PULL_REQUEST_COMMENTS_WAKE),
    bringBranchHome: (taskId, strict, branch) => placed.bringBranchHome(taskId, strict, branch),
    checkedOut: (taskId) => placed.checkedOut(taskId),
    unpushed: (taskId, pushed) => placed.unpushed(taskId, pushed),
    adoptBranch: (taskId, from, to, restore) => placed.adoptBranch(taskId, from, to, restore),
    verifyValidationEvidence: (taskId) =>
      later.supervisor().reportIntake.verifyValidationEvidence(taskId),
    proofDir: (taskId) => helperCardPicturesDir(paths, taskId),
    now: ticker.now,
  });
  // A project's batch changed (docs/forge.md, "Batches of your own"): Settings reads it again.
  repos.onBatch((repo) => broadcastEvent({ type: "repo_batch", repoId: repo.id }));
  // Which runbooks are on may have changed: a window reads them again for the
  // panels a built-in runbook shows (docs/runbooks.md, "Panels").
  runbooks.subscribe(() => broadcastEvent({ type: "runbooks_changed" }));
  // The app started or ended a project's no-checks record (docs/forge.md, "A
  // project with no checks"): one Activity line, and Settings reads it again.
  repos.onNoChecks((repo, change) => {
    const line = noChecksSaid(repo.name, change);
    broadcastEvent({ ...repoConfiguredEvent(repo), description: englishOf(line), said: line });
  });
  // A repository's own settings file changed what applies, or a change to it
  // waits for Apply (docs/project-files.md, "Settings"): one Activity line,
  // and Settings reads it again.
  repos.onFileSettings((repo, change) => {
    const line = fileSettingsSaid(repo.name, change);
    // A waiting change the default branch only moved past: Settings reads
    // the commit Apply takes again, with no Activity line.
    if (!line) return broadcastEvent({ type: "repo_batch", repoId: repo.id });
    broadcastEvent({ ...repoConfiguredEvent(repo), description: englishOf(line), said: line });
  });
  const githubGateway = new GithubGatewayService({
    tasks,
    repos,
    forgeFor,
    accountForge: accountForge,
    ...(accountOfSignIn ? { accountOfSignIn } : {}),
    readChecks: (taskId) => changeDelivery.checkTool.checkForStudio(taskId),
    beforeValidationWrite: (taskId, request, write): Promise<void> =>
      later.supervisor().reportIntake.consumeValidationEffect(taskId, request, write),
    watchRun: (taskId, runId) => workflowEvidence.watchStarted(taskId, runId),
    now: ticker.now,
    directions,
  });
  return { workflowEvidence, batches, changeDelivery, githubGateway };
}

/**
 * A pushed version's story files, read where its commits are here: the
 * working copy, or the change's branch brought home from the computer the
 * task runs on, and kept in the home's own copies of its cards (`dir`).
 */
export function homeStoryFileRetake(
  tasks: Pick<TaskService, "get">,
  placed: Pick<PlacedSessions, "bringBranchHome">,
  dir: (taskId: string) => string,
) {
  return (
    taskId: string,
    files: readonly PresentationFile[],
    toHead: string,
    branch: string,
  ): Promise<PresentationFile[]> =>
    retakeStoryFiles(
      files,
      toHead,
      async () => {
        const record = tasks.get(taskId);
        return record?.deviceId
          ? placed.bringBranchHome(taskId, true, branch)
          : (record?.worktreeDir ?? undefined);
      },
      { dir: dir(taskId), taskId },
    );
}
