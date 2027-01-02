import type { CardObservation } from "@shared/cards";
import type { LoadRun } from "@shared/load";
import type { TaskTime, TaskTimeSpan } from "@shared/taskTime";
import type { StudioSupervisor } from "../orchestrator/studioSupervisor";
import { takeOwnTurn } from "../ownTurns";
import { type AppPaths, helperCardPicturesDir } from "../paths";
import { readKeptValidationEvidence } from "../pi/validationEvidence";
import type { ComputerLoads } from "../placed/computerLoads";
import type { RecordReader } from "../recordReads/recordReader";
import { modelChoiceOf } from "../routing/modelChoice";
import { modelReasonOf } from "../routing/modelReason";
import { servedSlots } from "../routing/router";
import { taskCardRowsWithHolds } from "../storage/cardHolds";
import type { CardStore } from "../storage/cardStore";
import type { DecisionStore } from "../storage/decisionStore";
import type { SettingsStore } from "../storage/settingsStore";
import type { TaskEvent } from "../storage/taskEventStore";
import type { TaskRecord } from "../storage/taskRecords";
import type { RepoRegistry } from "../workspace/repoRegistry";
import type { startHomeStudioRecords } from "./homeStudioRecords";
import { StudioTurnSpans } from "./studioTurnSpans";
import { TaskProtocol } from "./taskProtocol";
import type { TaskProtocolOptions } from "./taskProtocolOptions";
import type { TaskReadAhead, TaskTimeRead } from "./taskQuery";
import type { TaskService } from "./taskService";
import { TIME_EVENT_KINDS, taskTimeFrom } from "./taskTimeRead";

/**
 * What the task protocol reads from work built after it: each is filled in
 * once its owner exists, and reads as unknown or absent until then.
 */
export type LateTaskFacts = Partial<
  Pick<
    TaskProtocolOptions,
    | "workPosture"
    | "waitFacts"
    | "browserDisabled"
    | "browser"
    | "cost"
    | "runsOn"
    | "place"
    | "computerMove"
  >
> & {
  /** The task's runs in its computer's heavy-run line, from a fresh reading. */
  loadRuns?: (record: TaskRecord) => LoadRun[];
  /** When the helper's running turn began, from the supervisor's turn clock; null with no turn running here. */
  turnStartedAt?: (record: TaskRecord) => number | null;
  /** Task readers can run during async boot, before the supervisor restores the stack. */
  cardStack?: Pick<StudioSupervisor, "cards" | "cardActions">;
};

/**
 * The task protocol's emitter (P3): every committed TaskService write
 * becomes task_changed / task_event GmEvents through the event seam and
 * one coalesced gm:tasks board push, rebuilt from SQLite after the commit.
 */
export function startHomeTaskProtocol({
  tasks,
  paths,
  repos,
  cardStore,
  studioRecords,
  ledger,
  settings,
  recordReader,
  modelLabel,
  step,
  currentStep,
  readAhead,
  ownTurn = takeOwnTurn,
  broadcastEvent,
  emit,
}: {
  tasks: TaskService;
  paths: AppPaths;
  repos: RepoRegistry;
  cardStore: CardStore;
  studioRecords: ReturnType<typeof startHomeStudioRecords>;
  ledger: DecisionStore;
  settings: Pick<SettingsStore, "getRoutingSettings">;
  /**
   * The record process, when the host has one: the window's search of earlier
   * work and an agent's by-key read ahead run in it, off this thread.
   */
  recordReader: Pick<RecordReader, "closed" | "sessionTurns" | "warmTask"> | undefined;
  modelLabel: (model: string) => string | undefined;
  step: NonNullable<TaskProtocolOptions["step"]>;
  currentStep?: TaskProtocolOptions["currentStep"];
  readAhead?: TaskProtocolOptions["readAhead"];
  /** Settles on an event-loop turn of its own. */
  ownTurn?: () => Promise<void>;
  broadcastEvent: TaskProtocolOptions["broadcastEvent"];
  emit: TaskProtocolOptions["emit"];
}): {
  taskProtocol: TaskProtocol;
  late: LateTaskFacts;
  /** What an agent's by-key `tasks` read takes from here (`TaskQueryReach.time` and `ahead`). */
  taskReads: {
    taskTime: (record: TaskRecord, read?: TaskTimeRead) => TaskTime;
    taskAhead: (record: TaskRecord) => Promise<TaskReadAhead>;
  };
} {
  const late: LateTaskFacts = {};
  const { timeline, studioActions, studioTranscripts } = studioRecords;
  const studioTurns = new StudioTurnSpans(
    (record) => studioTranscripts.sessions(record),
    recordReader && ((path) => recordReader.sessionTurns(path)),
  );
  // Where a task's time went, from what each owner keeps, read now; the
  // record's Timeline tab and the studio's tasks key read share it, and only a
  // close keeps its totals (docs/task-record.md, "A finished task's time, kept").
  const timeOf = (
    record: TaskRecord,
    events: readonly TaskEvent[] = tasks.eventsOfKinds(record.id, TIME_EVENT_KINDS),
    observations: readonly CardObservation[] = cardStore.observationsForTask(record.id),
    turns: readonly TaskTimeSpan[] = studioTurns.of(record),
  ) =>
    taskTimeFrom({
      record,
      events,
      children: tasks.graph.children(record.id),
      observations,
      turns,
      runs: late.loadRuns?.(record) ?? [],
      runningTurnFrom: late.turnStartedAt?.(record) ?? null,
      now: Date.now(),
    });
  // Each close keeps the totals of the same read, once, in its own commit.
  // Its helper's sessions, the long part of it, can be read ahead, and then
  // the whole read once: its totals are dropped, but the task's events and
  // cards are then in memory for the close's own read. Sessions still as they
  // were last read mean this whole read has already run.
  tasks.keepTimeAtClose(
    (record) => timeOf(record),
    (record) =>
      studioTurns.readAhead(record)?.then(async () => {
        await ownTurn();
        step("close-ahead", () => timeOf(record));
        await ownTurn();
      }),
  );
  const taskProtocol = new TaskProtocol({
    tasks,
    timeline: {
      history: (id, evidence, events) => timeline.history(id, evidence, events),
    },
    validationEvidence: (taskId, evidence) =>
      readKeptValidationEvidence(evidence, helperCardPicturesDir(paths, taskId), taskId),
    repos,
    cards: {
      listOpen: () => (late.cardStack ? [...late.cardStack.cards.values()] : cardStore.listOpen()),
      answerNoteForTask: (taskId) => late.cardStack?.cards.answerNoteForTask(taskId),
      shownAs: (cardId) => late.cardStack?.cards.shownAs(cardId) ?? cardId,
      snapshot: () => late.cardStack?.cards.taskSnapshot() ?? [],
      forTask: (taskId, extraIds, evidence) =>
        taskCardRowsWithHolds(cardStore, taskId, extraIds, evidence),
      observationsForTask: (taskId) => cardStore.observationsForTask(taskId),
    },
    beforePush: () => late.cardStack?.cards.flushBroadcast(),
    step,
    ...(currentStep ? { currentStep } : {}),
    ...(readAhead ? { readAhead } : {}),
    workPosture: (record) =>
      late.workPosture?.(record) ?? { state: "unknown", reason: "unobserved" },
    waitFacts: (record) => late.waitFacts?.(record) ?? { job: false, timerOwned: false },
    // Each task's own browser, on a host with one.
    browser: (taskId) => late.browser?.(taskId),
    browserDisabled: (taskId) => late.browserDisabled?.(taskId) === true,
    // What a helper did, from its kept session.
    actions: (record) => studioActions.of(record),
    said: (record) => studioActions.said(record),
    transcript: {
      of: (record, events, closed, served) => studioTranscripts.of(record, events, closed, served),
      result: (record, ref) => studioTranscripts.result(record, ref),
      picture: (record, ref) => studioTranscripts.picture(record, ref),
      tail: (transcript, base) => studioTranscripts.tail(transcript, base),
    },
    // And where a task runs, which the studio supervisor decides.
    cost: (record) => late.cost?.(record),
    time: (record, events, evidence) => timeOf(record, events, evidence),
    runsOn: (record) => late.runsOn?.(record),
    place: (record) => late.place?.(record),
    computerMove: (record) => late.computerMove?.(record) ?? {},
    startAttempt: (taskId) => tasks.starts.startAttemptOf(taskId),
    // The helper's solid on the orbit: the slot its newest routing chose.
    tiers: (taskIds) => servedSlots(ledger, taskIds),
    // The window's search of earlier work reads in the record process, off this thread.
    searchClosed: recordReader ? (input) => recordReader.closed(input) : undefined,
    // The summary's line under the model: the same decision, its typed columns.
    modelReason: (record) =>
      modelReasonOf(record, {
        decisions: ledger,
        pins: () => settings.getRoutingSettings().pins,
        keyOf: (ref) => tasks.resolve(ref)?.key || undefined,
      }),
    // The record's Why this model: the comparison that same decision saved.
    modelChoice: (record) => modelChoiceOf(record, ledger),
    // The one model-name lookup the renderer applies too.
    modelLabel,
    followLanguage: true,
    broadcastEvent,
    emit,
  });
  return {
    taskProtocol,
    late,
    taskReads: {
      taskTime: (record, read) => timeOf(record, read?.events, undefined, read?.turns),
      taskAhead: async (record) => {
        const [turns] = await Promise.all([
          studioTurns.ahead(record),
          // The row reads the same rows itself, so a failure costs only its disk waits.
          recordReader?.warmTask(record.id).catch(() => undefined),
        ]);
        return { turns };
      },
    },
  };
}

/** The late facts the studio supervisor and its computers' loads answer, once the studio is built. */
export function attachStudioFacts(
  late: LateTaskFacts,
  supervisor: Pick<StudioSupervisor, "placement" | "moves" | "facts" | "cards" | "cardActions">,
  computerLoads: Pick<ComputerLoads, "read">,
): void {
  late.runsOn = (record) => supervisor.placement.runsOnFact(record);
  late.place = (record) => supervisor.placement.taskPlace(record);
  late.computerMove = (record) => ({
    ...supervisor.moves.computerMoveFacts(record),
    ...supervisor.moves.modelSwitchFacts(record),
  });
  late.turnStartedAt = (record) => supervisor.facts.turnStartedAt(record.id);
  late.loadRuns = (record) => {
    const reading = computerLoads.read(record.deviceId ?? null);
    return reading?.status === "fresh"
      ? reading.runs.filter((run) => run.taskId === record.id)
      : [];
  };
  late.cardStack = supervisor;
}
