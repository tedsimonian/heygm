import { WORK_AREA_IDS, WORK_AREAS } from "@shared/workAreas";
import type { CanvasBox } from "../crew/crewCanvas";
import {
  type CrewGroup,
  type CrewLink,
  type CrewMember,
  HOME_COMPUTER,
  type RosterFrame,
} from "../crew/roster";
import type { SceneReach } from "../crew/sceneFrame";
import type { CrewmateFrame, StageFrame } from "../crew/stageFrame";
import { clamp01, type Seen, see } from "./camera";
import {
  type Area,
  type Plan,
  planTable,
  reachOf,
  SLOTS,
  type Stand,
  slotStand,
  TRAYS,
  trayStand,
} from "./layout";
import { CONSOLE, IN_CONSOLE, type JobPlace } from "./places";

// The crew as cartridges on a table. The crew's own model (../crew/roster.ts)
// says who is out, what each is doing and what reached it; this says where
// each one's cartridge stands and how it gets there. Nothing on the table
// circles: a cartridge travels only when its crewmate starts, rests, works
// again or leaves, and holds still in between.

/** Where a cartridge belongs. `slot:` a kind of job, `board:` another computer. */
type Spot = `slot:${JobPlace}` | `board:${string}` | "case" | "console";

export type CartridgeLook = "working" | "asking" | "waiting" | "checking" | "resting" | "finished";

/** One cartridge as the painter draws it. Px are scene px from the scene's middle. */
export type CartridgeFrame = {
  id: string;
  x: number;
  y: number;
  /** Px one world unit covers where it stands, times its size. */
  unit: number;
  /** Packed in the rows of a tray: no lamps, and reached no further than its own middle. */
  small: boolean;
  look: CartridgeLook;
  place: JobPlace;
  /** Which of the four shells: the strength of the model it runs on. */
  shell: number;
  /** Mid-air, over the table at this spot. */
  flying: { x: number; y: number } | null;
  /** Seconds since it clicked into its place; infinite on a still table. */
  settledFor: number;
  /** Lamps lit, 0 to 4, and seconds since the last one came on. */
  lamps: number;
  lampFor: number;
  alpha: number;
  /** What stands nearer is drawn over what stands behind. */
  order: number;
  seed: number;
};

/** A light on the copper between a slot box and the console. */
export type LightFrame = { x: number; y: number; unit: number; look: CartridgeLook; alpha: number };

/** Another computer's console on its own mat, its cable to ours. */
export type BoardFrame = {
  id: string;
  /** 0..1: its power, on while it is in reach. */
  on: number;
  /** Its side of the table: 1 right, -1 left. */
  side: number;
  /** 0..1: how far its mat has slid in, and its plug has gone in. */
  slid: number;
  plugged: number;
};

export type TableFrame = {
  /** Where every part of the table lies in this frame (./layout.ts). */
  plan: Plan;
  /** 0..1 for each part that is still coming or going. */
  fade: ReadonlyMap<string, number>;
  /** Px from the world's middle down to the scene's: rows of unequal depth keep the scene centred. */
  lift: number;
  cartridges: CartridgeFrame[];
  lights: LightFrame[];
  boards: BoardFrame[];
  arrows: ArrowFrame[];
  /** 0..1: the table's own lights, up while anyone works. */
  warmth: number;
  /** The cartridges packed too close together for their names. */
  shared: ReadonlySet<string>;
};

/** An arrow between two cartridges: from one that waits or reviews to the one it waits on or reviews. */
export type ArrowFrame = { kind: CrewLink["kind"]; from: CartridgeFrame; to: CartridgeFrame };

/** What the table knows of each task, past what the crew's model holds. */
export type TableFacts = {
  placeOf: (taskId: string) => JobPlace;
  stepsOf: (taskId: string) => number;
  /** Whether it checks another task's work. */
  checks: (taskId: string) => boolean;
};

const AREAS: readonly Area[] = WORK_AREA_IDS.map((id) => ({ id, family: WORK_AREAS[id].family }));

type Flight = { at: number; ms: number; from: Stand; born: boolean };
type Cartridge = {
  spot: Spot;
  seat: number;
  /** In its seat: it goes where its seat goes, with no way of its own. */
  settled: boolean;
  stand: Stand;
  flight: Flight | null;
  settledAt: number;
  lamps: number;
  lampAt: number;
  /** Its work closed: it shows its tick, then goes home, or is put away. */
  leaving: { at: number; home: boolean } | null;
  last: CrewMember;
  place: JobPlace;
};

const SHELL = { low: 0, medium: 1, high: 2, premium: 3 } as const;
/** How long a finished cartridge shows its tick before it goes home. */
const TICK_MS = 700;
const AWAY_MS = 450;
/** A cartridge's top over its middle, in world units. */
const NAME_ABOVE = 0.72;
/** How many names a place has room for. Another computer's console stands right behind its slots. */
const namesFit = (spot: Spot) =>
  spot === "case" ? TRAYS / 2 : spot.startsWith("board:") ? 1 : SLOTS;
/** Names of neighbours take turns on this many lines. */
const NAME_ROWS = 3;
const NAME_LINE_PX = 18;
const POPPED_OUT = 0.3;
const STUMBLE_MS = 600;
const BOARD_SLIDE_MS = 700;
const PLUG_AFTER_MS = 950;
const PLUG_MS = 450;
/** How long the table takes to grow or shrink: the design's slow move (--dur-slow). */
const GROW_MS = 700;
/** Px round the table: its shadow, and the rim under its front edge. */
const ROUND = 46;
/** Px over the scene: air for a cartridge in flight and for names. */
const AIR_ABOVE = 150;

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (t: number) => {
  const u = clamp01(t);
  return u * u * (3 - 2 * u);
};
const easeOut = (t: number) => 1 - (1 - clamp01(t)) ** 3;

/** A failed turn shakes the cartridge in its slot, px, dying away. */
const stumble = (since: number) =>
  since < 0 || since >= STUMBLE_MS ? 0 : Math.sin(since / 22) * 4 * (1 - since / STUMBLE_MS);

/** A cartridge on its way: straight up, across above the table, and down into its place. */
export function flightStand(from: Stand, to: Stand, t: number): Stand {
  const top = Math.max(from.z, to.z) + 1.15;
  const lift = 0.22;
  const drop = 0.78;
  const across = smooth((t - lift * 0.6) / (drop - lift * 0.6));
  const z =
    t < lift
      ? mix(from.z, top, easeOut(t / lift))
      : t < drop
        ? top
        : mix(top, to.z, smooth((t - drop) / (1 - drop)));
  return {
    x: mix(from.x, to.x, across),
    y: mix(from.y, to.y, across),
    z,
    k: mix(from.k, to.k, across),
  };
}

export class CartridgeTable {
  /** With nobody out and the greeting up, the console stands alone in the middle. */
  alone = false;
  /** Changes with the facts a still frame has to be drawn again for. */
  key = "";
  /** Cartridges that came home finished since the window opened. */
  stars = 0;
  private readonly held = new Map<string, Cartridge>();
  private readonly boardsSeen = new Map<string, { since: number; on: number }>();
  private started = false;
  private last = 0;
  private warmth = 0;
  /** What the table is growing to, and since when, from what. */
  private plan: Plan = planTable(AREAS, new Map());
  private planned = "";
  private from: Plan | null = null;
  private grownAt = 0;
  private frame: TableFrame = {
    plan: this.plan,
    fade: new Map(),
    lift: 0,
    cartridges: [],
    lights: [],
    boards: [],
    arrows: [],
    warmth: 0,
    shared: new Set(),
  };

  constructor(public facts: TableFacts) {}

  /** The table as last arranged. */
  shown(): TableFrame {
    return this.frame;
  }

  /**
   * Lays the crew on the table, and says where each one's cartridge is, so
   * pointing, names and summaries find it there. `still` lands everything at once.
   */
  arrange(
    crew: RosterFrame,
    clusters: readonly CrewGroup[],
    now: number,
    still: boolean,
  ): StageFrame {
    const seconds = this.started ? Math.min(0.05, Math.max(0, now - this.last) / 1000) : 0;
    this.last = now;
    const peers = clusters.filter((cluster) => cluster.id !== HOME_COMPUTER);
    const boards = this.boards(peers, now, seconds, still);
    this.follow(crew.crew, peers, now, still);
    if (still) this.sendHome();
    const counts = this.takeSeats();
    const { plan, fade } = this.grow(
      counts,
      peers.map((peer) => peer.id),
      now,
      still,
    );
    const reached = reachOf(plan);
    const lift = (reached.down - reached.up) / 2;
    this.frame = { ...this.frame, plan, fade, lift };
    this.stand(plan, now, still);
    const cartridges: CartridgeFrame[] = [];
    const seated: CrewmateFrame[] = [];
    const lights: LightFrame[] = [];
    let busy = false;
    for (const [id, held] of this.held) {
      const drawn = this.draw(id, held, now, still);
      if (!drawn) {
        this.held.delete(id);
        continue;
      }
      cartridges.push(drawn);
      if (drawn.look !== "resting" && drawn.look !== "finished") busy = true;
      lights.push(...this.copper(drawn, held, now, still));
      const cm = held.last;
      seated.push({
        ...cm,
        phase: held.leaving ? "leaving" : "landed",
        x: drawn.x,
        y: drawn.y,
        size: drawn.unit * 1.15,
        ...(drawn.small ? { reach: drawn.unit * 0.45 } : {}),
        alpha: drawn.alpha,
      });
    }
    cartridges.sort((a, b) => b.order - a.order);
    const ease = still || !this.started ? 1 : seconds * 1.5;
    this.warmth += Math.max(-ease, Math.min(ease, (busy ? 1 : 0) - this.warmth));
    this.started = true;
    const shared = this.crowded();
    const byId = new Map(cartridges.map((cart) => [cart.id, cart]));
    const arrows = crew.links.flatMap(({ kind, fromId, toId }): ArrowFrame[] => {
      const from = byId.get(fromId);
      const to = byId.get(toId);
      return from && to ? [{ kind, from, to }] : [];
    });
    this.frame = { ...this.frame, cartridges, lights, boards, arrows, warmth: this.warmth, shared };
    return {
      ...crew,
      crew: seated,
      links: crew.links.filter((link) => byId.has(link.fromId) && byId.has(link.toId)),
      scene: this.size(),
    };
  }

  /** Takes each crewmate's light, dimmed while another project is in focus. */
  light(crew: readonly CrewmateFrame[]): void {
    const alpha = new Map(crew.map((cm) => [cm.id, cm.alpha]));
    for (const cart of this.frame.cartridges) cart.alpha = alpha.get(cart.id) ?? cart.alpha;
  }

  /**
   * Where a cartridge's name goes: above its top, and neighbours in one place
   * a line apart, so names wider than a cartridge stay clear of each other.
   */
  nameTop(id: string, scale: number): number | null {
    const cart = this.frame.cartridges.find((shown) => shown.id === id);
    if (!cart) return null;
    const row = (this.held.get(id)?.seat ?? 0) % NAME_ROWS;
    return cart.y - cart.unit * NAME_ABOVE - (row * NAME_LINE_PX) / scale;
  }

  private crowded(): Set<string> {
    const places = new Map<Spot, string[]>();
    for (const [id, held] of this.held)
      places.set(held.spot, [...(places.get(held.spot) ?? []), id]);
    const crowded = [...places].filter(([spot, ids]) => ids.length > namesFit(spot));
    return new Set(crowded.flatMap(([, ids]) => ids));
  }

  /** How far the scene reaches from its middle, clear air included. */
  size(): { halfWidth: number; halfHeight: number } {
    const { up, down } = reachOf(this.frame.plan);
    return { halfWidth: this.reach().right, halfHeight: Math.ceil((up + down) / 2) + ROUND };
  }

  /** The table it is growing to, so the scene makes room at once and the parts glide into it. */
  reach(): SceneReach {
    if (this.alone) return { left: 0, right: 0 };
    const { left, right } = reachOf(this.plan);
    return { left: Math.ceil(left) + ROUND, right: Math.ceil(right) + ROUND };
  }

  /** What the canvases hold: the table, and while it grows or shrinks the larger of the two. */
  private cover(): { left: number; right: number; half: number } {
    const plans = this.from ? [this.plan, this.from] : [this.plan];
    const reaches = plans.map(reachOf);
    const most = (of: (reach: ReturnType<typeof reachOf>) => number) =>
      Math.ceil(Math.max(...reaches.map(of))) + ROUND;
    return {
      left: this.alone ? 0 : most(({ left }) => left),
      right: this.alone ? 0 : most(({ right }) => right),
      half: most(({ up, down }) => (up + down) / 2),
    };
  }

  /** The canvases' size: just the scene, whose middle lies at `middle()`. */
  box(): CanvasBox {
    const { left, right, half } = this.cover();
    return { width: left + right, height: AIR_ABOVE + 2 * half };
  }

  /** The scene's middle on the canvases, px from their top left corner. */
  middle(): { x: number; y: number } {
    const { left, half } = this.cover();
    return { x: left, y: AIR_ABOVE + half };
  }

  /** Where the GM's console stands, px down from the scene's middle. */
  consoleY(): number {
    return this.alone ? 0 : CONSOLE_SEEN.y - this.frame.lift;
  }

  /** Where a computer's name goes: on the front of its mat. */
  boardName(id: string): { x: number; labelY: number } | null {
    const { plan, lift } = this.frame;
    if (id === HOME_COMPUTER) {
      const seen = see(0, (plan.get("mat")?.[2] ?? 0) + 0.3);
      return { x: 0, labelY: seen.y - lift };
    }
    const board = plan.get(`board:${id}`);
    if (!board) return null;
    const seen = see(board[0] ?? 0, (board[3] ?? 0) + 0.45);
    return { x: seen.x, labelY: seen.y - lift };
  }

  private follow(
    crew: readonly CrewMember[],
    peers: readonly CrewGroup[],
    now: number,
    still: boolean,
  ): void {
    const present = new Set<string>();
    for (const cm of crew) {
      present.add(cm.id);
      let held = this.held.get(cm.id);
      const lamps = this.facts.stepsOf(cm.id);
      if (!held) {
        // One that is going before the table ever held it has nothing to show.
        if (cm.phase === "leaving") continue;
        held = {
          spot: "console",
          seat: 0,
          settled: false,
          stand: IN_CONSOLE,
          flight: null,
          settledAt: Number.NEGATIVE_INFINITY,
          lamps,
          lampAt: Number.NEGATIVE_INFINITY,
          leaving: null,
          last: cm,
          place: this.facts.placeOf(cm.id),
        };
        // One already out when the table is first drawn is in its place, not on its way there.
        if (cm.phase !== "spawning" || still || !this.started) held.seat = -1;
        this.held.set(cm.id, held);
      }
      if (cm.phase === "leaving") {
        held.leaving ??= { at: now, home: cm.leaveMode !== "away" };
        continue;
      }
      // Its task came back before it was home: it goes to its place again.
      held.leaving = null;
      held.last = cm;
      held.place = this.facts.placeOf(cm.id);
      if (lamps !== held.lamps) {
        if (lamps > held.lamps) held.lampAt = now;
        held.lamps = lamps;
      }
    }
    // One no longer told of without having left is on another page of groups.
    for (const [id, held] of this.held) if (!present.has(id) && !held.leaving) this.held.delete(id);
    const boards = new Set(peers.map((peer) => peer.id));
    for (const held of this.held.values()) {
      const spot = this.spotOf(held, boards, now);
      if (spot === held.spot && held.seat >= 0) continue;
      const seated = held.seat < 0;
      held.spot = spot;
      held.seat = -1;
      if (seated || still) continue;
      held.flight = { at: now, ms: 0, from: held.stand, born: held.stand === IN_CONSOLE };
    }
  }

  private spotOf(held: Cartridge, boards: ReadonlySet<string>, now: number): Spot {
    if (held.leaving)
      return held.leaving.home && now - held.leaving.at >= TICK_MS ? "console" : held.spot;
    const computer = held.last.computerId;
    if (computer !== undefined && boards.has(computer)) return `board:${computer}`;
    const { asks } = held.last;
    return held.last.status === "idle" && !asks ? "case" : `slot:${held.place}`;
  }

  /** On a still table one that leaves is gone at once, and leaves its seat to no picture. */
  private sendHome(): void {
    for (const [id, { leaving }] of this.held) {
      if (!leaving) continue;
      if (leaving.home) this.stars += 1;
      this.held.delete(id);
    }
  }

  /**
   * Gives each cartridge a free seat at its place, keeping the seat it has.
   * Once a place needs a box less, those in the last one move up. Answers how
   * many seats each place needs, for the table to make room for.
   */
  private takeSeats(): Map<string, number> {
    const at = new Map<Spot, Cartridge[]>();
    for (const held of this.held.values()) {
      const there = at.get(held.spot);
      if (there) there.push(held);
      else at.set(held.spot, [held]);
    }
    const counts = new Map<string, number>();
    for (const [spot, there] of at) {
      if (spot === "console") continue;
      const size = spot === "case" ? TRAYS : SLOTS;
      const seats = Math.ceil(there.length / size) * size;
      const keeps = (held: Cartridge) => held.seat >= 0 && held.seat < seats;
      const taken = new Set(there.filter(keeps).map((held) => held.seat));
      for (const held of there) {
        if (keeps(held)) continue;
        let seat = 0;
        while (taken.has(seat)) seat += 1;
        taken.add(seat);
        // A new one is put down where it belongs; one that moves up glides there.
        held.settled = held.seat < 0;
        held.seat = seat;
      }
      counts.set(partOf(spot), there.length);
    }
    return counts;
  }

  /** Where every part lies now: at rest, or on its way to the table this crew needs. */
  private grow(
    counts: ReadonlyMap<string, number>,
    peers: readonly string[],
    now: number,
    still: boolean,
  ): { plan: Plan; fade: ReadonlyMap<string, number> } {
    const planned = JSON.stringify([[...counts].sort(), peers]);
    if (planned !== this.planned) {
      const plan = planTable(AREAS, counts, peers);
      if (JSON.stringify([...plan]) !== JSON.stringify([...this.plan])) {
        this.from = this.started ? this.frame.plan : null;
        this.grownAt = now;
        this.plan = plan;
      }
      this.planned = planned;
    }
    const t = still || !this.from ? 1 : clamp01((now - this.grownAt) / GROW_MS);
    if (t >= 1 || !this.from) {
      this.from = null;
      return { plan: this.plan, fade: ALL_THERE };
    }
    const across = easeOut(t);
    const plan = new Map<string, readonly number[]>();
    const fade = new Map<string, number>();
    for (const [part, to] of this.plan) {
      const from = this.from.get(part);
      plan.set(part, from ? to.map((value, n) => mix(from[n] ?? value, value, across)) : to);
      if (!from) fade.set(part, across);
    }
    return { plan, fade };
  }

  /** Puts each cartridge in its seat, or on its way there. */
  private stand(plan: Plan, now: number, still: boolean): void {
    for (const held of this.held.values()) {
      const to = standAt(plan, held.spot, held.seat);
      if (held.flight && held.flight.ms === 0) {
        const { from } = held.flight;
        held.flight.ms = 750 + Math.hypot(to.x - from.x, to.y - from.y) * 70;
      }
      if (held.flight) {
        const t = still ? 1 : clamp01((now - held.flight.at) / held.flight.ms);
        held.stand = flightStand(held.flight.from, to, t);
        if (t < 1) continue;
        held.flight = null;
        held.settled = true;
        held.settledAt = still ? Number.NEGATIVE_INFINITY : now;
      }
      held.stand = held.settled || still ? to : glide(held.stand, to);
      if (held.stand === to) held.settled = true;
    }
  }

  private draw(id: string, held: Cartridge, now: number, still: boolean): CartridgeFrame | null {
    const cm = held.last;
    const { leaving, flight, stand } = held;
    let alpha = 1;
    if (leaving) {
      const home = leaving.home && held.spot === "console" && !flight;
      if (home) this.stars += 1;
      if (home) return null;
      if (!leaving.home) alpha = 1 - clamp01((now - leaving.at) / AWAY_MS);
      if (alpha <= 0) return null;
    }
    const asks = !leaving && cm.asks;
    const look: CartridgeLook = leaving
      ? "finished"
      : asks
        ? "asking"
        : cm.status === "idle"
          ? "resting"
          : cm.wait !== null && cm.wait !== "job"
            ? "waiting"
            : this.facts.checks(id)
              ? "checking"
              : "working";
    const seen = this.seen(stand.x, stand.y, stand.z + 0.62 * stand.k);
    // Halfway out of its slot, straight up, while it needs the person.
    const popped = asks && !flight ? POPPED_OUT * seen.unit : 0;
    return {
      id,
      x: seen.x + (still ? 0 : stumble(now - cm.stumbledAt)),
      y: seen.y - popped,
      unit: seen.unit * stand.k,
      small: stand.k < 0.65,
      look,
      place: held.place,
      shell: cm.tier ? SHELL[cm.tier] : 1,
      flying: flight ? { x: stand.x, y: stand.y } : null,
      settledFor: (now - held.settledAt) / 1000,
      lamps: held.lamps,
      lampFor: (now - held.lampAt) / 1000,
      alpha,
      order: flight ? stand.y - 6 : stand.y,
      seed: cm.seed,
    };
  }

  /** The light a working cartridge sends to the console along the copper; it runs on real work only. */
  private copper(
    drawn: CartridgeFrame,
    held: Cartridge,
    now: number,
    still: boolean,
  ): LightFrame[] {
    if (drawn.flying || !held.spot.startsWith("slot:") || drawn.look === "finished") return [];
    const { plan } = this.frame;
    const [x = 0, y = 0] = plan.get(`slots:${held.place}:${Math.floor(held.seat / SLOTS)}`) ?? [];
    const line = Math.sign(y) * (plan.get("line")?.[0] ?? 0);
    // From its box to the copper line, along it to the middle, and into the console.
    const down = Math.abs(y - line) - 0.6;
    const along = Math.abs(x);
    const path = down + along;
    const gone = still ? path / 2 : ((now / 1000) * 1.7 + held.last.seed * path) % path;
    const at =
      gone < down
        ? this.seen(x, mix(line + Math.sign(y) * down, line, gone / down), 0.03)
        : this.seen(x - Math.sign(x) * (gone - down), line, 0.03);
    return [{ x: at.x, y: at.y, unit: at.unit, look: drawn.look, alpha: drawn.alpha }];
  }

  /** Where a point of the table is seen, px from the scene's middle. */
  private seen(x: number, y: number, z = 0): Seen {
    const seen = see(x, y, z);
    return { ...seen, y: seen.y - this.frame.lift };
  }

  private boards(
    peers: readonly CrewGroup[],
    now: number,
    seconds: number,
    still: boolean,
  ): BoardFrame[] {
    const ids = new Set(peers.map((peer) => peer.id));
    for (const id of this.boardsSeen.keys()) if (!ids.has(id)) this.boardsSeen.delete(id);
    return peers.map((peer, index) => {
      const target = peer.reachable ? 1 : 0;
      let seen = this.boardsSeen.get(peer.id);
      if (!seen) {
        const already = still || !this.started;
        seen = { since: already ? Number.NEGATIVE_INFINITY : now, on: target };
        this.boardsSeen.set(peer.id, seen);
      }
      const step = still ? 1 : seconds * 1.5;
      seen.on += Math.max(-step, Math.min(step, target - seen.on));
      const age = now - seen.since;
      return {
        id: peer.id,
        side: index % 2 === 0 ? 1 : -1,
        on: seen.on,
        slid: easeOut(age / BOARD_SLIDE_MS),
        plugged: smooth((age - PLUG_AFTER_MS) / PLUG_MS) * seen.on,
      };
    });
  }
}

/** A cartridge making room for a neighbour slides a little each frame. */
function glide(from: Stand, to: Stand): Stand {
  const near = Math.abs(from.x - to.x) + Math.abs(from.y - to.y) + Math.abs(from.k - to.k) < 0.004;
  if (near) return to;
  return {
    x: mix(from.x, to.x, 0.16),
    y: mix(from.y, to.y, 0.16),
    z: mix(from.z, to.z, 0.16),
    k: mix(from.k, to.k, 0.16),
  };
}

/** The name ./layout.ts gives a place. */
const partOf = (spot: Spot): string =>
  spot === "case" ? "case" : spot.replace(/^slot:/, "").replace(/^board:/, "@");

function standAt(plan: Plan, spot: Spot, seat: number): Stand {
  if (spot === "console") return IN_CONSOLE;
  return spot === "case" ? trayStand(plan, seat) : slotStand(plan, partOf(spot), seat);
}

const ALL_THERE: ReadonlyMap<string, number> = new Map();

/** The console's own middle, scene px: where the GM stands. */
export const CONSOLE_SEEN = see(CONSOLE.x, CONSOLE.y, 0.05 + 1.25 * CONSOLE.size);

/** Px another computer's mat still is from its place: sliding in, or drawn back while out of reach. */
export const peerAway = ({ slid, on }: Pick<BoardFrame, "slid" | "on">) =>
  (1 - slid) * 520 + (1 - on) * 46;
