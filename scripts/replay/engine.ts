/**
 * WI-19 - the replay engine behind `scripts/replay-person-session.ts`.
 *
 * A person session is replayed against the CURRENT host code: the real
 * GmAgent (its emit_card lint, ownership rules and ask capture) and
 * the real StudioSupervisor (the whose-turn sort, wake routing, closes,
 * hygiene) run over an in-memory database built by the app's own
 * migrations. Only the MODELS are recorded: every GM turn plays back
 * the tool calls the orchestrator made (studio_status, supervision_log,
 * check_pr_ci and the other read or outside-world tools answer from the
 * recording) and every helper turn plays back its recorded session.
 * Nothing reaches a provider, the network, or a real repository.
 *
 * Since S7c there is no recorded triage to play: what a report earns is the
 * whose-turn rule's answer over live state (`reportSort.ts`), so the
 * recording's own verdicts are history, not an input. What the replay
 * measures is exactly what a lint, prompt-wiring, tool or sort change does
 * to the same recorded decisions: a card the lint now refuses is not shown,
 * a wake the host no longer raises is never answered. A recorded answer is
 * matched to the wake the current code produces (same text, else the same
 * kind of wake about the same task); a wake with no recorded answer is
 * played as silence and counted under `fidelity`, never invented.
 *
 * Its parts sit beside it: the recording and the refs a recorded answer is
 * matched by (`./recording.ts`), the recorded inputs in playback order
 * (`./timeline.ts`), the id maps (`./ids.ts`), helpers' recorded sessions
 * (`./studio.ts`), recorded calls in today's vocabulary (`./translation.ts`)
 * and what the report observes (`./observations.ts`).
 *
 * Loaded through Vite's module runner by the CLI (core modules use path
 * aliases plain Node cannot resolve) and imported directly by vitest.
 */

import { isolatedWorkspace, unplayedProgram, wireIsolatedHost } from "./isolatedHost.ts";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { CardChoiceUnavailableError } from "../../src/core/orchestrator/cardActions.ts";
import { StudioSupervisor } from "../../src/core/orchestrator/studioSupervisor.ts";
import { helperSessionSpec } from "../../src/core/orchestrator/studioSession.ts";
import {
  actionTookEffect,
  type DeliveryNote,
} from "../../src/core/orchestrator/answerDelivery.ts";
import { emoteMark } from "../../src/core/orchestrator/emoteMarks.ts";
import { GmAgent } from "../../src/core/orchestrator/gmAgent.ts";
import { appPathsFor } from "../../src/core/paths.ts";
import {
  buildHelperSystemPrompt,
  buildGmSystemPrompt,
} from "../../src/core/pi/piResources.ts";
import { PI_CONTROL_PROFILE } from "../../src/core/pi/session.ts";
import type { BoundTool } from "../../src/core/session/tools.ts";
import type { ModelRuntime } from "../../src/core/pi/types.ts";
import type {
  ModelSession,
  SessionEvent,
  SessionFactory,
} from "../../src/core/session/session.ts";
import { CardStore } from "../../src/core/storage/cardStore.ts";
import { openInMemoryDatabase } from "../../src/core/storage/db.ts";
import {
  GM_RECIPIENT,
  InboxStore,
  WAKE_COALESCE_MS,
  wakeIdentity,
} from "../../src/core/storage/inboxStore.ts";
import { SettingsStore } from "../../src/core/storage/settingsStore.ts";
import { TaskLinkStore } from "../../src/core/storage/taskLinkStore.ts";
import { DecisionStore } from "../../src/core/storage/decisionStore.ts";
import { seedTask } from "../../src/core/tasks/seedTask.ts";
import { TaskService } from "../../src/core/tasks/taskService.ts";
import { RepoRegistry } from "../../src/core/workspace/repoRegistry.ts";
import { type Card, type CardAnswer, cardPresentation } from "../../src/shared/cards.ts";
import { resolveGmCardId } from "../../src/core/pi/cardTool.ts";
import { parseTasksQueryText } from "../../src/core/pi/taskTools.ts";
import { renderWake, type WakeFacts } from "../../src/core/orchestrator/wakes.ts";
import { GM_EMOTES } from "../../src/shared/emotes.ts";
import { UNSTATED_TURN_ERROR } from "../../src/shared/events.ts";
import { GM_SESSION_ID } from "../../src/shared/observe.ts";
import { cardIdFromEmitResult } from "../dispatch-corpus/cards.ts";
import { taskIdFromSpawnResult } from "../extract-dispatch-corpus.ts";
import {
  type CardPair,
  duplicatePairs,
  isQuestion,
  looksGarbled,
  type MetricScores,
  type ObservedCard,
  type ObservedQuestion,
  type ObservedApproval,
  type SessionObservation,
  approvalLabelKey,
  parseApprovalLabels,
  scoreSession,
} from "../interaction-metrics.ts";
import {
  emptyTables,
  numberColumn,
  type RecordedTables,
  readRecordedTables,
  stringColumn,
  type TableRow,
} from "../recorded-tables.ts";
import { recordedAllowances } from "./allowances.ts";
import { type PlayedTool, playedTools } from "./commandCalls.ts";
import { StudioPlayback } from "./studio.ts";
import { ReplayIds } from "./ids.ts";
import {
  CardObserver,
  excerpt,
  observedDispatches,
  replayedReviews,
  sha,
} from "./observations.ts";
import {
  type StudioRecording,
  type StudioSegment,
  factsWakeRef,
  gmPromptParts,
  type JsonRecord,
  type LiveWake,
  MATCH_LOOKAHEAD_MS,
  normalizeWording,
  type RecordedCall,
  type RecordedGmTurn,
  readStudioRecording,
  readGmRecording,
  refAliases,
  samePrefix,
  TASK_WAKE_KINDS,
  wakeRefAliases,
} from "./recording.ts";
import {
  RECORDED_CHOICE,
  type RecordedTimeline,
  recordedDelivery,
  recordedTimeline,
  SPAWN_TOOLS,
  type TimelineEvent,
} from "./timeline.ts";
import {
  legacyStateOf,
  recordedActions,
  recordedAttribution,
  recordedQuestions,
  recordedShape,
  seededShape,
} from "./translation.ts";
import { type ReplayWindow, windowTables } from "./window.ts";

export type ReplaySources = {
  /** The session's name in reports and in the baseline file. */
  name: string;
  /** The GM's rolling session transcripts. */
  orchestratorFiles: string[];
  /** Recorded task id -> that helper's session transcripts. */
  helperFiles: Record<string, string[]>;
  /**
   * The retired supervision session's transcripts. Still discovered so an
   * existing fixture directory loads unchanged; nothing replays them.
   */
  supervisionFiles: string[];
  /** gm.db, or a scrubbed tables.json dump. */
  tablesPath: string | null;
  /** Replay only this stretch of the recording (`--from` / `--to`, `./window.ts`). */
  window?: ReplayWindow | null;
  /**
   * The hand-scored plain-language labels (roadmap 1.5), one row per card
   * read: `tests/fixtures/plain-language/labels.jsonl` by default. A card
   * with no row scores as unknown.
   */
  plainLabels?: string | null;
  /**
   * The hand-labelled person choices (the plan-to-build handoff), one row
   * per card and action: `tests/fixtures/approval-labels/labels.jsonl` by
   * default. A choice with no row is not scored.
   */
  approvalLabels?: string | null;
};

/**
 * Why a recorded helper turn never played: the input it answered never
 * reached it under the current host (`docs/replay-harness.md`, "Helper
 * turns").
 */
export type UnplayedStudioReason =
  /** The GM turn whose spawn started the helper never played. */
  | "spawn-not-played"
  /** The replay never started the helper for any other reason. */
  | "not-started"
  /** It answered the person's choice on a card the replay never showed. */
  | "card-not-shown"
  /** It answered the person's thread reply under a card the replay never showed, or one the host refused. */
  | "reply-not-delivered"
  /** It answered a GM steer whose recorded turn never played. */
  | "steer-not-played"
  /** It answered a GM steer whose turn played, but whose words never reached it within ten minutes of its recorded moment. */
  | "steer-not-received"
  /** None of the above: an input the replay never served, with no named cause. */
  | "unserved";

/** An escalation the replay saw; `kind` and `task` are null on a prose wake, which carries no typed facts. */
export type ObservedEscalation = {
  handled: boolean;
  scored: boolean;
  wake: string;
  kind: WakeFacts["kind"] | null;
  task: string | null;
};

export type SessionReport = {
  session: string;
  /** The window the recording was trimmed to, as ISO times; null for the whole recording. */
  window: { from: string | null; to: string | null } | null;
  provenance: {
    gm_prompt_sha: string;
    helper_prompt_sha: string;
  };
  /** How much of the recording the current code actually exercised. */
  fidelity: {
    recorded_person_turns: number;
    replayed_person_turns: number;
    recorded_op_turns: number;
    played_op_turns: number;
    unrecorded_gm_wakes: number;
    helper_sessions: number;
    /** Every turn the helpers' recordings hold, and those the replay played. */
    recorded_helper_turns: number;
    played_helper_turns: number;
    unrecorded_helper_turns: number;
    missing_tools: string[];
    skipped_card_resolutions: number;
    /** The person's replies in card threads, and those the current host never took. */
    recorded_thread_replies: number;
    skipped_thread_replies: number;
    /** The folds the GM's recording holds, and those its replayed session went through. */
    recorded_folds: number;
    replayed_folds: number;
    settle_timeouts: number;
  };
  metrics: MetricScores;
  details: {
    /** Person turns in playback order, with their recorded timestamps. */
    person_turn_order: { at: string; user: string }[];
    /** Recorded choices current admission refuses; never force them through. */
    refused_card_choices: string[];
    /** Recorded resolutions that were the emitter's own close_card, by title: never person inputs. */
    withdrawn_cards: string[];
    /** Recorded resolutions written by task retirement, by title: host output, never choices. */
    retired_cards: string[];
    /** Every recorded helper turn the replay never played, by helper and turn, and why. */
    unplayed_helper_turns: {
      helper: string;
      turn: number;
      at: string;
      reason: UnplayedStudioReason;
    }[];
    lock_refusals: { tool: string; task: string | null }[];
    duplicate_pairs: { task: string | null; first: string; second: string; similarity: number }[];
    /** `scored` is false when the recording carries no answer for this wake. */
    escalations: ObservedEscalation[];
    unrecorded_wakes: string[];
    /**
     * What each by-key task read the GM played said of the person's
     * newest choice there: the action, the answers sent with it and the words
     * or markup of the offer they were given on, where the read carries it.
     */
    choice_reads: {
      task: string | null;
      action: string;
      answers: readonly CardAnswer[];
      offer: string | null;
    }[];
    unanswered_questions: string[];
    closed_with_worktree: string[];
    /**
     * Every labelled choice the recording answered, by its recorded card:
     * the plan it was about (its recorded key) and the builders grounded on
     * that plan the answering turn started.
     */
    approvals: {
      card: string;
      choice: string;
      builds: boolean;
      plan: string | null;
      grounded_starts: number;
    }[];
    /**
     * Every program the replayed GM filed, in
     * filing order: its title, whether it sits under a parent, the bound it
     * proposed, and whether the host's runner started it. Its script never
     * runs here (`unplayedProgram`), so it has no parts.
     */
    programs: { title: string; parent: boolean; bound: number; started: boolean }[];
    /** The host-stamped task shape, for replaying deliverable declarations. */
    task_shapes: {
      title: string;
      deliverable: string | null;
      kind: string | null;
      /** The effort named for the task, Persistent included, or null when none is. */
      reasoning: string | null;
    }[];
  };
};

/**
 * Tools whose answer comes from the recording instead of running. The
 * replay binds no app dispatcher, so the action catalog's look and change
 * answer as recorded, like the repo tools they replaced, which recordings
 * from before the catalog still name. It binds no preferences writer, plugin
 * installer or knowledge store either: `personalize`, `install_plugin` and
 * the knowledge pair answer as recorded too, as does `story`, whose pages it
 * does not hold, and so does the integrations
 * pair, which reaches GitHub through the person's sign-in. `check_pr_ci` is
 * retired and answers as recorded for the same reason. No call is live in a
 * replay, so `say_on_call` answers as recorded too.
 */
const RECORDED_ANSWER_TOOLS = new Set([
  "studio_status",
  "supervision_log",
  "check_pr_ci",
  "locate_project",
  "app_state",
  "app_change",
  "setup_repo",
  "configure_repo",
  "unregister_repo",
  "schedule_prompt",
  "cancel_schedule",
  "personalize",
  "install_plugin",
  "knowledge",
  "record_knowledge",
  "story",
  "integrations",
  "use_integration",
  "ask_secret",
  "give_secret",
  "say_on_call",
]);

/** The GM's emote tool, retired when its emote became a mark in its words. */
const RETIRED_EMOTE_TOOL = "emote";

/** A successful call to one of these is the GM acting on a wake. */
const ACTION_TOOLS = new Set([
  "steer_helper",
  "interrupt_helper",
  "settle_task",
  "spawn_helper",
  "create_task",
  "update_task",
  "link_tasks",
  "recall_decision",
  "close_card",
  "app_change",
]);

/**
 * The pre-WI-4 claim refusal, as the recording and any regression word it.
 * S7c retired the claim that produced it, so nothing in the current code
 * can say this; the count is the guard that keeps it that way.
 */
const LOCK_REFUSAL = /being triaged by fleet supervision|try again in a moment/i;
const REFUSAL_TEXT =
  /^(refused|could not|cannot|can't|unable|not allowed)\b|answer ownership conflict|being triaged|try again in a moment/i;

/**
 * Whether a played call was the GM acting. A refusal never is, and
 * `app_change` answers its refusals and its Settings handover in words, so
 * only its applied answer - the action and the value it now holds - acts.
 */
function playedAction(name: string, text: string, refused: boolean): boolean {
  if (!ACTION_TOOLS.has(name) || refused) return false;
  if (name !== "app_change") return true;
  try {
    const applied = JSON.parse(text) as unknown;
    return (
      typeof applied === "object" &&
      applied !== null &&
      typeof (applied as JsonRecord).action === "string" &&
      "current" in applied
    );
  } catch {
    return false;
  }
}

const TICK_MS = 60_000;
const SETTLE_LIMIT_MS = 5_000;

// --------------------------------------------------------------------------
// The virtual clock: recorded time, advancing in real time between events
// --------------------------------------------------------------------------

class ReplayClock {
  private readonly realNow = Date.now;
  private offset = 0;
  private installed = false;

  now = (): number => this.realNow.call(Date) + this.offset;

  install(at: number): void {
    this.offset = at - this.realNow.call(Date);
    Date.now = this.now;
    this.installed = true;
  }

  /**
   * Never backwards: real work between events keeps the clock moving. It
   * answers the moment it moved to: `at`, or the clock's own time when that
   * work ran past it.
   */
  advanceTo(at: number): number {
    const now = this.now();
    if (at <= now) return now;
    this.offset = at - this.realNow.call(Date);
    return at;
  }

  restore(): void {
    if (this.installed) Date.now = this.realNow;
    this.installed = false;
  }
}

const realSleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

type PlayedTurn = {
  cardsShown: string[];
  actions: number;
  spawned: boolean;
  /** What the recording shows took effect (or was refused) after the person's message, in order. */
  delivery: DeliveryNote[];
};

/** A labelled choice a turn is about to answer, with what was started before it. */
type PendingApproval = {
  card: string;
  choice: string;
  builds: boolean;
  plan: string | null;
  before: Set<string>;
};

class Replay {
  private readonly clock = new ReplayClock();
  private readonly dir = mkdtempSync(join(tmpdir(), "heygm-replay-"));
  private readonly db = openInMemoryDatabase();
  private readonly tasks = new TaskService({ db: this.db, strict: true });
  private readonly paths = appPathsFor(this.dir);
  private readonly repos = new RepoRegistry(this.db, this.paths.fleetDir);
  private readonly inbox = new InboxStore(this.db);
  private readonly ledger = new DecisionStore(this.db);
  private readonly settings = new SettingsStore(this.db);
  private supervisor!: StudioSupervisor;
  private gm!: GmAgent;
  /** The prompt the replayed GM was served: its commands' list is part of it. */
  private gmPromptSha: string | undefined;
  /**
   * The wakes the whose-turn rule escalated this run (S7c). The rule's
   * `person` verdict IS the escalation now - the retired session's
   * "fleet event escalated to you" prefix has no writer - so the op-turn
   * loop scores a payload as an escalation when the rule recorded it.
   */
  /** A `person` sort's wake with no typed facts, by its words. */
  private readonly ruleEscalations = new Set<string>();
  /** A `person` sort's typed wake, by its identity (P6): what the GM is served is that row. */
  private readonly escalatedWakes = new Set<string>();

  /** The task rows that existed before the session, seeded rather than commissioned. */
  private readonly seeded = new Set<string>();
  private readonly ids = new ReplayIds();
  private pendingSpawnAlias: string | null = null;
  /** GM turns still playing; a helper's turns count in `studioPlayback.inflight`. */
  private inflight = 0;
  /** Streams words into the replayed GM session, once it is open. */
  private streamGm: ((text: string) => void) | undefined;

  private readonly personTurns: RecordedGmTurn[] = [];
  /** The person's thread replies the replay never delivered, with the helper whose card they were under. */
  private readonly skippedReplies: { taskAlias: string | null; text: string }[] = [];
  private readonly opTurns: RecordedGmTurn[] = [];
  private readonly folds: number[] = [];
  /** Folds the replayed GM session; undefined until that session opens. */
  private foldGm: (() => void) | undefined;
  private readonly personPlays = new Map<RecordedGmTurn, PlayedTurn>();
  private readonly personTurnOrder: RecordedGmTurn[] = [];
  private readonly pendingPersonSteers: string[] = [];
  private readonly studio = new Map<string, StudioRecording>();
  private tables!: RecordedTables;
  /** What the recording says happened, read once before it plays (`./timeline.ts`). */
  private recorded!: RecordedTimeline;

  private readonly fidelity: SessionReport["fidelity"] = {
    recorded_person_turns: 0,
    replayed_person_turns: 0,
    recorded_op_turns: 0,
    played_op_turns: 0,
    unrecorded_gm_wakes: 0,
    helper_sessions: 0,
    recorded_helper_turns: 0,
    played_helper_turns: 0,
    unrecorded_helper_turns: 0,
    missing_tools: [],
    skipped_card_resolutions: 0,
    recorded_thread_replies: 0,
    skipped_thread_replies: 0,
    recorded_folds: 0,
    replayed_folds: 0,
    settle_timeouts: 0,
  };
  private readonly observed = {
    opWakes: 0,
    guidanceQueuedWakes: 0,
    wakesAfterCancel: 0,
    spawnStartFailures: 0,
    escalations: [] as ObservedEscalation[],
    lockRefusals: [] as { tool: string; task: string | null }[],
    unrecordedWakes: [] as string[],
    choiceReads: [] as SessionReport["details"]["choice_reads"],
    approvals: [] as (ObservedApproval & { card: string; choice: string; plan: string | null })[],
  };

  private readonly studioPlayback = new StudioPlayback({
    ids: this.ids,
    studio: this.studio,
    fidelity: this.fidelity,
    steersTo: (alias) => this.recorded.steers.get(alias) ?? [],
    pendingSpawnAlias: () => this.pendingSpawnAlias,
    aliasTask: (recorded, replay) => this.aliasTask(recorded, replay),
    recordedAnswer: (args, ids) => this.recordedAnswer(args, ids),
  });

  constructor(
    private readonly sources: ReplaySources,
    private readonly gmCommands: boolean,
  ) {}

  async run(): Promise<SessionReport> {
    this.load();
    this.recorded = recordedTimeline({
      personTurns: this.personTurns,
      opTurns: this.opTurns,
      folds: this.folds,
      studio: this.studio,
      tables: this.tables,
    });
    this.fidelity.recorded_thread_replies = this.recorded.threadReplies;
    const timeline = this.recorded.events;
    const startAt = timeline[0]?.at ?? 0;
    this.clock.install(startAt);
    try {
      this.wire();
      await this.seedBefore(Math.min(startAt, this.recorded.begins));
      await this.supervisor.watch.reconcileFleetHygiene();
      await this.settle();
      let lastTick = startAt;
      for (const event of timeline) {
        const at = this.clock.advanceTo(event.at);
        if (at - lastTick >= TICK_MS) {
          lastTick = at;
          await this.tick(at);
        }
        await this.apply(event);
        await this.settle();
      }
      await this.flush();
      return this.report();
    } finally {
      this.gm?.dispose();
      this.supervisor?.disposeAll();
      this.clock.restore();
      rmSync(this.dir, { recursive: true, force: true });
    }
  }

  private load(): void {
    const window = this.sources.window ?? null;
    this.tables = windowTables(
      this.sources.tablesPath ? readRecordedTables(this.sources.tablesPath) : emptyTables(),
      window,
    );
    const recording = readGmRecording(this.sources.orchestratorFiles, window);
    this.personTurns.push(...recording.person);
    this.opTurns.push(...recording.op);
    this.folds.push(...recording.folds);
    this.fidelity.recorded_folds = this.folds.length;
    this.fidelity.recorded_person_turns = this.personTurns.length;
    this.fidelity.recorded_op_turns = this.opTurns.length;
    for (const [alias, files] of Object.entries(this.sources.helperFiles)) {
      this.studio.set(alias, readStudioRecording(alias, files, window));
    }
    this.fidelity.helper_sessions = this.studio.size;
    this.fidelity.recorded_helper_turns = [...this.studio.values()].reduce(
      (sum, recording) => sum + recording.segments.length,
      0,
    );
  }

  private wire(): void {
    const workspace = isolatedWorkspace(this.paths, true);
    // The replay's one session factory: a session with the coding set is a
    // helper's recorded session, any other the GM's recorded turns.
    const sessions: SessionFactory = {
      backend: "pi",
      controlProfile: PI_CONTROL_PROFILE,
      open: async (spec) => {
        if (spec.builtins === "coding") return this.studioPlayback.open(spec);
        this.gmPromptSha = sha(spec.instructions.base);
        return this.gmSession(spec.tools);
      },
    };
    const cardStore = new CardStore(this.db);
    const studioOptions: ConstructorParameters<typeof StudioSupervisor>[0] = {
      sessions: { pi: sessions },
      bind: async () => ({ backend: "pi", runtime: {} as ModelRuntime }),
      // The helper preset, keeping each helper's callbacks for its
      // recorded tool calls to play into.
      sessionSpec: (helper, binding) => {
        this.studioPlayback.specs.set(helper.taskId, helper);
        return helperSessionSpec(this.paths, helper, binding);
      },
      workspace,
      repos: this.repos,
      tasks: this.tasks,
      cardStore,
      inbox: this.inbox,
      paths: this.paths,
      mergePullRequest: async () => ({ ok: true, text: "merged (replay)" }),
      programProcess: unplayedProgram,
      hasRunningJobs: (taskId) => this.studioPlayback.hasRunningJobs(taskId),
      // The whose-turn sort's record (S7c), exactly as services.ts wires
      // it, plus the set the escalation metric reads: an escalation is a
      // `person` verdict now, not a prefix in the wake's wording.
      recordSort: ({ taskId, wake, facts, verdict, summary, rule, wakeKind, effect }) => {
        this.ledger.transaction(() => {
          this.ledger.recordSort({ taskId, wake, facts, verdict, summary, rule, wakeKind });
          effect?.();
        });
        if (verdict !== "person") return;
        if (facts) this.escalatedWakes.add(wakeIdentity({ facts }, wakeKind));
        else this.ruleEscalations.add(wake);
      },
      broadcastEvent: () => {},
      broadcastCards: () => {},
      ...recordedAllowances(this.tables, { settings: this.settings, decisions: this.ledger }),
    };
    const selfSourceDir = join(this.dir, "self-source");
    mkdirSync(selfSourceDir, { recursive: true });
    const seatOptions: Omit<ConstructorParameters<typeof GmAgent>[0], "supervisor"> = {
      paths: this.paths,
      inbox: this.inbox,
      settings: this.settings,
      modelRuntime: {} as ModelRuntime,
      availableModels: () => [{ provider: "replay", id: "recorded" }],
      quotaModels: () => undefined,
      quotaLine: () => "replay",
      repos: this.repos,
      tasks: this.tasks,
      broadcastEvent: () => {},
      selfSourceDir,
      supervisionLog: (limit) => this.ledger.recent(limit),
      flagMissedEscalation: (input) => this.ledger.flagMissedEscalation(input),
      // The person's duplicate label lands on the replay's own card, as
      // services.ts wires it, so the duplicate metric counts it.
      flagDuplicate: (input) => this.supervisor.flagDuplicate(input),
      seats: { pi: sessions },
      appToolCommands: () => this.gmCommands,
    };
    const host = wireIsolatedHost(studioOptions, seatOptions);
    this.supervisor = host.supervisor;
    this.gm = host.gm;
  }

  /** Repos the recorded context block names, adopted from empty folders under the recorded names. */
  private async ensureRepos(fleet: RecordedGmTurn["fleet"]): Promise<void> {
    for (const repo of fleet?.repos ?? []) {
      if (this.ids.toReplay.has(repo.id)) continue;
      const path = join(this.dir, "repos", repo.name);
      mkdirSync(path, { recursive: true });
      // Where it lived (git integration PR 1.1): every recording predates
      // the forge seam, when a proposed change could only go to GitHub, so
      // a recorded direct-pr project lived there. Give its folder that
      // origin before adopting it, so the host renders what it rendered.
      if (repo.delivery === "direct-pr") {
        execFileSync("git", ["init", "-q", "-b", "main", path]);
        execFileSync("git", [
          "-C",
          path,
          "remote",
          "add",
          "origin",
          `https://github.com/replay/${repo.name}.git`,
        ]);
      }
      const { repo: view } = await this.repos.setup({ kind: "adopt", path, name: repo.name });
      this.repos.configure(view.id, {
        delivery: repo.delivery === "direct-pr" ? "direct-pr" : "local-only",
        autonomy: repo.autonomy,
      });
      this.ids.alias(repo.id, view.id);
    }
  }

  /** Task rows that existed before the session, driven through the one writer. */
  private async seedBefore(startAt: number): Promise<void> {
    const firstFleet = this.personTurns.find((turn) => turn.fleet)?.fleet ?? null;
    await this.ensureRepos(firstFleet);
    for (const row of this.tables.tasks) {
      const id = stringColumn(row, "id");
      const created = numberColumn(row, "created_at");
      if (!id || created === null || created >= startAt) continue;
      // The tables hold each row as it stood at export. A row whose own
      // start time falls after the replay begins was still waiting then.
      const startedAt = numberColumn(row, "started_at");
      const legacy: ReturnType<typeof legacyStateOf> =
        startedAt !== null && startedAt > startAt
          ? { status: "queued", worktree: false }
          : legacyStateOf(row);
      if (!legacy) continue;
      const repoId = stringColumn(row, "repo_id");
      // How the row starts and the work's declared facts (its basis among
      // them) as the record held them: an on-request row must not start on
      // the replay's first sweep, and a builder planned behind a plan stays
      // grounded on it.
      const startPolicy = stringColumn(row, "start_policy");
      const shape = seededShape(stringColumn(row, "shape_json"));
      seedTask(this.tasks, {
        id,
        title: stringColumn(row, "title") ?? "Recorded task",
        kind: "work",
        status: legacy.status,
        ...(startPolicy === "on-request" ? { startPolicy } : {}),
        ...(shape ? { shape } : {}),
        createdAt: created,
        repoId: repoId ? (this.ids.toReplay.get(repoId) ?? null) : null,
        worktreeDir: legacy.worktree ? join(this.paths.worktreesDir, id) : "",
        branch: legacy.worktree ? `heygm/task-${id}` : "",
      });
      this.ids.alias(id, id);
      this.seeded.add(id);
      const key = stringColumn(row, "key");
      const seededKey = this.tasks.get(id)?.key;
      if (key && seededKey) this.ids.alias(key, seededKey);
    }
  }

  private aliasTask(recorded: string, replay: string): void {
    this.ids.alias(recorded, replay);
    const recordedKey = this.tables.tasks.find((row) => stringColumn(row, "id") === recorded);
    const key = recordedKey ? stringColumn(recordedKey, "key") : null;
    const replayKey = this.tasks.get(replay)?.key;
    if (key && replayKey) this.ids.alias(key, replayKey);
  }

  private gmSession(served: readonly BoundTool[]): ModelSession {
    const tools = playedTools(served);
    const listeners = new Set<(event: SessionEvent) => void>();
    this.streamGm = (text) => {
      const event: SessionEvent = { type: "assistant_delta", taskId: GM_SESSION_ID, text };
      for (const listener of listeners) listener(event);
    };
    this.foldGm = () => {
      for (const listener of listeners) listener({ type: "context_compacted" });
    };
    let streaming = false;
    const endTurn = (closing: { text: string; failed: boolean; error: string | null }) => {
      const taskId = GM_SESSION_ID;
      const text = closing.text.trim();
      const events: SessionEvent[] = [
        ...(closing.failed
          ? [{ type: "turn_failed" as const, taskId, error: closing.error || UNSTATED_TURN_ERROR }]
          : []),
        { type: "turn_end", taskId },
        { type: "turn_closed", ...(text ? { text } : {}) },
      ];
      for (const event of events) {
        for (const listener of listeners) listener(event);
      }
    };
    return {
      sessionId: "replay-gm",
      controlProfile: PI_CONTROL_PROFILE,
      // The recorded turns are the record: the replay keeps none of its own.
      resume: () => undefined,
      recordPath: () => undefined,
      isStreaming: () => streaming,
      modelRef: () => ({ provider: "replay", id: "recorded" }),
      modelLabel: () => undefined,
      subscribe: (listener) => {
        listeners.add(listener);
        return () => listeners.delete(listener);
      },
      prompt: async (text) => {
        streaming = true;
        this.inflight += 1;
        // The recorded model read each input it played, as a live session
        // says: the host takes the person's authority only from messages the
        // turn read (docs/task-capture.md, "Mechanics").
        const read = (input: string) => {
          const event: SessionEvent = {
            type: "input_read",
            textSha256: createHash("sha256").update(input).digest("hex"),
          };
          for (const listener of listeners) listener(event);
        };
        try {
          read(text);
          endTurn(await this.onGmPrompt(text, tools));
          while (this.pendingPersonSteers.length > 0) {
            const steer = this.pendingPersonSteers.shift() as string;
            read(steer);
            endTurn(await this.onGmPrompt(steer, tools));
          }
        } finally {
          streaming = false;
          this.inflight -= 1;
        }
      },
      steer: async (text) => {
        // The recorded model has already stopped reading. Refuse instead
        // of accepting into a closed prompt: steerRecorded keeps the inbox
        // row pending, and the host drains it when this turn closes.
        if (!streaming) throw new Error("The replay prompt has finished reading steers");
        this.pendingPersonSteers.push(text);
      },
      // If a prompt exits with unread steers, hand ownership back to the
      // host once instead of keeping them for an unrelated later prompt.
      takeUndeliveredSteers: () => this.pendingPersonSteers.splice(0),
      // The recorded turns ran at whatever level they ran at, on whatever
      // instructions they were served.
      setThinkingLevel: () => {},
      reasoning: () => undefined,
      serveInstructions: () => {},
      takeRenewal: () => undefined,
      servedState: () => undefined,
      abort: async () => {},
      detach: async () => {},
      dispose: () => {},
      closed: async () => {},
    };
  }

  /**
   * Count the operational wakes a person turn carried (WI-13): the text
   * before its [user] line holds the pending `[gm-op]` payloads the turn
   * absorbed. They are not a standalone op wake, but an escalation among them
   * still reached the GM, so it is scored like any other - `handled`
   * from this person turn's own play. The leading context (never `[gm-op]`)
   * is skipped.
   *
   * A live wake is read by its typed facts (P6; `liveWakes`), and only a
   * prose one by its WORDING, which is how the recorded half is read: the
   * recordings are text, carry no stamped origin, and stay text. The facts
   * speak the recorded half's vocabulary (`factsWakeRef`), so the two halves
   * still meet. None of this is origin classification: the product
   * classifies by `ServedOrigin` alone.
   */
  private countCarriedWakes(wakes: LiveWake[], handled: boolean): void {
    for (const wake of wakes) {
      if (!wake.facts && !wake.payload.startsWith("[gm-op]")) continue;
      this.countWakeFacts(wake);
      if (this.isEscalation(wake)) {
        // Carried by a person turn: that turn's own play IS the answer.
        this.observed.escalations.push(this.escalation(wake, handled, true));
      }
    }
  }

  /** One escalation as the report lists it, with its typed kind and recorded task when a typed wake carries them (P6). */
  private escalation(wake: LiveWake, handled: boolean, scored: boolean): ObservedEscalation {
    const { facts } = wake;
    const task = facts && "task" in facts && "id" in facts.task ? facts.task.id : null;
    return {
      handled,
      scored,
      wake: excerpt(this.ids.normalize(wake.payload)),
      kind: facts?.kind ?? null,
      task: task === null ? null : (this.ids.toRecorded.get(task) ?? task),
    };
  }

  /**
   * The frustration counters one live wake moves: a guidance-queued wake,
   * and a wake about a task already closed. A typed wake is read by its
   * facts (P6) - no kind the host composes today is a guidance-queued wake
   * - and a prose one by its words, as the recordings are.
   */
  private countWakeFacts(wake: LiveWake): void {
    const { facts, payload } = wake;
    if (!facts && /guidance queued|is being delivered now/i.test(payload)) {
      this.observed.guidanceQueuedWakes += 1;
    }
    const taskId = facts
      ? TASK_WAKE_KINDS.has(facts.kind) && "task" in facts && "id" in facts.task
        ? facts.task.id
        : undefined
      : /escalated to you|reported on task|'s turn on task/.test(payload)
        ? /task ([A-Za-z0-9_-]{6,})/.exec(payload)?.[1]
        : undefined;
    const record = taskId ? this.tasks.get(taskId) : undefined;
    if (record && TaskService.isClosed(record)) this.observed.wakesAfterCancel += 1;
  }

  /**
   * An escalation is a wake the host decided the GM must answer.
   * Two writers, because a replay mixes eras: the whose-turn rule's own
   * `person` verdict (S7c - the record says so, not the wording), read by
   * the typed wake's identity (P6), and the retired supervision session's
   * prefix, which pre-S7c recordings carry.
   */
  private isEscalation(wake: LiveWake): boolean {
    if (wake.facts) {
      return this.escalatedWakes.has(wakeIdentity({ facts: wake.facts }, wake.origin));
    }
    return (
      this.ruleEscalations.has(wake.payload) ||
      /^\[gm-op\] fleet event escalated to you/.test(wake.payload)
    );
  }

  /**
   * The turn's wakes joined to the rows they were served from - the rows
   * the GM still holds, awaiting their ack - so each is classified
   * by its typed facts (P6). The session hears only the framed text, and a
   * served wake is its row's rendering byte for byte (the one renderer), so
   * the join is by those bytes; a wake no row renders is read by its words.
   */
  private liveWakes(payloads: string[]): LiveWake[] {
    const rows = this.inbox.inFlight(GM_RECIPIENT);
    return payloads.map((payload) => {
      const at = rows.findIndex((row) => renderWake(row).trim() === payload);
      const row = at >= 0 ? rows.splice(at, 1)[0] : undefined;
      return { payload, facts: row?.facts ?? null, origin: row?.origin ?? null };
    });
  }

  /** The refs a live wake may be matched by: its facts' kind and task, else its words'. */
  private liveRefs(wake: LiveWake, normalized: string): string[] {
    if (!wake.facts) return wakeRefAliases(normalized).filter((ref) => !ref.endsWith(":"));
    const ref = factsWakeRef(wake.facts, (text) => this.ids.normalize(text));
    return ref ? refAliases(ref) : [];
  }

  private async onGmPrompt(
    text: string,
    tools: Map<string, PlayedTool>,
  ): Promise<{ text: string; failed: boolean; error: string | null }> {
    const parts = gmPromptParts(text);
    if (parts.user !== null) {
      const user = parts.user;
      const choiceRow = this.inbox.inFlight(GM_RECIPIENT).find(
        (row) => row.origin === "person" && row.facts?.kind === "card-choice" &&
          renderWake(row).replace(/^\[user\]\n/, "").trim() === user,
      );
      if (choiceRow?.facts?.kind === "card-choice") {
        const facts = choiceRow.facts;
        const ref = factsWakeRef(facts, (word) => this.ids.normalize(word));
        const turn = [...this.recorded.cardChoiceTurns, ...this.opTurns].find(
          (candidate) => !candidate.consumed &&
            (this.recorded.cardChoiceTurns.has(candidate)
              ? candidate.user.startsWith(`${facts.choice.label}\nChoice on card "${facts.card.title}"`)
              : ref !== null && candidate.refs.includes(ref)),
        );
        if (!turn) {
          this.fidelity.unrecorded_gm_wakes += 1;
          return { text: "", failed: false, error: null };
        }
        turn.consumed = true;
        if (this.recorded.cardChoiceTurns.has(turn)) {
          this.fidelity.replayed_person_turns += 1;
          this.personTurnOrder.push(turn);
        } else this.fidelity.played_op_turns += 1;
        await this.ensureRepos(turn.fleet);
        const approvals = this.pendingApprovals([facts]);
        await this.playCalls(turn.calls, tools);
        this.settleApprovals(approvals);
        return { text: turn.closing, failed: turn.failed, error: turn.error };
      }
      const turn = this.personTurns.find((candidate) => !candidate.consumed && candidate.user === user);
      if (!turn) return { text: "", failed: false, error: null };
      turn.consumed = true;
      this.fidelity.replayed_person_turns += 1;
      this.personTurnOrder.push(turn);
      await this.ensureRepos(turn.fleet);
      const approvals = this.pendingApprovals(
        this.liveWakes(parts.payloads).map((wake) => wake.facts),
      );
      const play = await this.playCalls(turn.calls, tools);
      this.settleApprovals(approvals);
      this.personPlays.set(turn, play);
      // The wake diet (WI-13): a person turn carries the pending operational
      // wakes before its [user] line, so those escalations DID reach the
      // GM - count them as escalations (handled by this turn's play),
      // just not as a standalone op wake. Without this the carry would look
      // like escalations simply vanishing.
      this.countCarriedWakes(
        this.liveWakes(parts.payloads),
        play.cardsShown.length > 0 || play.actions > 0,
      );
      return { text: turn.closing, failed: turn.failed, error: turn.error };
    }

    const wakes = this.liveWakes(parts.payloads);
    const matched: RecordedGmTurn[] = [];
    const answered: (WakeFacts | null)[] = [];
    const escalations: { wake: LiveWake; scored: boolean }[] = [];
    // The wake diet (WI-13) is measured in interruptions, not facts: an
    // operational drain that hears several wakes together is ONE wake of the
    // GM, matching the report's "turns on operations" framing. The
    // per-payload loop below still counts every distinct fact (guidance,
    // wakes-after-cancel, escalations) and matches each to its recorded turn.
    if (wakes.length > 0) this.observed.opWakes += 1;
    for (const wake of wakes) {
      const payload = wake.payload;
      this.countWakeFacts(wake);
      const escalated = this.isEscalation(wake);
      const normalized = this.ids.normalize(payload);
      const refs = this.liveRefs(wake, normalized);
      const horizon = Date.now() + MATCH_LOOKAHEAD_MS;
      const open = this.opTurns.filter(
        (turn) => !turn.consumed && !matched.includes(turn) && turn.at <= horizon,
      );
      const found =
        open.find((turn) => turn.normalized.includes(normalized)) ??
        open.find((turn) => turn.normalized.some((text) => samePrefix(text, normalized))) ??
        open.find((turn) => refs.some((ref) => turn.refs.includes(ref)));
      if (found) {
        matched.push(found);
        answered.push(wake.facts);
        if (escalated) escalations.push({ wake, scored: true });
      } else {
        // No recorded answer: the recording cannot say what the GM
        // would have done, so this counts under fidelity and is NOT scored
        // for precision. An unanswerable escalation is unknown, never a
        // failure - the same denominator rule the rigor metrics keep.
        if (escalated) escalations.push({ wake, scored: false });
        this.fidelity.unrecorded_gm_wakes += 1;
        this.observed.unrecordedWakes.push(excerpt(normalized));
      }
    }
    let played: PlayedTurn = { cardsShown: [], actions: 0, spawned: false, delivery: [] };
    let closing = { text: "", failed: false, error: null as string | null };
    // A labelled choice among the drained wakes is answered by the turns
    // the drain played; one with no recorded answer stays unknown.
    const approvals = this.pendingApprovals(answered);
    for (const turn of matched.sort((a, b) => a.at - b.at)) {
      turn.consumed = true;
      this.fidelity.played_op_turns += 1;
      await this.ensureRepos(turn.fleet);
      const result = await this.playCalls(turn.calls, tools);
      played = {
        cardsShown: [...played.cardsShown, ...result.cardsShown],
        actions: played.actions + result.actions,
        spawned: played.spawned || result.spawned,
        delivery: [...played.delivery, ...result.delivery],
      };
      closing = { text: turn.closing, failed: turn.failed, error: turn.error };
    }
    this.settleApprovals(approvals);
    const handled = played.cardsShown.length > 0 || played.actions > 0;
    for (const escalation of escalations) {
      this.observed.escalations.push(
        this.escalation(escalation.wake, escalation.scored && handled, escalation.scored),
      );
    }
    return closing;
  }

  private async playCalls(
    calls: RecordedCall[],
    tools: Map<string, PlayedTool>,
  ): Promise<PlayedTurn> {
    const played: PlayedTurn = { cardsShown: [], actions: 0, spawned: false, delivery: [] };
    for (const call of calls) {
      const recordedNote = recordedDelivery(call.name, call.result);
      if (recordedNote) played.delivery.push(recordedNote);
      const args = this.ids.mapArgs(call.args) as JsonRecord;
      // The sessions were recorded under the reserved-id contract; the live
      // tool wants effects (P1), so the ids the host used to dispatch on
      // become the effects they meant.
      if (call.name === "emit_card") {
        if (typeof args.body === "string") args.body = recordedQuestions(args.body, args.actions);
        args.actions = recordedActions(args.actions);
        // A recorded note named its task as its own; today it is related.
        recordedAttribution(args);
        // Its reply names the person message it answered, as the host read it then.
        const id = typeof args.id === "string" ? args.id : "";
        const answers =
          typeof args.reply === "string" && id
            ? this.recordedAnswer(args, [id, resolveGmCardId(id)])
            : undefined;
        if (answers !== undefined) args.answers_message = answers;
      }
      // The same for a spawn recorded under the pre-v2.8 contract: its
      // judged `difficulty` and `model_id` become the shape facts they
      // meant, so the replay exercises today's tool with what the person
      // actually asked for.
      if (call.name === "spawn_helper") recordedShape(args);
      // These recordings predate correlated response expectations, just as
      // their spawns predate care. Preserve that recorded contract instead
      // of inventing questions their fixed model outputs could never answer.
      // An explicitly recorded response policy is never replaced.
      if (call.name === "steer_helper" && args.response_mode === undefined)
        args.response_mode = "guidance-only";
      // The retired emote tool's call plays as the mark that replaced it,
      // streamed in the answer's words (src/core/orchestrator/emoteMarks.ts).
      if (call.name === RETIRED_EMOTE_TOOL) {
        const emote = GM_EMOTES.find((name) => name === args.emote);
        if (emote) this.streamGm?.(emoteMark(emote));
        continue;
      }
      const recorded = call.result;
      let text: string;
      let isError: boolean;
      if (RECORDED_ANSWER_TOOLS.has(call.name)) {
        text = recorded?.text ?? "";
        isError = recorded?.isError ?? false;
      } else {
        const tool = tools.get(call.name);
        if (!tool) {
          if (!this.fidelity.missing_tools.includes(call.name)) {
            this.fidelity.missing_tools.push(call.name);
          }
          continue;
        }
        if (SPAWN_TOOLS.has(call.name) && recorded) {
          this.pendingSpawnAlias = taskIdFromSpawnResult(recorded.text);
        }
        const attempt = async (): Promise<[string, boolean]> => {
          try {
            return [(await tool.run(args)).text, false];
          } catch (caught) {
            return [caught instanceof Error ? caught.message : String(caught), true];
          }
        };
        try {
          [text, isError] = await attempt();
          // A recorded call that left its source to a turn holding the
          // person's message beside another source is refused today
          // (docs/task-capture.md, "Mechanics"); the live model names the
          // message the refusal lists and calls again, so the replay does too.
          const listed = isError && args.ask_id === undefined ? refusedMessage(text) : undefined;
          if (listed) {
            args.ask_id = listed;
            [text, isError] = await attempt();
          }
        } finally {
          if (SPAWN_TOOLS.has(call.name)) this.pendingSpawnAlias = null;
        }
      }
      if (call.name === "tasks" && typeof args.key === "string" && !args.field && !isError) {
        const [row] = parseTasksQueryText(text).rows;
        if (row?.resolution) {
          this.observed.choiceReads.push({
            task: this.ids.toRecorded.get(row.task_id) ?? null,
            action: row.resolution.action,
            answers: row.resolution.answers ?? [],
            offer: row.resolution.offer?.body ?? null,
          });
        }
      }
      if (LOCK_REFUSAL.test(text)) {
        const taskId = typeof args.task_id === "string" ? args.task_id : null;
        this.observed.lockRefusals.push({
          tool: call.name,
          task: taskId ? (this.ids.toRecorded.get(taskId) ?? taskId) : null,
        });
      }
      const refused = isError || REFUSAL_TEXT.test(text.slice(0, 240));
      if (call.name === "emit_card" && !isError) {
        const shown = cardIdFromEmitResult(text);
        const was = recorded ? cardIdFromEmitResult(recorded.text) : null;
        if (shown) {
          played.cardsShown.push(shown);
          if (was) this.ids.alias(was, shown);
        }
      }
      if (SPAWN_TOOLS.has(call.name)) {
        const was = recorded ? taskIdFromSpawnResult(recorded.text) : null;
        const now = refused ? null : taskIdFromSpawnResult(text);
        if (was && now) this.aliasTask(was, now);
        if (now) played.spawned = true;
        if (call.name === "spawn_helper" && (refused || /could not start/i.test(text))) {
          this.observed.spawnStartFailures += 1;
        }
      }
      if (playedAction(call.name, text, refused)) played.actions += 1;
    }
    return played;
  }

  private approvalLabelMap: Map<string, boolean> | null = null;

  /** The hand labels, read once per engine; an unreadable file is a loud failure, never an empty sample. */
  private approvalLabels(): Map<string, boolean> {
    if (this.approvalLabelMap) return this.approvalLabelMap;
    const file = this.sources.approvalLabels ?? null;
    this.approvalLabelMap = file ? parseApprovalLabels(readFileSync(file, "utf8")) : new Map();
    return this.approvalLabelMap;
  }

  /**
   * The labelled choices among the wakes a turn answers: an answer task the
   * person's choice closed, or a choice returned to the GM on a card
   * of its own. The card, the choice and the task are the wake's typed
   * facts; whether the choice authorized a build is the label's, never the
   * card's words. What was started before the turn is taken now.
   */
  private pendingApprovals(facts: (WakeFacts | null)[]): PendingApproval[] {
    const pending: PendingApproval[] = [];
    for (const fact of facts) {
      const choice =
        fact?.kind === "answer-closed"
          ? { card: fact.handoff.card.id, id: fact.handoff.choice.id, task: fact.handoff.task.id }
          : fact?.kind === "card-choice" && fact.card.id
            ? { card: fact.card.id, id: fact.choice.id, task: fact.card.taskId ?? null }
            : null;
      if (!choice) continue;
      const card = this.ids.toRecorded.get(choice.card) ?? choice.card;
      const builds = this.approvalLabels().get(approvalLabelKey(card, choice.id));
      if (builds === undefined) continue;
      const plan = this.planOf(choice.task);
      pending.push({ card, choice: choice.id, builds, plan, before: this.groundedStarted(plan) });
    }
    return pending;
  }

  /**
   * The plan a choice is about: the task it closed, or - on a builder's own
   * card - the basis that builder is grounded on.
   */
  private planOf(taskId: string | null): string | null {
    const record = taskId ? this.tasks.get(taskId) : undefined;
    if (!record) return null;
    const basis = record.shape?.basis;
    return basis ? (this.tasks.resolve(basis)?.id ?? null) : record.id;
  }

  /** The started builders grounded on a plan, as the record holds them. */
  private groundedStarted(plan: string | null): Set<string> {
    if (!plan) return new Set();
    return new Set(
      this.tasks
        .list()
        .filter((record) => {
          const basis = record.shape?.basis;
          return Boolean(basis) && record.startedAt !== null && this.tasks.resolve(basis as string)?.id === plan;
        })
        .map((record) => record.id),
    );
  }

  /**
   * The person message a recorded line answers. A line recorded before a
   * line named the message it answers (`answers_message`) was its author's
   * answer to the newest person message on the card it waited on, as the
   * host then read it; today's host ends a question only on a line naming
   * it (docs/card-threads.md, "Shared cards"), so the line stands in naming
   * it. An explicitly recorded name passes through.
   */
  private recordedAnswer(args: JsonRecord, ids: string[]): number | undefined {
    if (typeof args.answers_message === "number") return args.answers_message;
    const card = this.supervisor
      .cards.snapshot()
      .find((shown) => ids.includes(shown.id) && shown.awaiting === "answer");
    if (!card) return undefined;
    return this.supervisor.cards.thread(card.id).messages.findLast((line) => line.who === "person")
      ?.id;
  }

  /** What each answered choice started, now that its turn has played. */
  private settleApprovals(pending: PendingApproval[]): void {
    for (const approval of pending) {
      const after = this.groundedStarted(approval.plan);
      const key = approval.plan ? this.tasks.get(approval.plan)?.key : undefined;
      this.observed.approvals.push({
        card: approval.card,
        choice: approval.choice,
        builds: approval.builds,
        plan: key ? (this.ids.toRecorded.get(key) ?? key) : approval.plan,
        groundedStarts: [...after].filter((id) => !approval.before.has(id)).length,
      });
    }
  }

  private readonly refusedCardChoices: string[] = [];

  private applyChoice(
    card: Card,
    action: string,
    source: "chrome" | "frame" = "chrome",
    answers?: CardAnswer[],
  ): void {
    try {
      this.supervisor.cardActions.act(card.id, action, source, answers ? { answers } : undefined);
    } catch (error) {
      if (!(error instanceof CardChoiceUnavailableError)) throw error;
      // The recording is an input, not permission to bypass current admission.
      this.fidelity.skipped_card_resolutions += 1;
      this.refusedCardChoices.push(card.title);
    }
  }

  private async apply(event: TimelineEvent): Promise<void> {
    switch (event.type) {
      case "person":
        await this.ensureRepos(event.turn.fleet);
        await this.gm.converse(event.turn.user);
        return;
      case "fold":
        if (!this.foldGm) return;
        this.foldGm();
        this.fidelity.replayed_folds += 1;
        return;
      case "studio-start": {
        const recording = this.studio.get(event.alias);
        const brief = recording?.segments[0]?.user ?? "";
        const goal = /^Goal: (.*)$/m.exec(brief)?.[1] ?? brief.split("\n")[0] ?? "Recorded task";
        const words =
          /verbatim[^\n]*\n(.*)$/m.exec(brief)?.[1] ?? goal;
        this.pendingSpawnAlias = event.alias;
        try {
          // The production spawn answers before its start; the replay plays
          // on once that start has run, as the recording did.
          const handle = await this.supervisor.intake.commission({
            title: goal.slice(0, 64),
            intent: { goal, userWords: words },
          });
          await handle.started;
        } finally {
          this.pendingSpawnAlias = null;
        }
        return;
      }
      case "studio-input": {
        const state = this.studioPlayback.states.get(event.alias);
        const taskId = this.ids.toReplay.get(event.alias);
        if (state) state.cursor = Math.max(state.cursor, event.segment);
        if (!taskId) return;
        if (event.input.kind === "job") {
          this.studioPlayback.jobFinished(taskId, event.input.text);
          this.supervisor.watch.deliverJobResult(taskId, event.input.text);
        } else if (event.input.kind === "choice") {
          const title = event.input.title;
          const card = this.supervisor
            .cards.snapshot()
            .find((candidate) => candidate.taskId === taskId && candidate.title === title);
          if (card) this.applyChoice(card, event.input.actionId);
          else this.fidelity.skipped_card_resolutions += 1;
        }
        return;
      }
      case "studio-cancel": {
        const taskId = this.ids.toReplay.get(event.alias);
        const record = taskId ? this.tasks.get(taskId) : undefined;
        if (!taskId || !record || TaskService.isClosed(record)) return;
        await this.supervisor.sessions.interruptHelper(taskId, "cancel").catch(() => {});
        return;
      }
      case "allowance-spent":
        this.supervisor.reconcileCutOffs();
        await this.settle();
        // The GM hears it once the coalescing window passed, before the next recorded input.
        await this.tick(this.clock.advanceTo(Date.now() + WAKE_COALESCE_MS + 1));
        return;
      case "card-resolution": {
        const card = this.openCard(event.cardId, event.taskAlias, event.title);
        if (!card) {
          this.fidelity.skipped_card_resolutions += 1;
          return;
        }
        // A note's recorded close is its read, which is now the note's own
        // Got it or Done; the corner only puts a card aside.
        if (event.action === "close" && cardPresentation(card) === "note")
          this.supervisor.pressNote(card.id);
        else if (event.action === "close") this.supervisor.close(card.id);
        else this.applyChoice(card, event.action, event.source, event.answers);
        return;
      }
      case "thread-reply": {
        // The current host never showed the card, so there is nothing to
        // reply under: the author's recorded answer cannot play.
        const card = this.openCard(event.cardId, event.taskAlias, event.title);
        if (!card) {
          this.fidelity.skipped_thread_replies += 1;
          this.skippedReplies.push({ taskAlias: event.taskAlias, text: event.text });
          return;
        }
        if (event.turn) await this.ensureRepos(event.turn.fleet);
        try {
          // The host's own reply path: a steer to the helper that wrote
          // the card, or a person turn about the GM's own.
          this.supervisor.cardActions.replyToCard(card.id, event.text);
        } catch {
          // The recording is an input, not permission to bypass a refusal.
          this.fidelity.skipped_thread_replies += 1;
          this.skippedReplies.push({ taskAlias: event.taskAlias, text: event.text });
        }
        return;
      }
    }
  }

  /** The replay's open card for a recorded one: by its id, else by its title on the same task. */
  private openCard(
    cardId: string,
    taskAlias: string | null,
    title: string | null,
  ): Card | undefined {
    const open = this.supervisor.cards.snapshot();
    const mapped = this.ids.toReplay.get(cardId);
    const taskId = taskAlias ? this.ids.toReplay.get(taskAlias) : undefined;
    const sameTitle = (candidate: Card) =>
      candidate.title === title && (taskId ? candidate.taskId === taskId : true);
    return (
      open.find((candidate) => candidate.id === mapped) ??
      (title === null ? undefined : open.find(sameTitle))
    );
  }

  /**
   * End-of-timeline flush (WI-13). The coalescing window holds a wake until
   * the clock moves past it, and in production a real timer supplies that
   * move; the replay's clock only advances between recorded events, so at the
   * end it advances the clock past the window and settles, repeatedly, until
   * both lanes are empty. Each pass drains one hop - a held wake, then the
   * escalations it cascades into, then those - so a bounded loop covers the
   * supervision -> gm chain without waiting on wall time.
   */
  private async flush(): Promise<void> {
    for (let pass = 0; pass < 6; pass += 1) {
      await this.tick(this.clock.advanceTo(Date.now() + WAKE_COALESCE_MS + 1));
      await this.settle();
      const pending = this.inbox.pending(GM_RECIPIENT, Date.now(), { limit: 1 }).length;
      if (pending === 0) return;
    }
  }

  /**
   * The supervisor's shared tick, on recorded time. The idle ladder's
   * reconcile, whose last step is the next-move check, runs before the gate
   * sweep, in the order `StudioWatch.startWatchdog` registers them.
   *
   * It runs at the moment the clock advanced to, never a fresh reading: the
   * real time between the advance and a reading adds a millisecond now and
   * then, and the ladder words an idle stretch rounded to the minute, so one
   * that falls on a half minute (sep14's 57m 30s) would read 57m in one run
   * and 58m in the next.
   */
  private async tick(now: number): Promise<void> {
    await this.supervisor.watch.sweepInbox(now).catch(() => {});
    this.supervisor.watch.reconcileIdle(now);
    await this.supervisor.watch.sweepGates(now).catch(() => {});
    this.gm.pokeInbox();
  }

  /** Wait until every actor is idle and nothing due is left undrained. */
  private async settle(): Promise<void> {
    const deadline = performance.now() + SETTLE_LIMIT_MS;
    let quiet = 0;
    let pokes = 0;
    while (performance.now() < deadline) {
      await realSleep(2);
      const busy =
        this.gm.isBusy() || this.inflight > 0 || this.studioPlayback.inflight > 0;
      if (busy) {
        quiet = 0;
        continue;
      }
      const now = Date.now();
      const due = this.inbox.pending(GM_RECIPIENT, now, { limit: 1 }).length;
      if (due > 0 && pokes < 3) {
        pokes += 1;
        quiet = 0;
        this.gm.pokeInbox();
        continue;
      }
      quiet += 1;
      if (quiet >= 4) return;
    }
    this.fidelity.settle_timeouts += 1;
  }

  private unplayedStudioTurns(): SessionReport["details"]["unplayed_helper_turns"] {
    const unplayed: SessionReport["details"]["unplayed_helper_turns"] = [];
    for (const [alias, recording] of [...this.studio].sort(([a], [b]) => a.localeCompare(b))) {
      for (const [turn, segment] of recording.segments.entries()) {
        if (this.studioPlayback.played.has(segment)) continue;
        unplayed.push({
          helper: alias,
          turn,
          at: new Date(segment.at).toISOString(),
          reason: this.unplayedReason(alias, segment),
        });
      }
    }
    return unplayed;
  }

  /**
   * Why one recorded helper turn never played, read off what the replay
   * did with the input it answered: the helper never started, the card
   * its choice or thread reply was on was never shown, or the GM
   * steer it answered never played or never reached it in time. The host
   * serves a thread reply with the person's words verbatim.
   */
  private unplayedReason(alias: string, segment: StudioSegment): UnplayedStudioReason {
    if (!this.studioPlayback.states.has(alias)) {
      return this.recorded.spawnTurns.get(alias)?.consumed === false ? "spawn-not-played" : "not-started";
    }
    // A batched input is read by its first part, the one its turn opened on.
    const choice = RECORDED_CHOICE.exec(segment.user.split("\n\n")[0] ?? "");
    if (choice) return this.everShown(alias, choice[1] ?? "") ? "unserved" : "card-not-shown";
    const reply = this.skippedReplies.find(
      (skipped) =>
        (skipped.taskAlias === null || skipped.taskAlias === alias) &&
        segment.user.includes(skipped.text),
    );
    if (reply) return "reply-not-delivered";
    const words = normalizeWording(segment.user);
    const steer = this.recorded.steers
      .get(alias)
      ?.find((candidate) => candidate.delivered && candidate.words === words);
    if (steer) return steer.turn.consumed ? "steer-not-received" : "steer-not-played";
    return "unserved";
  }

  private everShown(alias: string, title: string): boolean {
    const taskId = this.ids.toReplay.get(alias);
    if (!taskId) return false;
    return (
      this.db
        .prepare("SELECT 1 FROM cards WHERE task_id = ? AND title = ? LIMIT 1")
        .get(taskId, title) !== undefined
    );
  }

  /**
   * The task a card is counted on, which only the repeat count reads: its
   * own, or for a GM note, which names its tasks as related,
   * the one task its record names, so a restatement of a
   * helper's card still counts as one.
   */
  private pairedOn(card: ObservedCard): ObservedCard {
    if (card.taskId || card.author !== "gm") return card;
    const record = this.tasks.capture.taskForCard(card.id);
    const related = record ? new TaskLinkStore(this.db).listFrom(record.id, "related") : [];
    return related.length === 1 ? { ...card, taskId: related[0]?.toId ?? null } : card;
  }

  private report(): SessionReport {
    const rows = this.db.prepare("SELECT * FROM cards").all() as TableRow[];
    const observer = new CardObserver(this.sources.plainLabels ?? null, this.studioPlayback.cardIds);
    const cards: ObservedCard[] = rows.map((row) => this.pairedOn(observer.observe(row)));
    const questions: ObservedQuestion[] = this.personTurns
      .filter((turn) => isQuestion(turn.user))
      .map((turn) => {
        const played = this.personPlays.get(turn);
        return {
          at: turn.at,
          text: turn.user,
          answeredInTurn: Boolean(played && played.cardsShown.length > 0 && !played.spawned),
          answerCardIds: played?.cardsShown ?? [],
        };
      });
    const records = this.tasks.list();
    const closed = records.filter((record) => TaskService.isClosed(record));
    const observation: SessionObservation = {
      personTurns: this.personTurns.length,
      questions,
      cards,
      opWakes: this.observed.opWakes,
      guidanceQueuedWakes: this.observed.guidanceQueuedWakes,
      escalations: this.observed.escalations,
      wakesAfterCancel: this.observed.wakesAfterCancel,
      lockRefusals: this.observed.lockRefusals.length,
      closedTasks: closed.map((record) => ({
        status: record.status as "done" | "dropped",
        worktreePresent: record.workspaceState === "present",
        // WI-11 retired `delivered`: only merge and land close as done, and
        // host closes are dropped, so a close without evidence is structural.
        deliveredWithoutEvidence: false,
      })),
      implausibleOutcomes: records.filter((record) => record.outcome && looksGarbled(record.outcome))
        .length,
      spawnStartFailures: this.observed.spawnStartFailures,
      dispatches: observedDispatches(
        { db: this.db, ledger: this.ledger, seeded: this.seeded },
        records,
        rows,
      ),
      reviews: replayedReviews(this.db, records),
      approvals: this.observed.approvals,
      asksWithoutAction: [...this.personPlays.values()].filter(
        (play) => !actionTookEffect(play.delivery.map((note) => ({ ...note, at: 0 }))),
      ).length,
    };
    const authored = cards.filter((card) => card.author !== "host");
    const titles = new Map(authored.map((card) => [card.id, card.title]));
    const pairs: CardPair[] = duplicatePairs(authored);
    const window = this.sources.window ?? null;
    const iso = (at: number | null) => (at === null ? null : new Date(at).toISOString());
    return {
      session: this.sources.name,
      window: window ? { from: iso(window.from), to: iso(window.to) } : null,
      provenance: {
        gm_prompt_sha: this.gmPromptSha ?? sha(buildGmSystemPrompt()),
        helper_prompt_sha: sha(buildHelperSystemPrompt()),
      },
      fidelity: { ...this.fidelity, missing_tools: [...this.fidelity.missing_tools].sort() },
      metrics: scoreSession(observation),
      details: {
        person_turn_order: this.personTurnOrder.map((turn) => ({
          at: new Date(turn.at).toISOString(),
          user: turn.user,
        })),
        refused_card_choices: this.refusedCardChoices,
        withdrawn_cards: this.recorded.withdrawnCards,
        retired_cards: this.recorded.retiredCards,
        unplayed_helper_turns: this.unplayedStudioTurns(),
        lock_refusals: this.observed.lockRefusals,
        choice_reads: this.observed.choiceReads,
        // Ordered by the recorded ids, never the replay's own: those are
        // minted fresh every run, and the report must read the same twice.
        duplicate_pairs: pairs
          .map((pair) => ({
            task: this.ids.toRecorded.get(pair.taskId) ?? null,
            first: titles.get(pair.first) ?? "",
            second: titles.get(pair.second) ?? "",
            similarity: Math.round(pair.similarity * 10_000) / 10_000,
          }))
          .sort(
            (a, b) =>
              (a.task ?? "").localeCompare(b.task ?? "") ||
              a.first.localeCompare(b.first) ||
              a.second.localeCompare(b.second),
          ),
        escalations: this.observed.escalations,
        unrecorded_wakes: this.observed.unrecordedWakes,
        unanswered_questions: questions
          .filter((question) => !question.answeredInTurn)
          .map((question) => excerpt(question.text)),
        closed_with_worktree: closed
          .filter((record) => record.workspaceState === "present")
          .map((record) => record.title),
        approvals: this.observed.approvals.map((approval) => ({
          card: approval.card,
          choice: approval.choice,
          builds: approval.builds,
          plan: approval.plan,
          grounded_starts: approval.groundedStarts,
        })),
        task_shapes: records.filter((record) => record.kind === "work").map((record) => ({
          title: record.title,
          deliverable: record.shape?.deliverable ?? null,
          kind: record.shape?.kind ?? null,
          reasoning: record.shape?.override_persistent
            ? "persistent"
            : (record.shape?.override_reasoning ?? null),
        })),
        programs: records.flatMap((record) =>
          record.shape?.program
            ? [
                {
                  title: record.title,
                  parent: record.parentId !== null,
                  bound: record.shape.program.bound,
                  started: this.tasks.starts.programStarted(record.id),
                },
              ]
            : [],
        ),
      },
    };
  }
}

/** The newest user message a refusal for leaving the source to the turn lists. */
function refusedMessage(text: string): string | undefined {
  if (!text.includes("name the one this action answers")) return undefined;
  return [...text.matchAll(/the user's message (\w+) \(ask_id\)/g)].at(-1)?.[1];
}

/**
 * `gmCommands` serves the GM its tools as commands (docs/axi-commands.md, "The 
 * GM's commands"), and its recorded calls play as those commands' lines.
 */
export async function replaySession(
  sources: ReplaySources,
  gmCommands = false,
): Promise<SessionReport> {
  return new Replay(sources, gmCommands).run();
}
