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
import { clamp01, see } from "./camera";
import {
  BOX_OF,
  type Box,
  boardAt,
  CONSOLE,
  caseStand,
  IN_CONSOLE,
  type JobPlace,
  SLOT_BOX,
  type Stand,
  slotStand,
} from "./places";

// The crew as cartridges on a table. The crew's own model (../crew/roster.ts)
// says who is out, what each is doing and what reached it; this says where
// each one's cartridge stands and how it gets there. Nothing on the table
// circles: a cartridge travels only when its crewmate starts, rests, works
// again or leaves, and holds still in between.

/** Where a cartridge belongs. `slot:` a kind of job, `board:` another computer. */
type Spot = `slot:${Box}` | `board:${string}` | "case" | "console";

export type CartridgeLook = "working" | "asking" | "waiting" | "checking" | "resting" | "finished";

/** One cartridge as the painter draws it. Px are scene px from the scene's middle. */
export type CartridgeFrame = {
  id: string;
  x: number;
  y: number;
  /** Px one world unit covers where it stands, times its size. */
  unit: number;
  /** Small ones, in rows, draw no lamps. */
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

/** A light on the copper line between a slot box and the console. */
export type LightFrame = { x: number; y: number; unit: number; look: CartridgeLook; alpha: number };

/** Another computer's console on its own mat, its cable to ours. */
export type BoardFrame = {
  id: string;
  index: number;
  /** 0..1: its power, on while it is in reach. */
  on: number;
  /** 0..1: how far its mat has slid in, and its plug has gone in. */
  slid: number;
  plugged: number;
};

export type TableFrame = {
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

type Flight = { at: number; ms: number; from: Stand; born: boolean };
type Cartridge = {
  spot: Spot;
  seat: number;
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
const namesFit = (spot: Spot) => (spot === "case" ? 6 : spot.startsWith("board:") ? 1 : 3);
/** Names of neighbours take turns on this many lines. */
const NAME_ROWS = 3;
const NAME_LINE_PX = 18;
const POPPED_OUT = 0.42;
const STUMBLE_MS = 600;
const BOARD_SLIDE_MS = 700;
const PLUG_AFTER_MS = 950;
const PLUG_MS = 450;
/** Px round the scene's middle that hold the mat and what lies on it. */
const MAT = { halfWidth: 640, halfHeight: 282 } as const;
/** Px over the scene's middle: air for a cartridge in flight and for the farther computers' consoles. */
const CANVAS_ABOVE = 400;
/** Px under it: down to the mat's front edge, and no further than the scene's own box. */
const CANVAS_BELOW = 280;
/** Px from a mat's middle to its picture's right edge, its shadow included: the farther mat's, then the nearer one's. */
const BOARD_REACH = [190, 250] as const;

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
  private frame: TableFrame = {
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
    this.seat(now, still);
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
    this.frame = { cartridges, lights, boards, arrows, warmth: this.warmth, shared };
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
    return { halfWidth: this.reach().right, halfHeight: MAT.halfHeight };
  }

  reach(): SceneReach {
    if (this.alone) return { left: 0, right: 0 };
    let right: number = MAT.halfWidth;
    this.frame.boards.forEach((_, index) => {
      const at = boardAt(index);
      right = Math.max(right, see(at.x, at.y).x + BOARD_REACH[(index % 2) as 0 | 1]);
    });
    return { left: MAT.halfWidth, right: Math.ceil(right) };
  }

  /** The canvases' size: just the scene, whose middle lies at `middle()`. */
  box(): CanvasBox {
    const { left, right } = this.reach();
    return { width: left + right, height: CANVAS_ABOVE + CANVAS_BELOW };
  }

  /** The scene's middle on the canvases, px from their top left corner. */
  middle(): { x: number; y: number } {
    return { x: this.reach().left, y: CANVAS_ABOVE };
  }

  /** Where a computer's name goes: on the front of its mat. */
  boardName(id: string): { x: number; labelY: number } | null {
    const index = this.frame.boards.findIndex((board) => board.id === id);
    if (id === HOME_COMPUTER) return { x: 0, labelY: MAT.halfHeight - 58 };
    if (index < 0) return null;
    const at = boardAt(index);
    const seen = see(at.x, at.y - 0.8);
    return { x: seen.x, labelY: seen.y };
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
    return held.last.status === "idle" && !asks ? "case" : `slot:${BOX_OF[held.place]}`;
  }

  /** Gives each cartridge a free seat at its place, keeping the seat it has. */
  private seat(now: number, still: boolean): void {
    const at = new Map<Spot, Cartridge[]>();
    for (const held of this.held.values()) {
      const there = at.get(held.spot);
      if (there) there.push(held);
      else at.set(held.spot, [held]);
    }
    const boardIds = [...this.boardsSeen.keys()];
    for (const [spot, there] of at) {
      const taken = new Set(there.filter((held) => held.seat >= 0).map((held) => held.seat));
      for (const held of there) {
        const arrives = held.seat < 0;
        if (arrives) {
          let seat = 0;
          while (taken.has(seat)) seat += 1;
          taken.add(seat);
          held.seat = seat;
        }
        const to = standAt(spot, held.seat, Math.max(there.length, held.seat + 1), boardIds);
        if (held.flight && held.flight.ms === 0) {
          const { from } = held.flight;
          held.flight.ms = 750 + Math.hypot(to.x - from.x, to.y - from.y) * 70;
        }
        if (held.flight) {
          const t = still ? 1 : clamp01((now - held.flight.at) / held.flight.ms);
          held.stand = flightStand(held.flight.from, to, t);
          if (t >= 1) {
            held.flight = null;
            held.stand = to;
            held.settledAt = still ? Number.NEGATIVE_INFINITY : now;
          }
        } else if (arrives || still) held.stand = to;
        else held.stand = glide(held.stand, to);
      }
    }
  }

  private draw(id: string, held: Cartridge, now: number, still: boolean): CartridgeFrame | null {
    const cm = held.last;
    const { leaving, flight, stand } = held;
    let alpha = 1;
    if (leaving) {
      const home = leaving.home && (still || (held.spot === "console" && !flight));
      if (home) this.stars += 1;
      if (still || home) return null;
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
    // Halfway out of its slot while it needs the person.
    const seen = see(
      stand.x,
      stand.y,
      stand.z + 0.62 * stand.k + (asks && !flight ? POPPED_OUT : 0),
    );
    return {
      id,
      x: seen.x + (still ? 0 : stumble(now - cm.stumbledAt)),
      y: seen.y,
      unit: seen.unit * stand.k,
      small: stand.k < 0.55,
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
    const box = SLOT_BOX[BOX_OF[held.place]];
    const near = box.y > 0.6 ? 1 : -1;
    const down = Math.abs(box.y - near * 0.6 - 0.6);
    const path = down + box.x + 2.2;
    const gone = still ? path / 2 : ((now / 1000) * 1.7 + held.last.seed * path) % path;
    const at =
      gone < down
        ? see(box.x, mix(box.y - near * 0.6, 0.6, gone / down), 0.15)
        : see(box.x - (gone - down), 0.6, 0.15);
    return [{ x: at.x, y: at.y, unit: at.unit, look: drawn.look, alpha: drawn.alpha }];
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
        index,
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

function standAt(spot: Spot, seat: number, count: number, boards: readonly string[]): Stand {
  if (spot === "console") return IN_CONSOLE;
  if (spot === "case") return caseStand(seat, count);
  if (spot.startsWith("board:")) {
    const at = boardAt(Math.max(0, boards.indexOf(spot.slice("board:".length))));
    return slotStand(at.x, at.y, seat, count);
  }
  const box = SLOT_BOX[spot.slice("slot:".length) as Box];
  return slotStand(box.x, box.y, seat, count);
}

/** The console's own middle, scene px: where the GM stands. */
export const CONSOLE_SEEN = see(CONSOLE.x, CONSOLE.y, 0.12 + 1.25 * 0.74);
