/**
 * The studio supervisor's test harness: a real StudioSupervisor over an
 * in-memory database, fake helper sessions and a mocked workspace (or a
 * real one over real git, on request), with the helpers its tests share.
 * Each test file that drives a supervisor imports what it needs from here.
 */
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import type { KnowledgeService } from "@core/knowledge/knowledgeService";
import { CardDrafts } from "@core/orchestrator/cardDrafts";
import type { AccountServeability } from "@core/orchestrator/idleLadder";
import type { SpawnIntent } from "@core/orchestrator/intentBrief";
import { type HelperSpec, helperSessionSpec } from "@core/orchestrator/studioSession";
import { StudioSupervisor } from "@core/orchestrator/studioSupervisor";
import type {
  AccountAttachment,
  GmHooks,
  StudioSupervisorOptions,
} from "@core/orchestrator/studioSupervisorOptions";
import { QUEUED_GUIDANCE_LINE } from "@core/orchestrator/studioTurns";
import {
  renderWake,
  type TypedWake,
  type WakeBody,
  type WakeFacts,
} from "@core/orchestrator/wakes";
import { type AppPaths, appPathsFor } from "@core/paths";
import { PI_CONTROL_PROFILE } from "@core/pi/controlProfile";
import type { AutomaticPlacement } from "@core/placed/automaticPlacement";
import type { StudioMachines } from "@core/placed/studioMachines";
import type { QuotaService } from "@core/quota/quotaService";
import { Router } from "@core/routing/router";
import { Runbooks } from "@core/runbooks/runbooks";
import { JobEnds } from "@core/session/conversationRules";
import type { ModelSession, SessionSpec } from "@core/session/session";
import { CardStore } from "@core/storage/cardStore";
import type { AppDatabase } from "@core/storage/db";
import { DecisionStore } from "@core/storage/decisionStore";
import { GM_RECIPIENT, InboxStore } from "@core/storage/inboxStore";
import { JobStore } from "@core/storage/jobStore";
import { SettingsStore } from "@core/storage/settingsStore";
import { UsageStore } from "@core/storage/usageStore";
import { SETTLE_FOLD } from "@core/tasks/taskFeed";
import { TaskService } from "@core/tasks/taskService";
import { RepoRegistry } from "@core/workspace/repoRegistry";
import {
  WorkspaceService as RealWorkspaceService,
  type WorkspaceService,
} from "@core/workspace/workspaceService";
import {
  CARD_ANSWER_TEXT_MAX,
  CARD_ANSWERS_MAX_BYTES,
  type Card,
  type CardThread,
  cardAnswersBytes,
} from "@shared/cards";
import type { CheckChangeInput } from "@shared/checkRepair";
import type { GmEvent } from "@shared/events";
import type { KeptValidationInput } from "@shared/liveValidation";
import { namesOffering, offeringKey, type Slot } from "@shared/modelSlots";
import type { RequiredAction } from "@shared/requiredActions";
import type { RiskDeclaration } from "@shared/risk";
import type { WorkShape } from "@shared/routingPolicy";
import type { ServedWakeOrigin } from "@shared/servedFrame";
import { signInPlace } from "@shared/signIns";
import { branchWorkGoesInto } from "@shared/workingBranch";
import { afterEach, beforeEach, type Mock, vi } from "vitest";
import { completionCardBody } from "./completionCard";
import { freshDatabase as openInMemoryDatabase } from "./database";
import { type FakeSession, type FakeSessionOptions, fakeBinding, fakeSession } from "./fakeSession";
import { orderPolicyOnlyRoute, preparePolicyOnlyRoute } from "./policyOnlyRouting";
import { scratchDir } from "./scratchDirs";

/** Schema-valid answers whose JSON exceeds the footer bound. One value cannot, so this is several. */
export function answersPastBound(): { name: string; values: string[]; changed: boolean }[] {
  const answers = Array.from({ length: 5 }, (_, index) => ({
    name: `notes-${index}`,
    values: ["x".repeat(CARD_ANSWER_TEXT_MAX)],
    changed: true,
  }));
  if (cardAnswersBytes(answers) <= CARD_ANSWERS_MAX_BYTES) {
    throw new Error("the bound fixture no longer exceeds the answers bound");
  }
  return answers;
}

/**
 * The shared fake session (`tests/helpers/fakeSession.ts`) as this file
 * drives a helper: the texts it was prompted with, its steer and dispose
 * spied, and each prompt ended by the case - an abort only asks, as a
 * backend's does, and the case ends the turn the way that backend would.
 */
export type FakeHelper = FakeSession & {
  promptCalls: string[];
  promptImageCalls: (Parameters<ModelSession["prompt"]>[1] | undefined)[];
  /** The order each prompt was handed with, which a read the case plays names. */
  promptOrders: (string | undefined)[];
  finishPrompt: () => void;
  failPrompt: (message: string) => void;
  steer: Mock<ModelSession["steer"]>;
  dispose: Mock<ModelSession["dispose"]>;
};

/**
 * A helper on a backend that cannot take guidance mid-turn: its
 * profile says `followup-queue`, and its steer() rejects, so a supervisor
 * that called it would fail this test rather than quietly lose the message.
 */
export function fakeQueuedSteerHelper(): FakeHelper {
  const helper = fakeHelper();
  return {
    ...helper,
    controlProfile: {
      steer: "followup-queue",
      interruptGranularity: "process",
      quotaEvents: false,
      backgroundWork: "host",
      failureSignals: "text",
    },
    steer: vi.fn(async () => {
      throw new Error("this helper cannot be steered mid-turn");
    }),
  };
}

export function fakeHelper(options: FakeSessionOptions = {}): FakeHelper {
  const session = fakeSession({
    sessionId: "s1",
    controlProfile: PI_CONTROL_PROFILE,
    resume: { backend: "pi", sessionFile: "/tmp/s1.jsonl" },
    model: { provider: "gm-mock", id: "mock-1" },
    modelLabel: "Claude Fable 5",
    ...options,
  });
  const promptCalls: string[] = [];
  const promptImageCalls: (Parameters<ModelSession["prompt"]>[1] | undefined)[] = [];
  const promptOrders: (string | undefined)[] = [];
  const { prompt, steer, dispose } = session;
  return Object.assign(session, {
    promptCalls,
    promptImageCalls,
    promptOrders,
    prompt: (text: string, images?: Parameters<ModelSession["prompt"]>[1], order?: string) => {
      promptCalls.push(text);
      promptImageCalls.push(images);
      promptOrders.push(order);
      return prompt(text, images);
    },
    abort: async (failure?: string) => {
      session.aborts.push(failure);
    },
    finishPrompt: () => session.settle(),
    failPrompt: (message: string) => session.rejectPrompt(message),
    steer: vi.fn(steer),
    dispose: vi.fn(dispose),
  });
}

/**
 * A supervisor's session options over fakes: one Pi factory whose `open`
 * the case supplies, bindings that carry the account, and the helper
 * preset, keeping every helper the host started (its callbacks are what a
 * case plays the helper's tool calls into). `alsoServes` names the other
 * backends the same fake opens for, which a case's `bind` then picks.
 */
export function studioSessions(
  paths: AppPaths,
  open: (spec: SessionSpec) => Promise<ModelSession>,
  specs: HelperSpec[] = [],
  alsoServes: readonly ("claude" | "antigravity")[] = [],
): Pick<StudioSupervisorOptions, "sessions" | "bind" | "sessionSpec"> {
  const others = Object.fromEntries(
    alsoServes.map((backend) => [backend, { backend, controlProfile: PI_CONTROL_PROFILE, open }]),
  );
  return {
    sessions: { pi: { backend: "pi", controlProfile: PI_CONTROL_PROFILE, open }, ...others },
    bind: async (accountId) => fakeBinding(accountId),
    sessionSpec: (helper, binding) => {
      specs.push(helper);
      return helperSessionSpec(paths, helper, binding);
    },
  };
}

/** What a reboot keeps: the database, folders and workspace, and each store handed over open. */
export type RebootOver = {
  paths: AppPaths;
  db: AppDatabase;
  workspace: WorkspaceService;
  repos?: RepoRegistry;
  tasks?: TaskService;
  cardStore?: CardStore;
  inbox?: InboxStore;
};

/**
 * The supervisor the app's next launch builds over what the last one left:
 * the same database, folders and workspace, each store `over` or `options`
 * hands over kept open, and every other store opened again over that
 * database in the order the app opens them - the projects, then the task
 * record (whose opening marks running work interrupted, as a launch does),
 * the cards and the inbox, the last two on `options.now` when it is given.
 * `open` and `specs` are the new launch's helper sessions
 * (`studioSessions`); every other option passes through as given.
 */
/**
 * The studio's job ends over the database's job rows, as the app wires them
 * (`services.ts`), so a studio a test boots again finds what the last one left.
 */
function studioJobEnds(
  db: AppDatabase,
  now: (() => number) | undefined,
  supervisor: () => StudioSupervisor,
): JobEnds {
  return new JobEnds({
    store: new JobStore(db),
    tell: (end) => supervisor().watch.deliverJobEnd(end),
    now: now ?? Date.now,
  });
}

/** The session reads the prompt it was last handed, naming its order, as Pi does once its conversation holds it. */
export function readPrompt(helper: FakeHelper): void {
  const text = helper.promptCalls.at(-1) ?? "";
  const order = helper.promptOrders.at(-1);
  helper.emit({
    type: "input_read",
    textSha256: createHash("sha256").update(text).digest("hex"),
    ...(order ? { order } : {}),
  });
}

export function reboot(
  over: RebootOver,
  open: (spec: SessionSpec) => Promise<ModelSession>,
  options: Partial<StudioSupervisorOptions> & { specs?: HelperSpec[] } = {},
): StudioSupervisor {
  const { specs, ...given } = options;
  const now = given.now;
  const supervisor: StudioSupervisor = new StudioSupervisor({
    jobEnds: studioJobEnds(over.db, now, () => supervisor),
    ...studioSessions(over.paths, open, specs),
    workspace: over.workspace,
    repos: given.repos ?? over.repos ?? new RepoRegistry(over.db, over.paths.fleetDir),
    tasks:
      given.tasks ??
      over.tasks ??
      new TaskService({ db: over.db, strict: true, ...(now ? { now } : {}) }),
    cardStore: given.cardStore ?? over.cardStore ?? new CardStore(over.db),
    inbox: given.inbox ?? over.inbox ?? new InboxStore(over.db, now ? { now } : undefined),
    paths: over.paths,
    broadcastEvent: () => {},
    broadcastCards: () => {},
    ...given,
  });
  return supervisor;
}

type RecordUsageInput = {
  taskId: string;
  accountId?: string;
  model?: { provider: string; id: string };
  usage: {
    input?: number;
    output?: number;
    cacheRead?: number;
    cacheWrite?: number;
    cost?: number;
  };
};

export type SetupExtras = {
  /** The projects' stories (docs/story.md); absent, no helper holds the story tool. */
  story?: import("@core/orchestrator/studioSupervisorOptions").StudioSupervisorOptions["story"];
  /** The games' notebooks (docs/game-notebook.md); absent, no helper holds its tool. */
  gameNotebook?: import("@core/orchestrator/studioSupervisorOptions").StudioSupervisorOptions["gameNotebook"];
  /** The integrations a task reaches (docs/integrations.md); absent, none. */
  integrations?: import("@core/orchestrator/studioSupervisorOptions").StudioSupervisorOptions["integrations"];
  realRouter?: (
    db: ReturnType<typeof openInMemoryDatabase>,
  ) => import("@core/routing/router").Router;
  accountlessServes?: () => boolean;
  /** The models the account-less runtime serves (a models.json provider's). */
  accountlessModels?: () => { provider: string; id: string }[];
  /**
   * Automatic placement's answers for a project set to Automatic, with the
   * computers that run work on the list (docs/work-mode.md,
   * "Automatic starts"); nothing asks those computers anything here.
   */
  automatic?: Pick<AutomaticPlacement, "choose">;
  reasoningChoice?: import("@core/routing/router").Router["reasoningChoice"];
  /** The level a session opens at for an asked one; absent, the stand-in router cannot say. */
  servedReasoning?: import("@core/routing/router").Router["servedReasoning"];
  accounts?: AccountAttachment;
  routedModel?: { provider: string; id: string };
  routeResult?: import("@core/routing/router").RouteResult;
  /**
   * The reviewer question as a review start reaches it: the
   * decision model's pick from the standing directions, answered here.
   */
  reviewerChooser?: import("@core/orchestrator/reviewerChoice").ReviewerChooser;
  /** The models placed where a review would run, as the stand-in router lists them for that question. */
  reviewerModels?: import("@core/orchestrator/reviewerChoice").ReviewerModelsReading["models"];
  /** Spies on every router.decide() call, to check what commission() passed it. */
  onRouteDecide?: (args: {
    taskId: string;
    prompt: string;
    shape: WorkShape;
    avoidProvider?: string;
  }) => void;
  recordUsage?: (input: RecordUsageInput) => void;
  /**
   * The real usage ledger on the harness's own database: each turn's usage
   * is recorded there as the home records it, and the quiet look and the
   * possible-repetition wake read it (`StudioSupervisorOptions.cacheReadings`,
   * `latestUsage`). `at` stamps each row.
   */
  usageLedger?: { at: () => number };
  /** The cost limits, read off the harness's own database (docs/usage.md, "The cost limit"). */
  costLimits?: (
    db: ReturnType<typeof openInMemoryDatabase>,
  ) => import("@core/orchestrator/costLimits").CostLimitFacts;
  /**
   * What the router evaluates for a move: the model it would pick
   * for the shape with `withoutProvider` left out. Absent, nothing serves.
   */
  movePick?: (
    shape: WorkShape,
    options: { withoutProvider?: string; pool?: import("@core/routing/router").RoutingPool },
  ) => { provider: string; id: string } | undefined;
  noteCutOff?: (accountId: string, cutOff: import("@shared/authFailure").CutOff) => void;
  /** A model's Settings name (`ModelSlots.nameOf`). */
  modelName?: (model: { provider: string; id: string }) => string;
  costsMore?: StudioSupervisorOptions["costsMore"];
  serveability?: AccountServeability;
  /** Where the GM's reading of a refusal holds an account (`StudioSupervisorOptions.refusals`). */
  refusals?: StudioSupervisorOptions["refusals"];
  quotaGateCleared?: (ref: string, deviceId: string | null) => boolean | Promise<boolean>;
  quotaGateRefValid?: (ref: string) => boolean;
  hasRunningJobs?: (taskId: string) => boolean;
  /** The task's run waiting in its computer's heavy-run line; absent, none. */
  lineRun?: StudioSupervisorOptions["lineRun"];
  /** A task's administrator policy (docs/managed-policy.md); absent, nothing is turned off. */
  policyOf?: StudioSupervisorOptions["policyOf"];
  moveChangedLine?: StudioSupervisorOptions["moveChangedLine"];
  /** The computers whose followed update is a restart (`Computers.restartingOf`); absent, none. */
  restartingOf?: StudioSupervisorOptions["restartingOf"];
  oldestLineJob?: StudioSupervisorOptions["oldestLineJob"];
  oldestRunningJob?: (
    taskId: string,
  ) => { jobId: string; command: string; startedAt: number } | undefined;
  killJobs?: (taskId: string, also?: { inLimit: true }) => void;
  /** The purge's holds on folders kept across a quit, over the harness's own database. */
  purgedFolders?: (
    db: ReturnType<typeof openInMemoryDatabase>,
  ) => NonNullable<StudioSupervisorOptions["purgedFolders"]>;
  /** The close's sweep of what a task left running (docs/leftover-programs.md). */
  leftovers?: StudioSupervisorOptions["leftovers"];
  /** The runner that times each part of a task's close (docs/freeze-recorder.md). */
  step?: StudioSupervisorOptions["step"];
  mergePullRequest?: StudioSupervisorOptions["mergePullRequest"];
  mergeReview?: StudioSupervisorOptions["mergeReview"];
  /** The merge question at a merge offer (docs/decision-models.md, `merge`), its ledger on the harness's own database. */
  mergeDecision?: (
    db: ReturnType<typeof openInMemoryDatabase>,
  ) => StudioSupervisorOptions["mergeDecision"];
  /** Each computer's copies of task work, as the merge question reads committed file counts there. */
  copiesOf?: StudioSupervisorOptions["copiesOf"];
  reviewGate?: StudioSupervisorOptions["reviewGate"];
  gameChecks?: StudioSupervisorOptions["gameChecks"];
  readPull?: StudioSupervisorOptions["readPull"];
  mergedStory?: StudioSupervisorOptions["mergedStory"];
  openChange?: (
    taskId: string,
    input: import("@shared/changePresentation").OpenChangeInput,
  ) => Promise<string>;
  completionPresentation?: StudioSupervisorOptions["completionPresentation"];
  prepareChange?: StudioSupervisorOptions["prepareChange"];
  /** show_merge_card's walk to the card; served with prepareChange. */
  mergeCardSteps?: StudioSupervisorOptions["mergeCardSteps"];
  validateLocalStory?: StudioSupervisorOptions["validateLocalStory"];
  checkChange?: (taskId: string, input?: CheckChangeInput) => Promise<string>;
  readWorkflow?: StudioSupervisorOptions["readWorkflow"];
  downloadArtifact?: StudioSupervisorOptions["downloadArtifact"];
  closePullRequest?: (taskId: string) => Promise<{ ok: boolean; text: string }>;
  githubRead?: StudioSupervisorOptions["githubRead"];
  webRead?: StudioSupervisorOptions["webRead"];
  githubWrite?: StudioSupervisorOptions["githubWrite"];
  sendTakenIntegrationAsk?: StudioSupervisorOptions["sendTakenIntegrationAsk"];
  /** The user's click on a helper's kept write sends it once (`GithubGatewayService.sendAsk`). */
  sendWriteAsk?: StudioSupervisorOptions["sendWriteAsk"];
  /** The home's personal instructions switch and the version of its set (docs/personal-resources.md). */
  personal?: {
    enabled: () => boolean;
    version: () => import("@shared/personalSet").PersonalVersion;
  };
  /** The home's Settings choice of where conversations summarize. */
  summaryPoint?: StudioSupervisorOptions["summaryPoint"];
  /** Where the person's input comes from (docs/devices.md, "Where the person is"). */
  personPlaces?: StudioSupervisorOptions["personPlaces"];
  /** The person's time zone a helper's turns name; absent, as in most tests, they name none. */
  personTimeZone?: StudioSupervisorOptions["personTimeZone"];
  /** The commit name a helper session's shell carries (`workspace/commitName.ts`). */
  commitName?: StudioSupervisorOptions["commitName"];
  /** A panel's held call was answered: the panel hears the choice (`HomeIntegrations`). */
  panelAskAnswered?: StudioSupervisorOptions["panelAskAnswered"];
  checkCi?: StudioSupervisorOptions["checkCi"];
  /** The reader check on a helper's own card (docs/card-authoring.md, "The reader check"). */
  readerCheck?: StudioSupervisorOptions["readerCheck"];
  /** The bundled runbooks, when a test reads the guidance the task's facts select. */
  runbooks?: StudioSupervisorOptions["runbooks"];
  readCheckWatch?: StudioSupervisorOptions["readCheckWatch"];
  /** The run watch's quiet read of a watched workflow run. */
  readRunWatch?: StudioSupervisorOptions["readRunWatch"];
  readMainChecks?: StudioSupervisorOptions["readMainChecks"];
  knowledge?: (repos: RepoRegistry) => KnowledgeService;
  /** The agents' query over the record's views (`sql`); absent, no helper holds it. */
  agentSql?: StudioSupervisorOptions["agentSql"];
  /** The kind classifier (S3); absent keeps S2's every-shape-unclear behaviour. */
  classifier?: import("@core/routing/kindClassifier").KindClassifier;
  /**
   * Further helpers, one per later spawn in order (delivery rigor phase
   * 2: a builder and its reviewer are two sessions). The first spawn still
   * gets `helper`; once these run out every spawn gets `helper` again.
   */
  helpers?: FakeHelper[];
  /** A real workspace service over real git, in place of the mocked one. */
  realWorkspace?: boolean;
  /** Each task's own browser (docs/task-browser.md). */
  browsers?: StudioSupervisorOptions["browsers"];
  /** The task channel; a stand-in that grants a key path when the app has browsers, or this one whenever given. */
  taskCommands?: StudioSupervisorOptions["taskCommands"];
  /** Each computer's declared-run owner; absent, no helper's shell has the load command. */
  load?: StudioSupervisorOptions["load"];
  /** The host's one clock (the ticker's), for the task record, the inbox and the supervisor. */
  now?: () => number;
  /** An account's binding; absent, every account binds to a Pi runtime. */
  bind?: StudioSupervisorOptions["bind"];
  /** The backends besides Pi the fake helper opens for (`studioSessions`). */
  alsoServes?: readonly ("claude" | "antigravity")[];
  /** Each runtime's commands switch on this build (`appToolCommandsOn`). */
  appToolCommands?: StudioSupervisorOptions["appToolCommands"];
  /** Opens each helper session in place of the fake, as a live probe opens a real client. */
  open?: (spec: SessionSpec) => Promise<ModelSession>;
  /** Open cards a previous build saved, there before the supervisor starts. */
  savedCards?: Card[];
  /** The computers that run work for this one, as the studio reads them. */
  machines?: StudioMachines;
  /** The studio's approval where a task runs (docs/managed-policy.md, "Approval modes"). */
  studioApproval?: StudioSupervisorOptions["studioApproval"];
  /** Whether a computer takes no new work until it is updated (`Computers.takesNoWorkUntilUpdated`). */
  takesNoWorkUntilUpdated?: StudioSupervisorOptions["takesNoWorkUntilUpdated"];
  /** A task began waiting for a computer's update: its Update card returns. */
  recallUpdateCard?: StudioSupervisorOptions["recallUpdateCard"];
  /** The process a program's script runs in (docs/programs.md). */
  programProcess?: StudioSupervisorOptions["programProcess"];
  /** The one-question session a program's ask() reads its answer from. */
  answerJson?: StudioSupervisorOptions["answerJson"];
};

/**
 * Routing on, over a pool no allowance is read for: an install signed in
 * only to OpenRouter. The quota catalog holds no row for it, and
 * the slot record places every listed model at medium, as its fallback does
 * when nothing is placed. `capabilityFor` reads each model's def, as the
 * models' own runtimes would; `slotsFor` names the levels each model is
 * placed at instead; `spent` lists subscription models whose allowance the
 * catalog reads as used up.
 */
function namedAmong<T extends { provider: string; id: string }>(
  models: readonly T[],
  named: string,
): T[] {
  const whole = models.filter((model) => offeringKey(model) === named);
  return whole.length > 0 ? whole : models.filter((model) => model.id === named);
}

export function catalogLessRouter(
  db: ReturnType<typeof openInMemoryDatabase>,
  models: { provider: string; id: string }[],
  options: {
    capabilityFor?: import("@core/routing/capability").ModelCapabilityLookup;
    slotsFor?: (model: { provider: string; id: string }) => readonly Slot[];
    spent?: readonly { provider: string; id: string }[];
    /** Models placed in Settings that this computer does not serve. */
    unserved?: readonly { provider: string; id: string }[];
    /** Use on for this computer's providers, as `Router`'s own option. */
    servesProject?: (provider: string, taskId?: string, modelId?: string) => boolean;
  } = {},
) {
  const { capabilityFor, slotsFor = () => ["medium"], spent = [], servesProject } = options;
  // Only `slotsFor` is a person's placements; without it the levels are the fallback rung.
  const placements = options.slotsFor
    ? [...models, ...(options.unserved ?? [])]
        .map((model) => ({ ref: model, slots: [...slotsFor(model)] }))
        .filter((placed) => placed.slots.length > 0)
    : [];
  return new Router({
    ...(capabilityFor ? { capabilityFor } : {}),
    ...(servesProject ? { servesProject } : {}),
    settings: new SettingsStore(db),
    decisions: new DecisionStore(db),
    quota: {
      latestModels: () => ({
        generatedAt: "now",
        models: spent.map((model) => ({ ...model, label: model.id, effectivePercentRemaining: 0 })),
      }),
      latest: () => undefined,
    } as unknown as QuotaService,
    availableModels: () => models,
    slots: {
      routable: (available: { provider: string; id: string }[]) => ({
        models: available.flatMap((model) => slotsFor(model).map((slot) => ({ ...model, slot }))),
        note: "no slotted or starter-map model is available; using every listed model",
      }),
      slotsOf: (model: { provider: string; id: string }) => slotsFor(model),
      placements: () => placements,
      listedAmong: (served: { provider: string; id: string }[]) => new Set(served.map(offeringKey)),
      // As `ModelSlots.namedOfferings` resolves a name: the whole key, else every own id.
      namedOfferings: (named: string) => namedAmong(models, named).map(offeringKey),
      namedSlots: (named: string) => namedAmong(models, named).flatMap((model) => slotsFor(model)),
      reasoningChoice: () => undefined,
      persistentChoice: () => false,
      nameOf: () => undefined,
    } as unknown as import("@core/routing/modelSlots").ModelSlots,
  });
}

export function setup(helper: FakeHelper, extras: SetupExtras = {}) {
  const paths = appPathsFor(scratchDir("heygm-studio-"));
  const events: GmEvent[] = [];
  const ops: string[] = [];
  /**
   * Each wake `notifyOp` was handed, with the line it served, so a test can
   * pass them through the GM's real inbox, which drops repeats
   * (`InboxStore.enqueueWake`). Person-choice wakes are in `ops` only.
   */
  const opWakes: { wake: TypedWake; origin: ServedWakeOrigin; ref?: string; line: string }[] = [];
  const sorts: { taskId: string; verdict: "routine" | "person"; rule: string }[] = [];
  /** The text each ledger row records, in order (what the replay scorer matches). */
  const ledger: string[] = [];
  /** The typed facts each ledger row carries beside that text (P6); undefined for a line. */
  const ledgerFacts: (WakeFacts | undefined)[] = [];
  let cards: Card[] = [];
  /** Every cards broadcast, oldest first: what the Mac notifier and phone pushes observe. */
  const cardBroadcasts: Card[][] = [];
  const threads: CardThread[] = [];
  const workspace = {
    createTaskWorktree: vi.fn(async (taskId: string) => ({
      taskId,
      cwd: join(paths.worktreesDir, taskId),
      branch: `heygm/task-${taskId}`,
      repoDir: paths.defaultWorkspaceDir,
    })),
    // A move's rehearsal here refuses nothing, as the stand-in above makes every working copy it is asked for.
    rehearseMovingWorktree: vi.fn(
      async () => ({}) as import("@core/workspace/workspaceService").WorktreeRehearsal,
    ),
    // The branch a computer that runs work is sent, as the stand-in above names it.
    taskBranchName: vi.fn(async (taskId: string) => `heygm/task-${taskId}`),
    removeTaskWorktree: vi.fn(async () => {}),
    // The real save-then-remove: nothing to save by default, then the
    // removal the assertions below watch.
    retireTaskWorktree: vi.fn(
      async (ws: import("@core/workspace/workspaceService").TaskWorkspace) => {
        await workspace.removeTaskWorktree(ws);
        return { outcome: "removed" as const, kept: null };
      },
    ),
    listWorktreeDirs: vi.fn(() => [] as string[]),
    workspaceAt: vi.fn(async () => null),
    removeEmptyWorktreeDir: vi.fn(async () => false),
    landTaskWork: vi.fn(async () => ({ mode: "fast-forward" as const, into: "main" })),
    taskWorkStatus: vi.fn(async () => ({ dirty: false, unlandedCommits: 0 })),
    ensureDefaultRepo: vi.fn(async () => paths.defaultWorkspaceDir),
    baseAt: vi.fn(async (_repo: string, ref: string) => ({
      sha: createHash("sha1").update(ref).digest("hex"),
      ref,
      fetch: "none" as const,
    })),
    installDependencies: vi.fn(async () => ({ outcome: "skipped" as const })),
    listTaskBranches: vi.fn(async () => [] as { branch: string; taskId: string }[]),
    retireTaskBranch: vi.fn(async () => ({ outcome: "removed" as const })),
    // A project past the size of a new one that holds no screen, so a runbook naming `files` stays out.
    projectFileNames: vi.fn(async () => Array.from({ length: 11 }, (_, n) => `src/meter${n}.ts`)),
    branchHead: vi.fn(async () => null as string | null),
    reviewChangedFiles: vi.fn(async () => ["src/meter.ts", "tests/meter.test.ts"]),
    reviewChangeReading: vi.fn(async () => "a".repeat(64)),
    // A task that follows its project's branch has no own base to measure from.
    taskReviewBase: vi.fn(async () => undefined as string | undefined),
    filesTree: vi.fn(async () => null as string | null),
    // No commit past the default branch, so none is another task's approved version.
    commitsUnder: vi.fn(async () => [] as string[]),
    changeLines: vi.fn(
      async () => null as import("@core/workspace/workspaceService").ChangeLineCount | null,
    ),
    // Reads no commits: a handoff then names the git commands that list them.
    sinceRead: vi.fn(async () => null as import("@shared/work").SinceRead | null),
  } as unknown as WorkspaceService;
  // Wired as the app wires its home workspace (src/core/services.ts): the branch a task's work goes into.
  const realWorkspace = extras.realWorkspace
    ? new RealWorkspaceService(paths, {
        workingBranch: (repoDir, taskId) =>
          branchWorkGoesInto(
            taskId ? tasks.get(taskId) : undefined,
            repos.list().find((repo) => resolve(repo.path) === resolve(repoDir)),
          ),
      })
    : undefined;
  const specs: HelperSpec[] = [];
  const sessionSpecs: SessionSpec[] = [];
  const open = vi.fn(async (spec: SessionSpec): Promise<ModelSession> => {
    sessionSpecs.push(spec);
    if (extras.open) return extras.open(spec);
    if (sessionSpecs.length > 1 && extras.helpers) {
      return extras.helpers[sessionSpecs.length - 2] ?? helper;
    }
    return helper;
  });
  const db = openInMemoryDatabase();
  const clock = extras.now ? { now: extras.now } : {};
  const repos = new RepoRegistry(db, paths.fleetDir);
  const tasks = new TaskService({ db, repos, strict: true, ...clock });
  const cardStore = new CardStore(db);
  const cardDrafts = new CardDrafts(db, () => {});
  for (const card of extras.savedCards ?? []) cardStore.upsert(card);
  const inbox = new InboxStore(db, clock);
  /** Each task's newest routing choice, as the real router reads it off routing_decisions. */
  const routedChoices = new Map<
    string,
    {
      model: { provider: string; id: string };
      slot: import("@shared/modelSlots").Slot;
      named: boolean;
    }
  >();
  const routed = (taskId: string, result: import("@core/routing/router").RouteResult) => {
    if (result.choice)
      routedChoices.set(taskId, {
        model: result.choice,
        slot: result.servedBucket ?? result.bucket,
        // As `Router.servedChoice` reads it: the recorded named fact, else the rule.
        named: result.named ?? result.rule === "R0",
      });
    return result;
  };
  const router =
    extras.realRouter?.(db) ??
    (extras.routedModel || extras.routeResult
      ? {
          reasoningChoice: extras.reasoningChoice ?? (() => undefined),
          ...(extras.servedReasoning ? { servedReasoning: extras.servedReasoning } : {}),
          prepare: preparePolicyOnlyRoute,
          inOrder: orderPolicyOnlyRoute,
          decide: (
            taskId: string,
            prompt: string,
            shape: WorkShape,
            options?: { avoidProvider?: string },
          ) => {
            extras.onRouteDecide?.({ taskId, prompt, shape, ...options });
            const result = extras.routeResult ?? {
              choice: extras.routedModel,
              bucket: "high" as const,
              rule: "R8" as const,
            };
            // A real router says whether its choice is the model the task
            // named; this one routes a single model, so the name decides.
            const named = shape.override_model_id?.trim();
            return routed(
              taskId,
              named && result.named === undefined && result.choice
                ? { ...result, named: namesOffering(named, result.choice) }
                : result,
            );
          },
          servedChoice: (taskId: string) => routedChoices.get(taskId),
          // A stand-in router has no levels: every model it routed stays held,
          // and no model is placed at one.
          holdsAtALevel: () => true,
          slotsOf: () => [],
          persistentChoice: () => false,
          // It keeps no routing record, so an account-less start records nothing.
          recordNamedAccountless: () => {},
          // A move's evaluation, never recorded until it is committed.
          preview: (
            _prompt: string,
            shape: WorkShape,
            options: {
              withoutProvider?: string;
              pool?: import("@core/routing/router").RoutingPool;
            },
          ) => {
            const choice = extras.movePick?.(shape, options);
            return {
              result: {
                bucket: "high" as const,
                rule: "R8" as const,
                ...(choice ? { choice } : {}),
              },
              reasons: [],
              preferenceRank: 0,
              requiresReasoningWait: false,
            };
          },
          commit: vi.fn(
            (taskId: string, preview: { result: import("@core/routing/router").RouteResult }) =>
              routed(taskId, preview.result),
          ),
          // The builder's served provider (R9): the routed model's, as the
          // real router reads it off routing_decisions.
          servedProvider: () => extras.routedModel?.provider,
          // The reviewer question's reading: the usual pick is the routed
          // model, and the placed models are the ones this setup names.
          reviewerModels: () => ({
            usual: {
              result: {
                bucket: "high" as const,
                rule: "R8" as const,
                ...(extras.routedModel ? { choice: extras.routedModel } : {}),
              },
            },
            models: extras.reviewerModels ?? [],
          }),
          // The settle card's helper fact: the real router falls back
          // to the raw id when the catalog holds no label.
          modelLabel: (ref: { provider: string; id: string }) => ref.id,
        }
      : undefined);
  // No folder is read for the branch its project merges into.
  const projectBranch = async () => "main";
  const supervisor: StudioSupervisor = new StudioSupervisor({
    ...clock,
    jobEnds: studioJobEnds(db, extras.now, () => supervisor),
    ...studioSessions(paths, open, specs, extras.alsoServes),
    ...(extras.bind ? { bind: extras.bind } : {}),
    ...(extras.story ? { story: extras.story } : {}),
    ...(extras.gameNotebook ? { gameNotebook: extras.gameNotebook } : {}),
    ...(extras.appToolCommands ? { appToolCommands: extras.appToolCommands } : {}),
    workspace: realWorkspace ?? workspace,
    repos,
    tasks,
    cardStore,
    inbox,
    paths,
    ...(extras.knowledge ? { knowledge: extras.knowledge(repos) } : {}),
    ...(extras.agentSql ? { agentSql: extras.agentSql } : {}),
    ...(extras.reviewerChooser ? { reviewerChooser: extras.reviewerChooser } : {}),
    ...(router ? { router: router as unknown as import("@core/routing/router").Router } : {}),
    ...(extras.automatic
      ? {
          automaticPlacement: extras.automatic as AutomaticPlacement,
          // Automatic compares no computers of its own here; a helper's brief reads the list.
          machines: { computers: () => [] } as unknown as StudioMachines,
        }
      : {}),
    ...(extras.accounts ? { accounts: extras.accounts } : {}),
    ...(extras.integrations ? { integrations: extras.integrations } : {}),
    ...(extras.accountlessServes ? { accountlessServes: extras.accountlessServes } : {}),
    ...(extras.accountlessModels ? { accountlessModels: extras.accountlessModels } : {}),
    ...(extras.machines ? { machines: extras.machines } : {}),
    ...(extras.personal
      ? {
          personalResourcesEnabled: extras.personal.enabled,
          personalVersion: async () =>
            (extras.personal as NonNullable<typeof extras.personal>).version(),
        }
      : {}),
    ...(extras.summaryPoint ? { summaryPoint: extras.summaryPoint } : {}),
    ...(extras.takesNoWorkUntilUpdated
      ? { takesNoWorkUntilUpdated: extras.takesNoWorkUntilUpdated }
      : {}),
    ...(extras.studioApproval ? { studioApproval: extras.studioApproval } : {}),
    ...(extras.commitName ? { commitName: extras.commitName } : {}),
    ...(extras.recallUpdateCard ? { recallUpdateCard: extras.recallUpdateCard } : {}),
    ...(extras.programProcess ? { programProcess: extras.programProcess } : {}),
    ...(extras.answerJson ? { answerJson: extras.answerJson } : {}),
    ...(extras.readerCheck ? { readerCheck: extras.readerCheck } : {}),
    ...(extras.recordUsage ? { recordUsage: extras.recordUsage } : {}),
    ...(extras.usageLedger ? usageLedgerOptions(db, extras.usageLedger.at) : {}),
    ...(extras.costLimits ? { costLimits: extras.costLimits(db) } : {}),
    ...(extras.noteCutOff ? { noteCutOff: extras.noteCutOff } : {}),
    ...(extras.modelName ? { modelName: extras.modelName } : {}),
    ...(extras.costsMore ? { costsMore: extras.costsMore } : {}),
    ...(extras.serveability ? { serveability: extras.serveability } : {}),
    ...(extras.refusals ? { refusals: extras.refusals } : {}),
    ...(extras.quotaGateCleared ? { quotaGateCleared: extras.quotaGateCleared } : {}),
    ...(extras.quotaGateRefValid ? { quotaGateRefValid: extras.quotaGateRefValid } : {}),
    ...(extras.hasRunningJobs ? { hasRunningJobs: extras.hasRunningJobs } : {}),
    ...(extras.moveChangedLine ? { moveChangedLine: extras.moveChangedLine } : {}),
    ...(extras.restartingOf ? { restartingOf: extras.restartingOf } : {}),
    ...(extras.oldestRunningJob ? { oldestRunningJob: extras.oldestRunningJob } : {}),
    ...(extras.oldestLineJob ? { oldestLineJob: extras.oldestLineJob } : {}),
    ...(extras.lineRun ? { lineRun: extras.lineRun } : {}),
    ...(extras.killJobs ? { killJobs: extras.killJobs } : {}),
    ...(extras.purgedFolders ? { purgedFolders: extras.purgedFolders(db) } : {}),
    ...(extras.leftovers ? { leftovers: extras.leftovers } : {}),
    ...(extras.step ? { step: extras.step } : {}),
    ...(extras.mergePullRequest ? { mergePullRequest: extras.mergePullRequest } : {}),
    ...(extras.mergeReview ? { mergeReview: extras.mergeReview } : {}),
    ...(extras.mergeDecision ? { mergeDecision: extras.mergeDecision(db) } : {}),
    ...(extras.copiesOf ? { copiesOf: extras.copiesOf } : {}),
    projectBranch,
    ...(extras.reviewGate ? { reviewGate: extras.reviewGate } : {}),
    ...(extras.gameChecks ? { gameChecks: extras.gameChecks } : {}),
    ...(extras.closePullRequest ? { closePullRequest: extras.closePullRequest } : {}),
    ...(extras.readPull ? { readPull: extras.readPull } : {}),
    ...(extras.mergedStory ? { mergedStory: extras.mergedStory } : {}),
    ...(extras.githubRead ? { githubRead: extras.githubRead } : {}),
    ...(extras.webRead ? { webRead: extras.webRead } : {}),
    ...(extras.githubWrite ? { githubWrite: extras.githubWrite } : {}),
    ...(extras.sendTakenIntegrationAsk
      ? { sendTakenIntegrationAsk: extras.sendTakenIntegrationAsk }
      : {}),
    ...(extras.sendWriteAsk ? { sendWriteAsk: extras.sendWriteAsk } : {}),
    ...(extras.personPlaces ? { personPlaces: extras.personPlaces } : {}),
    ...(extras.personTimeZone ? { personTimeZone: extras.personTimeZone } : {}),
    ...(extras.panelAskAnswered ? { panelAskAnswered: extras.panelAskAnswered } : {}),
    ...(extras.checkCi ? { checkCi: extras.checkCi } : {}),
    ...(extras.runbooks ? { runbooks: extras.runbooks } : {}),
    ...(extras.policyOf ? { policyOf: extras.policyOf } : {}),
    ...(extras.openChange ? { openChange: extras.openChange } : {}),
    ...(extras.completionPresentation
      ? { completionPresentation: extras.completionPresentation }
      : {}),
    ...(extras.prepareChange ? { prepareChange: extras.prepareChange } : {}),
    ...(extras.mergeCardSteps ? { mergeCardSteps: extras.mergeCardSteps } : {}),
    ...(extras.validateLocalStory ? { validateLocalStory: extras.validateLocalStory } : {}),
    ...(extras.checkChange ? { checkChange: extras.checkChange } : {}),
    ...(extras.readWorkflow ? { readWorkflow: extras.readWorkflow } : {}),
    ...(extras.downloadArtifact ? { downloadArtifact: extras.downloadArtifact } : {}),
    ...(extras.readCheckWatch ? { readCheckWatch: extras.readCheckWatch } : {}),
    ...(extras.readRunWatch ? { readRunWatch: extras.readRunWatch } : {}),
    ...(extras.readMainChecks ? { readMainChecks: extras.readMainChecks } : {}),
    ...(extras.classifier ? { classifier: extras.classifier } : {}),
    ...(extras.browsers ? { browsers: extras.browsers } : {}),
    ...(extras.load ? { load: extras.load } : {}),
    ...(extras.browsers || extras.taskCommands
      ? {
          taskCommands: extras.taskCommands ?? {
            grant: (taskId: string) => ({
              env: { HEYGM_AXI_KEY: `/channel/${taskId}.key` },
              path: ["/app/axi-bin"],
            }),
          },
        }
      : {}),
    // The whose-turn sort's record (S7c), wired exactly as services.ts
    // does: the row, then the wake inside the same call.
    recordSort: (input) => {
      sorts.push({ taskId: input.taskId, verdict: input.verdict, rule: input.rule });
      ledger.push(input.wake);
      ledgerFacts.push(input.facts);
      input.effect?.();
    },
    broadcastEvent: (event: GmEvent) => events.push(event),
    broadcastCards: (snapshot: Card[]) => {
      cards = snapshot;
      cardBroadcasts.push(snapshot);
    },
    broadcastThread: (thread) => threads.push(thread),
    prefillCard: (cardId, lifecycle, answers) => {
      cardDrafts.prefill(cardId, lifecycle, answers);
    },
    emptyCardField: (cardId) => cardDrafts.replied(cardId),
    keptCardDraft: (cardId) => cardDrafts.kept(cardId),
    giveBackCardDraft: (cardId, lifecycle, draft) =>
      void cardDrafts.giveBack(cardId, lifecycle, draft),
  });
  const hooks: GmHooks = {
    notifyOp: (wake, origin, ref) => {
      const line = served(wake);
      opWakes.push({ wake, origin, ...(ref ? { ref } : {}), line });
      return ops.push(line);
    },
    notifyPersonChoice: (wake) => ops.push(served(wake)),
    retryConverse: vi.fn(),
  };
  supervisor.setGmHooks(hooks);
  return {
    supervisor,
    projectBranch,
    events,
    ops,
    opWakes,
    sorts,
    ledger,
    ledgerFacts,
    cards: () => cards,
    cardBroadcasts,
    cardDrafts,
    threads,
    sessions: { open },
    workspace,
    realWorkspace,
    tasks,
    cardStore,
    inbox,
    // Named through its alias, so the type check can write out this return type.
    db: db as AppDatabase,
    specs,
    sessionSpecs,
    paths,
    repos,
    router,
  };
}

let servedLane: InboxStore | undefined;

/**
 * What the GM's drain serves for a wake: the envelope the inbox
 * stores, read back and rendered where it is served (docs/inbox.md, "The
 * wake envelope"). The hooks below collect this, so every assertion on a
 * wake's text is an assertion on the served text.
 */
export function served(wake: WakeBody): string {
  servedLane ??= new InboxStore(openInMemoryDatabase());
  const id = servedLane.enqueue(GM_RECIPIENT, wake, undefined, "agent");
  const row = servedLane.allFor(GM_RECIPIENT).find((entry) => entry.id === id);
  servedLane.ack([id]);
  if (!row) throw new Error("the wake was not recorded");
  return renderWake(row);
}

/**
 * Run the same deadline assertions without wall-clock sleeps. Date and
 * timeouts are controlled; real I/O, microtasks and intervals are untouched.
 * A test file calls this once at its top level; a case that needs real
 * scheduling switches back to real timers itself and then waits on facts
 * with `vi.waitFor`, since `tick` refuses the real clock.
 */
export function fakeStudioTimersEachTest(): void {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date", "setTimeout", "clearTimeout"] });
  });
  afterEach(() => {
    if (vi.isFakeTimers()) vi.clearAllTimers();
    vi.useRealTimers();
  });
}

/**
 * Lets the supervisor's work settle by moving the fake clock 80 ms: its
 * timers fire and its promise chains run between them. It never waits on
 * the real clock (docs/test-cohorts.md), so it refuses to run on real
 * timers: a file that ticks fakes them with `fakeStudioTimersEachTest`, and a
 * case on real timers waits on the fact it needs with `vi.waitFor`.
 */
export const tick = async (): Promise<void> => {
  if (!vi.isFakeTimers()) {
    throw new Error(
      "tick() moves the fake clock and never waits on the real one: call fakeStudioTimersEachTest() in this file, or wait on the fact with vi.waitFor.",
    );
  }
  await vi.advanceTimersByTimeAsync(80);
};

export async function reportTurn(helper: FakeHelper, taskId: string, text: string) {
  helper.emit({ type: "assistant_delta", taskId, text });
  helper.emit({ type: "turn_end", taskId });
  helper.finishPrompt();
  await tick();
}

export async function endTurn(helper: FakeHelper, taskId: string, text?: string): Promise<void> {
  if (text) helper.emit({ type: "assistant_delta", taskId, text });
  helper.emit({ type: "turn_end", taskId });
  helper.finishPrompt();
  await tick();
}

/**
 * The reviewer's typed review record for the head and evidence revision
 * assigned to its review: the verdict is this record, never a
 * line of the report. Its live-proof judgment defaults to the no-surface
 * one this lifecycle fixture's empty branch gets (`noSurfaceProof`).
 */
export function typedReview(
  tasks: TaskService,
  reviewId: string,
  input: Partial<Omit<Extract<KeptValidationInput, { kind: "review" }>, "kind">> & {
    code: "clear" | "findings" | "blocked";
  },
): Extract<KeptValidationInput, { kind: "review" }> {
  const review = tasks.get(reviewId);
  const head = review?.delivery?.headSha;
  const assignment = review?.delivery?.validationAssignment;
  if (!head || !assignment) throw new Error("the review has no assigned head");
  return {
    kind: "review",
    head,
    revision: assignment.revision,
    coverage: "complete",
    coverageReason: "No running surface exists in this lifecycle fixture.",
    effects: [],
    omitted: [],
    verdict: "no-surface",
    reason: "The reviewer accepts the empty branch's no-surface reason, not a live pass.",
    ...input,
  };
}

/** One reviewer turn: its typed review on the report tool, then the report text ending the turn. */
export async function reviewTurn(
  env: { tasks: TaskService; specs: HelperSpec[] },
  reviewer: FakeHelper,
  spec: number,
  reviewId: string,
  text: string,
  input: Parameters<typeof typedReview>[2],
) {
  await env.specs[spec]!.onReport!(text, undefined, {
    validation: typedReview(env.tasks, reviewId, input),
  });
  await reportTurn(reviewer, reviewId, text);
}

/**
 * The id of the person's newest line under a card: what an answer names in
 * answers_message, since only a line naming it ends their question (the
 * person's "Only a line that says it answers it; a handoff stays open").
 */
export function askedOn(supervisor: Pick<StudioSupervisor, "cards">, cardId: string) {
  return supervisor.cards.thread(cardId).messages.findLast((line) => line.who === "person")?.id;
}

export const METER_RISK: RiskDeclaration = {
  blast: { level: "low", why: "Two files in the meter" },
  behavior: { level: "low", why: "Corrects the unit" },
  undo: { level: "low", why: "A revert restores the old meter" },
  evidence: { level: "medium", why: "The meter test" },
  sensitivity: { level: "low", why: "No sign-in, data or release code" },
  novelty: { level: "low", why: "Edits the existing reading" },
  deps: { level: "low", why: "Nothing added" },
};

export const METER_ACTION: RequiredAction = {
  id: "reconnect-meter",
  target: "the meter",
  title: "Reconnect the meter after the update",
  consequence: "Until then the meter shows no new readings.",
  instructions: ["Open Settings and press Reconnect beside the meter."],
  criterion: "The meter shows a reading newer than the update.",
  prerequisites: [],
  completion: { kind: "manual", label: "I reconnected it" },
};

/** The settle effects a card action carries (cards/tasks/agents P1): the host resolves merge by posture. */
export const SETTLE_MERGE = { kind: "merge", after: "close" } as const;
export const SETTLE_DISCARD = { kind: "settle", mode: "discard" } as const;

/** The lifecycle fixtures need a valid completion outline, not a content recipe. */
export const completionBody = (after: string) =>
  completionCardBody(
    "<p>The user asked for this code change.</p>",
    "<p>The requested change is complete.</p>",
    "<p>The requested behavior was missing.</p>",
    after,
  );

export const settleWakes = (ops: string[]) =>
  ops.filter((line) => line.includes("the host settled it"));

/** A task's settle lines, oldest first: the click and its outcome on the task's record. */
export function settleLines(tasks: TaskService, taskId: string): string[] {
  return tasks
    .timeline(taskId)
    .filter((event) => event.kind === "note" && event.data?.feedOnce === SETTLE_FOLD)
    .map((event) => event.text);
}

/**
 * spawn v2 carries a structured intent instead of an authored brief; tests
 * that only need "some work text" put it in both goal and user words - the
 * host-rendered template then contains it, so content assertions hold.
 */
export function queuedGuidanceLines(tasks: TaskService, taskId: string) {
  return tasks.timeline(taskId).filter((event) => event.text === QUEUED_GUIDANCE_LINE);
}

export function intentOf(text: string): SpawnIntent {
  return { goal: text, userWords: text };
}

/** The card file a brief names for a source task, read back the way the helper opens it. */
export function handedCard(brief: string): { file: string; body: string } {
  const file = /open it to read the card:\n- (.+)/.exec(brief)?.[1];
  if (!file) throw new Error(`the brief names no card file:\n${brief}`);
  return { file, body: readFileSync(file, "utf8") };
}

/**
 * onCard's return can be a promise now that a merge decision on a
 * direct-pr task may clear a live CI gate first (`HelperCards.pendingCiGate`), but
 * none of these fixtures wire `checkCi`, so every call here stays the
 * synchronous string it always was. Fails loudly instead of silently
 * comparing a Promise if that assumption ever stops holding.
 */
export function syncCardId(
  id: string | { cardId: string } | Promise<unknown> | undefined,
): string | undefined {
  if (id instanceof Promise) {
    throw new Error("expected a synchronous card id in this fixture; got a pending CI gate");
  }
  // A write on someone else's card answers its typed result, which names the card.
  return typeof id === "object" ? id.cardId : id;
}

/** The bundled runbooks, read as the app serves them, with every switch on. */
export const bundledRunbooks = () =>
  new Runbooks(join(dirname(fileURLToPath(import.meta.url)), "../../resources/runbooks"), {
    getRunbookStates: () => ({}),
    setRunbookStates: () => {},
  });

/**
 * One computer that runs work, as the studio reads it: named, in reach unless
 * `ready` says otherwise, serving no account of its own and saying none,
 * and answering whatever else a case names in `fields`.
 */
export function workComputer(
  id: string,
  name: string,
  fields: Partial<Record<keyof StudioMachines, unknown>> = {},
): StudioMachines {
  return {
    computers: () => [id],
    ready: () => true,
    nameOf: () => name,
    placeOf: () => signInPlace({ name, onThisMac: false }),
    accountOf: () => undefined,
    signInsOf: async () => null,
    ...fields,
  } as unknown as StudioMachines;
}

/** The home's ledger wiring (`homeUsage.ts`, `homeStudio.ts`) on the harness's database. */
function usageLedgerOptions(
  db: ReturnType<typeof openInMemoryDatabase>,
  at: () => number,
): Pick<StudioSupervisorOptions, "recordUsage" | "latestUsage" | "cacheReadings"> {
  const store = new UsageStore(db);
  return {
    recordUsage: (input) => void store.record({ ...input, at: at() }),
    latestUsage: (taskId) => store.latestForTask(taskId),
    cacheReadings: (taskId, limit) => store.cacheReadings(taskId, limit),
  };
}
