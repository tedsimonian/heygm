import type { ServedWakeOrigin } from "@shared/servedFrame";
import type { EffectiveTaskPolicies, TaskPolicyEdits } from "@shared/taskPolicies";
import type { HoursEnd } from "../placed/hoursEnd";
import type { ProgramRunner, StudioPrograms } from "../program/programRunner";
import type { JobEnds } from "../session/conversationRules";
import type { TaskRecord } from "../storage/taskRecords";
import type { BuildRows } from "./buildRows";
import type { CardActions } from "./cardActions";
import type { CardService } from "./cardService";
import type { CostLimits } from "./costLimits";
import type { HelperCards } from "./helperCards";
import type { HostOps } from "./hostOps";
import type { IdleLadder } from "./idleLadder";
import type { InPlaceWork } from "./inPlaceWork";
import type { TaskIntake } from "./intake";
import type { IntegrationAsks } from "./integrationAsks";
import type { PersonOverrides } from "./personOverrides";
import type { ReportIntake } from "./reportIntake";
import type { WakeOpenReview } from "./reportWakes";
import type { RestartWatch } from "./restartWatch";
import type { ReviewRead } from "./reviewHandoff";
import type { ReviewServed } from "./reviewReads";
import type { Reviews } from "./reviews";
import type { RuleNotes } from "./ruleNotes";
import type { SettleOwners } from "./settleOwners";
import type { StudioStarts } from "./starts";
import type { StudioBrief } from "./studioBrief";
import type { StudioFacts } from "./studioFacts";
import type { PlacementRecord, TaskRuntime } from "./studioRuntime";
import type { StudioSessions } from "./studioSessions";
import type { StudioSteer } from "./studioSteer";
import type { GmHooks, StudioSupervisorOptions } from "./studioSupervisorOptions";
import type { StudioToolHooks } from "./studioToolHooks";
import type { StudioTurns } from "./studioTurns";
import type { StudioUpdates } from "./studioUpdates";
import type { StudioWatch } from "./studioWatch";
import type { TaskMoves } from "./taskMoves";
import type { TaskPlacement } from "./taskPlacement";
import type { TypedWake } from "./wakes";
import type { WorkPostures } from "./workPosture";

/**
 * What the studio supervisor's core owners share (docs/architecture.md
 * section 2): the studio's sessions (`StudioSessions`), its turns (`StudioTurns`),
 * its steering (`StudioSteer`), its starts (`StudioStarts`), its watch
 * (`StudioWatch`), the person's card actions (`CardActions`), the host's own
 * operations (`HostOps`), the studio's facts (`StudioFacts`) and a helper's
 * hooks into the host (`StudioToolHooks`) each hold this one typed view of the
 * supervisor, and reach the others and the leaf owners through it. The
 * supervisor builds it and the core owners first, before any leaf owner,
 * which it reads through the core once built; the facts it reads through a
 * function are the supervisor's own.
 */
export type StudioCore = {
  readonly options: StudioSupervisorOptions;
  readonly tasks: Map<string, TaskRuntime>;
  /** Every background job's end the studio waits on, and each Claude client's background tasks (`JobEnds`). */
  readonly jobEnds: JobEnds;
  now(): number;
  /** The app is quitting: a turn that settles now is not the studio's to act on. */
  disposed(): boolean;
  /** What the GM's side asked to hear (`StudioSupervisor.setGmHooks`). */
  hooks(): GmHooks;

  readonly sessions: StudioSessions;
  readonly turns: StudioTurns;
  readonly steer: StudioSteer;
  readonly starts: StudioStarts;
  readonly watch: StudioWatch;
  readonly cardActions: CardActions;
  readonly hostOps: HostOps;
  readonly facts: StudioFacts;
  readonly toolHooks: StudioToolHooks;

  readonly briefs: StudioBrief;
  readonly buildRows: BuildRows;
  readonly cards: CardService;
  readonly costLimits: CostLimits;
  readonly helperCards: HelperCards;
  readonly studioPrograms: StudioPrograms;
  readonly inPlaceWork: InPlaceWork;
  readonly intake: TaskIntake;
  readonly integrationAsks: IntegrationAsks;
  readonly ladder: IdleLadder;
  readonly moves: TaskMoves;
  readonly hoursEnd: HoursEnd | undefined;
  readonly overrides: PersonOverrides;
  readonly placement: TaskPlacement;
  readonly postures: WorkPostures;
  readonly programs: ProgramRunner;
  readonly reportIntake: ReportIntake;
  readonly restarts: RestartWatch;
  readonly reviews: Reviews;
  readonly settling: SettleOwners;
  readonly updates: StudioUpdates;

  /** A rule's notes as a file, once the Scheduler is bound (docs/automation.md, "A rule's notes"). */
  ruleNotes(): RuleNotes | undefined;
  /** Make the rule of each step filed waiting for its declared outside event (`HoldRules.watchDeclaredSteps`). */
  watchDeclaredSteps(): void;
  /** Whether a task's events skip supervision: a review task itself. */
  bypassesSupervision(taskId: string): boolean;
  /** An emitter withdraws its own card (close_card). */
  closeCard(
    cardId: string,
    actor: { kind: "gm" } | { kind: "helper"; taskId: string },
    reason?: string,
  ): string;
  /** The live review task of a builder, if one is open; a repair assessment is not its review. */
  openReviewOf(builderId: string): TaskRecord | undefined;
  /** A task's policies changed: its lane and its open cards hear it. */
  policiesChanged(
    taskId: string,
    edits: TaskPolicyEdits,
    before?: EffectiveTaskPolicies | null,
  ): string;
  /** Refresh only between review turns; never move a checkout under a running reviewer. */
  refreshReview(
    task: TaskRuntime,
    rows?: readonly number[],
    held?: ReviewRead,
  ): Promise<ReviewServed | undefined>;
  /** The builder a review task reads: its parent, the one stored join. */
  reviewBuilderOf(record: PlacementRecord | undefined): TaskRecord | undefined;
  /** A review whose turn must wait for its builder (`ReviewReads.awaitsBuilder`). */
  reviewAwaitsBuilder(record: TaskRecord | undefined): boolean;
  /** A review's lane is swept, which ends its wait after a turn that lost its computer. */
  reviewSwept(taskId: string): void;
  /** A builder's open review whose last verdict was findings or blocked, while no cap holds its re-reviews. */
  reviewToReread(builder: TaskRecord, currentHead?: string): WakeOpenReview | undefined;
  /** The one router for studio lifecycle events. */
  routeStudioEvent(taskId: string, wake: TypedWake, origin: ServedWakeOrigin): number | null | void;
};
