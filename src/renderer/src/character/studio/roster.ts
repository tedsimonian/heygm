import type { StaffedWait } from "@shared/dependencyVisual";
import { type DeviceView, deviceConnecting, deviceRunsWork } from "@shared/devices";
import * as m from "@shared/i18n/messages.generated";
import type { Slot } from "@shared/modelSlots";
import { HERE } from "../../../../shared/deviceNames";
import {
  type GroupPlan,
  groupOf,
  groupPlanOf,
  HOME_GROUP,
  PROJECT_GROUP,
  type StudioGroupingInput,
} from "./studioGroups";

// Who is out, what each one is doing, and which group it sits with: its
// computer's, its project's, or the GM's own (./studioGroups.ts). It knows no
// positions. The table (../cartridge/table.ts) gives each helper its place
// and moves it when what is said here changes.

export const HOME_COMPUTER = HOME_GROUP;
/** Groups on one page, the GM's own included: as many as there are ports round its table (../cartridge/peers.ts). */
export const COMPUTERS_PER_PAGE = 11;

export type StudioStatus = "working" | "idle";
/** Working that is only a wait: for the host's checks, for a job it left running, or for a batch. */
export type StudioWait = "checks" | "job" | "batch" | "batch-running" | null;
/** `spawning` until it is on its way out, `leaving` once its task has closed. */
export type StudioPhase = "spawning" | "landed" | "leaving";
/** Finished work comes home; dropped work is put away. */
export type LeaveMode = "home" | "away";

/** An arrow from one that waits or reviews to the one it waits on or reviews. */
export type StudioLink = { fromId: string; toId: string; kind: "wait" | "review" };

/** One helper as it is now. */
export type StudioMember = {
  id: string;
  status: StudioStatus;
  phase: StudioPhase;
  leaveMode: LeaveMode | null;
  wait: StudioWait;
  /** It waits on the person: the Tasks panel's Waiting on you. */
  asks: boolean;
  /** The strength of the model it runs on; absent when unknown. */
  tier?: Slot;
  /** When its last turn failed, stage time. */
  stumbledAt: number;
  /** 0..1, its own, so two helpers never move in step. */
  seed: number;
  /** Its group's id, while there is more than one group. */
  computerId?: string;
  /** Its computer is away, so what it does now is not known. */
  activityUnknown?: boolean;
};

export type RosterFrame = {
  studio: StudioMember[];
  links: StudioLink[];
  working: number;
  idle: number;
};

/** A computer with studio, or while grouping by project a project, whose id starts `project:`. */
export type StudioGroup = {
  id: string;
  name: string;
  reachable: boolean;
  /**
   * Why a computer not in reach is away, when the device list says: its
   * update is being followed, or its connection is being made. Absent, it is
   * out of reach (`awayWord`, docs/devices.md "Updating").
   */
  away?: "updating" | "connecting";
};

/** Starts at once go out one after the other, this far apart. */
export const STAGGER_MS = 160;
/** How long one is on its way out before it counts as arrived. */
export const SPAWN_MS = 1200;
/** A finished one shows its tick and flies home; the GM takes it in as it lands. */
export const HOME_MS = 1800;
export const AWAY_MS = 450;

type Held = Omit<StudioMember, "computerId" | "activityUnknown" | "asks"> & {
  /** When it goes out, stage time. */
  spawnAt: number;
  /** It has left the GM. */
  out: boolean;
  leaveAt: number;
  /** A departure has been handed out in a frame at least once, so nobody misses it. */
  leaveSeen: boolean;
  /** The group it last sat in (`groupOf`). */
  group?: string;
  /** The board has named its project while grouping by project. */
  named?: boolean;
};

export class StudioRoster {
  private readonly studio = new Map<string, Held>();
  /** Reviewer's task to builder's task. */
  private readonly reviews = new Map<string, string>();
  private waits: readonly StaffedWait[] = [];
  private asking: ReadonlySet<string> = new Set();
  /** Something went out from the GM or came back to it since the last take. */
  private moved = false;
  private lastSpawnAt = Number.NEGATIVE_INFINITY;
  private devices: readonly DeviceView[] = [];
  private homeName: string = HERE.This;
  private readonly placement = new Map<string, string | null>();
  /** Each task's project as its own change says, ahead of the board. */
  private readonly projectIds = new Map<string, string>();
  private grouping: StudioGroupingInput | null = null;
  private plan: GroupPlan | null = null;
  private pageIndex = 0;
  private readonly listeners = new Set<() => void>();
  /** Rises on every change, so a still picture knows to draw again. */
  version = 0;

  constructor(private readonly random: () => number = Math.random) {}

  /** Called after every change. Returns the unsubscribe. */
  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  private changed(): void {
    this.replan();
    this.version += 1;
    for (const listener of this.listeners) listener();
  }

  // Who is out.

  /** The studio that are out or on their way, oldest first; none that is leaving. */
  present(): string[] {
    return this.staying().map((held) => held.id);
  }

  has(id: string): boolean {
    return this.studio.has(id);
  }

  statusOf(id: string): StudioStatus | undefined {
    return this.studio.get(id)?.status;
  }

  /**
   * A helper starts. `settled` is one that was already out when the window
   * opened: it is in its place, with no send-off. One that is leaving arrives
   * anew, so an active task is never without its helper.
   */
  spawn(
    id: string,
    status: StudioStatus,
    now: number,
    settled = false,
    tier?: Slot,
    wait: StudioWait = null,
  ): void {
    const had = this.studio.get(id);
    if (had && had.phase !== "leaving") return;
    const spawnAt = settled ? now : Math.max(now, this.lastSpawnAt + STAGGER_MS);
    if (!settled) this.lastSpawnAt = spawnAt;
    this.studio.delete(id);
    this.studio.set(id, {
      id,
      status,
      phase: settled ? "landed" : "spawning",
      leaveMode: null,
      wait,
      ...(tier ? { tier } : {}),
      stumbledAt: Number.NEGATIVE_INFINITY,
      seed: this.random(),
      spawnAt,
      out: settled,
      leaveAt: 0,
      leaveSeen: false,
    });
    this.changed();
  }

  setStatus(id: string, status: StudioStatus): void {
    this.set(id, { status });
  }

  setWait(id: string, wait: StudioWait): void {
    this.set(id, { wait });
  }

  setTier(id: string, tier: Slot | undefined): void {
    this.set(id, { tier });
  }

  private set(id: string, next: Partial<Pick<Held, "status" | "wait" | "tier">>): void {
    const held = this.studio.get(id);
    if (!held) return;
    const keys = Object.keys(next) as Array<keyof typeof next>;
    if (keys.every((key) => held[key] === next[key])) return;
    Object.assign(held, next);
    this.changed();
  }

  /** The studio that wait on the person. */
  setPersonWaits(ids: Iterable<string>): void {
    const next = new Set(ids);
    if (next.size === this.asking.size && [...next].every((id) => this.asking.has(id))) return;
    this.asking = next;
    this.changed();
  }

  /** The task record says who reviews whom; null ends a review. */
  setReview(reviewerId: string, builderId: string | null): void {
    if ((this.reviews.get(reviewerId) ?? null) === builderId) return;
    if (builderId) this.reviews.set(reviewerId, builderId);
    else this.reviews.delete(reviewerId);
    this.changed();
  }

  /** Every recorded wait between two helpers. */
  setWaits(waits: readonly StaffedWait[]): void {
    const key = (list: readonly StaffedWait[]) =>
      list.map((wait) => `${wait.waiterId}>${wait.blockerId}`).join();
    if (key(waits) === key(this.waits)) return;
    this.waits = [...waits];
    this.changed();
  }

  /** Something reached a helper, or its report came back. */
  signal(id: string): void {
    if (this.statusOf(id) === undefined) return;
    this.moved = true;
    this.changed();
  }

  /** A turn failed. */
  nudge(id: string, now: number): void {
    const held = this.studio.get(id);
    if (!held) return;
    held.stumbledAt = now;
    this.changed();
  }

  /** The helper's task closes: done work comes home, dropped work is put away. */
  leave(id: string, mode: LeaveMode, now: number): void {
    const held = this.studio.get(id);
    if (!held || held.phase === "leaving") return;
    Object.assign(held, { phase: "leaving", leaveMode: mode, leaveAt: now, leaveSeen: false });
    this.changed();
  }

  /** Whether the GM's own body has something to answer: a helper going out, coming home or reporting. */
  takeMove(): boolean {
    const { moved } = this;
    this.moved = false;
    return moved;
  }

  /** The studio at `now`. `settled`, for reduced motion, has everyone arrived. */
  update(now: number, settled = false): RosterFrame {
    const multiple = this.multiple;
    const shown = new Map(this.clusters().map((group) => [group.id, group]));
    const studio: StudioMember[] = [];
    let working = 0;
    let idle = 0;
    let gone = false;
    for (const held of [...this.studio.values()]) {
      if (held.phase === "leaving") {
        const home = held.leaveMode === "home";
        if (held.leaveSeen && (settled || now - held.leaveAt >= (home ? HOME_MS : AWAY_MS))) {
          this.studio.delete(held.id);
          gone = true;
          if (home) this.moved = true;
          continue;
        }
        held.leaveSeen = true;
      } else {
        if (held.status === "working") working += 1;
        else idle += 1;
        if (now < held.spawnAt && !settled) continue;
        if (!held.out) {
          held.out = true;
          this.moved = true;
        }
        if (settled || now - held.spawnAt >= SPAWN_MS) held.phase = "landed";
      }
      const group = this.groupOf(held.id);
      if (multiple && !shown.has(group)) continue;
      const unknown = shown.get(group)?.reachable === false;
      studio.push({
        id: held.id,
        status: unknown ? "idle" : held.status,
        phase: held.phase,
        leaveMode: held.leaveMode,
        wait: unknown || held.status === "idle" ? null : held.wait,
        asks: this.asking.has(held.id),
        ...(held.tier ? { tier: held.tier } : {}),
        stumbledAt: held.stumbledAt,
        seed: held.seed,
        ...(multiple ? { computerId: group } : {}),
        ...(unknown ? { activityUnknown: true } : {}),
      });
    }
    // The last of a group to go can change which group the others sit with.
    if (gone) this.replan();
    return { studio, links: this.links(studio), working, idle };
  }

  /** An end that is not on the stage draws nothing, nor does a builder held on its own reviewer. */
  private links(studio: readonly StudioMember[]): StudioLink[] {
    const out = new Set(studio.filter((c) => c.phase !== "leaving").map((c) => c.id));
    const links: StudioLink[] = [];
    for (const [fromId, toId] of this.reviews) links.push({ fromId, toId, kind: "review" });
    for (const { waiterId, blockerId } of this.waits) {
      const reviewed =
        this.reviews.get(blockerId) === waiterId || this.reviews.get(waiterId) === blockerId;
      if (!reviewed) links.push({ fromId: waiterId, toId: blockerId, kind: "wait" });
    }
    return links.filter((link) => out.has(link.fromId) && out.has(link.toId));
  }

  private staying(): Held[] {
    return [...this.studio.values()].filter((held) => held.phase !== "leaving");
  }

  // Which group each one sits with.

  configure(devices: readonly DeviceView[], homeName: string = HERE.This): void {
    this.homeName = homeName;
    this.devices = devices;
    this.changed();
  }

  /** The computer a helper's work runs on, as the record says; null is this one. */
  setPlacement(id: string, deviceId: string | null): void {
    if (this.placement.get(id) === deviceId) return;
    this.placement.set(id, deviceId);
    this.changed();
  }

  /**
   * A task's project, from its own change: a starting helper takes its
   * project's group from its first frame instead of its computer's until the
   * board arrives.
   */
  setProject(id: string, projectId: string): void {
    if (this.projectIds.get(id) === projectId) return;
    this.projectIds.set(id, projectId);
    this.changed();
  }

  /** Group the studio by project or not at all, or by computer with null. */
  setGrouping(grouping: StudioGroupingInput | null): void {
    this.grouping = grouping;
    this.changed();
  }

  /** Whether there is more than the GM's own group, and every helper's computer is known. */
  get multiple(): boolean {
    return this.groups().length > 1 && this.staying().every((held) => this.placement.has(held.id));
  }

  /** Whether the studio sit by project now: chosen, and the board names its projects. */
  get byProject(): boolean {
    return this.plan !== null && !this.plan.none;
  }

  get page(): number {
    return Math.min(this.pageIndex, this.pages - 1);
  }

  get pages(): number {
    return Math.max(1, Math.ceil((this.groups().length - 1) / (COMPUTERS_PER_PAGE - 1)));
  }

  setPage(page: number): void {
    const next = Math.max(0, Math.min(this.pages - 1, page));
    if (next === this.page) return;
    this.pageIndex = next;
    this.changed();
  }

  /** The computer a helper is placed on: home unless placed on another one. */
  computerOf(id: string): string {
    const placed = this.placement.get(id);
    if (!placed || this.devices.some((d) => d.id === placed && d.onThisMac)) return HOME_COMPUTER;
    return placed;
  }

  /** The group a helper sits in. Every place and name reads this; reach reads `computerOf`. */
  groupOf(id: string): string {
    return this.studio.get(id)?.group ?? this.groupNow(id);
  }

  /** Settles every helper's group for the roster as it stands. */
  private replan(): void {
    this.plan = groupPlanOf(
      this.ownGrouping(),
      this.staying().map((held) => this.groupStudio(held.id)),
    );
    for (const held of this.studio.values()) held.group = this.groupNow(held.id);
  }

  /** A task's change is committed before the board that names its project, so its word is newer. */
  private ownGrouping(): StudioGroupingInput | null {
    const grouping = this.grouping;
    if (!grouping) return null;
    return {
      ...grouping,
      projectOf: (id) => this.projectIds.get(id) ?? grouping.projectOf(id),
    };
  }

  private groupNow(id: string): string {
    const grouping = this.ownGrouping();
    if (!this.plan || !grouping) return this.computerOf(id);
    const studio = this.groupStudio(id);
    if (this.plan.none) return groupOf(this.plan, grouping, studio);
    // A closing task's board row goes before its helper does, so one the
    // board named once keeps the group it sits in and goes home from there.
    const held = this.studio.get(id);
    if (held && grouping.projectOf(id) !== undefined) held.named = true;
    if (held?.named && held.group && !studio.away && this.grouping?.projectOf(id) === undefined)
      return held.group;
    return groupOf(this.plan, grouping, studio);
  }

  private groupStudio(id: string): { id: string; computer: string; away: boolean } {
    const computer = this.computerOf(id);
    const away =
      computer !== HOME_COMPUTER && this.devices.find((d) => d.id === computer)?.inReach !== true;
    return { id, computer, away };
  }

  /** Every group, the GM's own first: by computer, or by project. */
  private groups(): StudioGroup[] {
    const home = { id: HOME_COMPUTER, reachable: true };
    if (!this.plan) return [{ ...home, name: this.homeName }, ...this.machines()];
    // A group stays while it holds anyone, one that is leaving included.
    const holding = new Set([...this.studio.keys()].map((id) => this.groupOf(id)));
    const projects = this.grouping?.projects ?? [];
    // The GM's group holds studio from every computer now, so it takes the name
    // of the project that sits there, or none.
    const middle = this.plan.middle;
    const projectOf = this.ownGrouping()?.projectOf;
    const seated = this.present().some(
      (id) => this.groupOf(id) === HOME_COMPUTER && middle !== null && projectOf?.(id) === middle,
    );
    const name = seated ? projects.find((project) => project.id === middle)?.name : undefined;
    return [
      { ...home, name: name ?? "" },
      ...projects
        .filter((project) => holding.has(PROJECT_GROUP + project.id))
        .map((project) => ({
          id: PROJECT_GROUP + project.id,
          name: project.name,
          reachable: true,
        })),
      ...this.machines().filter((computer) => holding.has(computer.id)),
    ];
  }

  /** The other computers, in pairing order, and any removed one whose studio are still here. */
  private machines(): StudioGroup[] {
    const list: StudioGroup[] = this.devices
      .filter((d) => deviceRunsWork(d.kind) && !d.onThisMac)
      .sort((a, b) => a.pairedAt - b.pairedAt || a.id.localeCompare(b.id))
      .map((d) => ({
        id: d.id,
        name: d.name,
        reachable: d.inReach === true,
        ...(d.inReach !== true && d.updating
          ? { away: "updating" as const }
          : deviceConnecting(d)
            ? { away: "connecting" as const }
            : {}),
      }));
    for (const id of this.studio.keys()) {
      const computer = this.computerOf(id);
      if (computer !== HOME_COMPUTER && !list.some((d) => d.id === computer))
        list.push({ id: computer, name: m.studioUnavailableComputer(), reachable: false });
    }
    return list;
  }

  /** The groups on this page that hold anyone or are in reach, the GM's own first; none while it is the only one. */
  clusters(): StudioGroup[] {
    if (!this.multiple) return [];
    const holding = new Set([...this.studio.keys()].map((id) => this.groupOf(id)));
    const [home, ...others] = this.groups();
    const size = COMPUTERS_PER_PAGE - 1;
    const page = others.slice(this.page * size, (this.page + 1) * size);
    // A computer in reach is plugged in even while nobody works on it.
    const here = page.filter((group) => holding.has(group.id) || (!this.plan && group.reachable));
    return [...(home ? [home] : []), ...here];
  }

  /** The groups that show their name: all but the GM's own while that is alone or empty. */
  labeled(): StudioGroup[] {
    const staffed = new Set(this.present().map((id) => this.groupOf(id)));
    const named = this.clusters().filter(
      (group) => group.name && (group.id !== HOME_COMPUTER || staffed.has(group.id)),
    );
    return named.some((group) => group.id !== HOME_COMPUTER) ? named : [];
  }
}
