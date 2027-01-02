import { WORK_AREA_IDS, WORK_AREAS } from "@shared/workAreas";
import {
  HOME_COMPUTER,
  type RosterFrame,
  type StudioGroup,
  type StudioLink,
  type StudioMember,
} from "../studio/roster";
import type { SceneReach } from "../studio/sceneFrame";
import type { HelperFrame, StageFrame } from "../studio/stageFrame";
import type { CanvasBox } from "../studio/studioCanvas";
import { clamp01, type Seen, see } from "./camera";
import { BODY_TALL, type CartridgeFace } from "./figures";
import {
  AIR,
  type Area,
  BOARD_SHOWN,
  boardsOpenIn,
  CASE,
  caseStand,
  MOUTH,
  type Plan,
  planTable,
  type Room,
  reachOf,
  SLOTS,
  type Stand,
  shownIn,
  slotStand,
  TRAY,
  trayStand,
} from "./layout";
import { type Peer, PORTS, portOf, type Side } from "./peers";
import { CONSOLE, IN_CONSOLE, type JobPlace } from "./places";
import { type SpotFrame, spotsOf } from "./spots";

// The studio as cartridges on a table. The studio's own model (../studio/roster.ts)
// says who is out, what each is doing and what reached it; this says where
// each one's cartridge stands and how it gets there. Nothing on the table
// circles or loops: a cartridge travels only when its helper starts, rests,
// works again or leaves, and holds still in between. Finished work comes out
// of its slot and is put away in the case. A place shows only so many
// cartridges; a number counts the rest, and its list names them all.

/** Where a cartridge belongs. `slot:` a kind of job, `board:` another computer. */
type Spot = `slot:${JobPlace}` | `board:${string}` | "tray" | "case" | "console";

export type CartridgeLook = "working" | "asking" | "waiting" | "checking" | "resting" | "finished";

/** One cartridge as the painter draws it. Px are scene px from the scene's middle. */
export type CartridgeFrame = CartridgeFace & {
  id: string;
  x: number;
  y: number;
  /** How wide its body is, px. */
  unit: number;
  /** What of it is lower is in its slot or in the case's foam and does not show. */
  mouth: number | null;
  /** Packed in the rows of a tray: no lamps, and reached no further than its own middle. */
  small: boolean;
  look: CartridgeLook;
  place: JobPlace;
  /** Mid-air, over the table at this spot. */
  flying: { x: number; y: number } | null;
  /** On a computer that is off or out of reach. */
  dark: boolean;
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

/** Another computer beside the table: its console, its cable and what goes on there. */
export type BoardFrame = {
  id: string;
  /** Its place among the ports (./peers.ts), kept while it is here. */
  port: number;
  side: Side;
  /** How many of its side's ports are before its own. */
  at: number;
  /** Only its console shows, its cartridges inside it. */
  closed: boolean;
  /** 0..1: its power, on while it is in reach. Its screen goes dark before its plug comes out. */
  on: number;
  /** 0..1 each: the new circuit etched, its connector risen, the mat slid in, the plug gone in. */
  etched: number;
  socket: number;
  slid: number;
  plugged: number;
  /** Ms since its plug went in; infinite for one that was here all along. */
  pluggedFor: number;
  /** How many of its cartridges work, and whether one of them needs the person. */
  working: number;
  asks: boolean;
};

/** The case finished work is put away in: it comes for the work, and goes again. */
export type CaseFrame = {
  /** 0 not there, 1 there. */
  on: number;
  /** 0 shut, 1 open. */
  lid: number;
  /** How many pieces lie in it, and the last ones, each at its seat. */
  count: number;
  held: { face: CartridgeFace; seat: number }[];
};

/** What travels through a computer's cable: a job sent out, saved work coming home, or a question. */
export type BeadFrame = {
  board: string;
  kind: "job" | "saved" | "asks";
  /** 0 at the GM, 1 at the computer, and whether it goes there. */
  at: number;
  out: boolean;
};

/** What a place holds, for its name to say and its list to show: the ones that need the person first. */
export type PlaceSaid = { key: string; helpers: { id: string; asks: boolean }[] };

export type TableFrame = {
  /** Where every part of the table lies in this frame (./layout.ts). */
  plan: Plan;
  /** 0..1 for each part that is still coming or going. */
  fade: ReadonlyMap<string, number>;
  /** Px from the world's middle down to the scene's: rows of unequal depth keep the scene centred. */
  lift: number;
  cartridges: CartridgeFrame[];
  case: CaseFrame;
  boards: BoardFrame[];
  beads: BeadFrame[];
  arrows: ArrowFrame[];
  /** 0..1: the table's own lights, up while anyone works. */
  warmth: number;
  /** How many cartridges each place holds past those it shows, by its part's name. */
  piles: ReadonlyMap<string, number>;
};

/** An arrow between two cartridges: from one that waits or reviews to the one it waits on or reviews. */
export type ArrowFrame = { kind: StudioLink["kind"]; from: CartridgeFrame; to: CartridgeFrame };

/** What the table knows of each task, past what the studio's model holds. */
export type TableFacts = {
  placeOf: (taskId: string) => JobPlace;
  stepsOf: (taskId: string) => number;
  /** Whether it checks another task's work. */
  checks: (taskId: string) => boolean;
  /** The model it runs on and its plus signs; null for a task no longer told of, which keeps what it had. */
  runsOn: (taskId: string) => Pick<CartridgeFace, "model" | "think"> | null;
};

/** One finished piece of work: its task, when it has one, and what its cartridge says. */
export type Finished = CartridgeFace & { id: string | null };

const AREAS: readonly Area[] = WORK_AREA_IDS.map((id) => ({ id, family: WORK_AREAS[id].family }));

type Flight = {
  at: number;
  ms: number;
  from: Stand;
  born: boolean;
  /** Through this computer's cable, to it or back from it, not through the air. */
  wire?: { board: string; out: boolean };
};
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
  askedAt: number;
  /** Its work closed: it shows its tick, then goes home, or is put away. */
  leaving: { at: number; home: boolean } | null;
  /** 0..1: how far it is pushed into the case. */
  sunk: number;
  last: StudioMember;
  place: JobPlace;
  runs: Pick<CartridgeFace, "model" | "think">;
};

/** How long a finished cartridge shows its tick in its slot, then comes out of it, */
const TICK_MS = 900;
const OUT_MS = 750;
/** then goes over to the case and is pushed in. */
const OVER_MS = 1000;
const SINK_MS = 550;
/** The case's lid takes this long, and stays up this long after the last one went in. */
const LID_MS = 450;
const LID_RESTS_MS = 500;
/** The case comes and goes in this long, and stands shut with its new count for this long before it goes. */
const CASE_MS = 300;
const CASE_RESTS_MS = 1100;
const AWAY_MS = 450;
/** One click into its slot, one slide to another place or home. */
const MOVE_MS = 420;
/** How long it takes to pop up when it asks. It holds still after that. */
const POP_MS = 480;
/** How far it comes up while it asks, and when it is finished, in world units as they are seen. */
const ASKS_UP = 0.42;
const OUT_UP = 0.55;
const STUMBLE_MS = 600;
/** A new computer comes in steps: its circuit is etched, the connector rises, it slides in, the plug goes in. */
const ETCH_MS = 1250;
const SOCKET_MS = 400;
const SLIDE_AT_MS = 1500;
const SLIDE_MS = 750;
const PLUG_AT_MS = 2400;
const PLUG_MS = 500;
const HERE_MS = PLUG_AT_MS + PLUG_MS;
/** Unplugging plays the same steps back, this many times as fast. */
const UNPLUG_RATE = 2.6;
/** How long a job, saved work or a question takes through a cable. */
const WIRE_MS = 1500;
/** A computer that goes off: its screen darkens and its cable cools, then the plug backs out this far. */
const DARK_MS = 400;
const LOOSE_AT_MS = 450;
const LOOSE = 0.55;
/** How long the table takes to grow or shrink: the design's slow move (--dur-slow). */
const GROW_MS = 700;
/** Px beside the table for its shadow, and px behind and before it, where the rim under its front edge shows too. */
const BESIDE = 32;
const ROUND = 46;
/** Px over the scene: air for a cartridge in flight and for names. */
const AIR_ABOVE = 150;

/** How much of a world unit's height the camera sees. */
const UPRIGHT = (see(0, 0, 0).y - see(0, 0, 1).y) / see(0, 0, 0.5).unit;
/** How deep the case's foam takes a cartridge, in widths of its body: its little screen still shows. */
export const CASE_DEEP = 0.88;

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (t: number) => {
  const u = clamp01(t);
  return u * u * (3 - 2 * u);
};
const easeOut = (t: number) => 1 - (1 - clamp01(t)) ** 3;

/** A failed turn shakes the cartridge in its slot, px, dying away. */
const stumble = (since: number) =>
  since < 0 || since >= STUMBLE_MS ? 0 : Math.sin(since / 22) * 4 * (1 - since / STUMBLE_MS);

/** A new cartridge comes down into its slot with a click. */
export const dropStand = (to: Stand, t: number): Stand => ({
  ...to,
  z: to.z + 1.4 * (1 - easeOut(t)),
});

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

type BoardSeen = {
  port: number;
  since: number;
  /** In reach, and since when it is or is not. */
  reachable: boolean;
  turnedAt: number;
  goneAt: number | null;
};

export class CartridgeTable {
  /** With the greeting up and nobody out, or while the page asks for an AI, the console stands alone in the middle. */
  alone = false;
  /** Changes with the facts a still frame has to be drawn again for. */
  key = "";
  /** The finished work, the newest first. */
  finished: readonly Finished[] = [];
  /** How far the case is there. */
  private caseOn = 0;
  private lid = 0;
  private putAwayAt = Number.NEGATIVE_INFINITY;
  private readonly held = new Map<string, Cartridge>();
  /** The window's room for the scene, px. */
  room: Room = { width: Number.POSITIVE_INFINITY, height: Number.POSITIVE_INFINITY };
  private readonly boardsSeen = new Map<string, BoardSeen>();
  /** The cartridges that do not show: inside a closed console, or counted in a pile. */
  private inside = new Map<string, CartridgeFrame>();
  private started = false;
  private last = 0;
  private warmth = 0;
  /** What the table is growing to, and since when, from what. */
  private plan: Plan = planTable(AREAS, new Map());
  private planned = "";
  private needs = "";
  private from: Plan | null = null;
  private grownAt = 0;
  private frame: TableFrame = {
    plan: this.plan,
    fade: new Map(),
    lift: 0,
    cartridges: [],
    case: { on: 0, lid: 0, count: 0, held: [] },
    boards: [],
    beads: [],
    arrows: [],
    warmth: 0,
    piles: new Map(),
  };

  /** `ports`: which side each computer plugs in at, for a table that comes after this one. */
  constructor(
    public facts: TableFacts,
    private readonly ports = new Map<string, number>(),
  ) {}

  /** The table as last arranged. */
  shown(): TableFrame {
    return this.frame;
  }

  /**
   * Lays the studio on the table, and says where each one's cartridge is, so
   * pointing, names and summaries find it there. `still` lands everything at once.
   */
  arrange(
    studio: RosterFrame,
    clusters: readonly StudioGroup[],
    now: number,
    still: boolean,
  ): StageFrame {
    const seconds = this.started ? Math.min(0.05, Math.max(0, now - this.last) / 1000) : 0;
    this.last = now;
    const peers = clusters.filter((cluster) => cluster.id !== HOME_COMPUTER);
    const boards = this.boards(peers, now, still);
    this.follow(studio.studio, peers, now, still);
    if (still) this.sendHome();
    const { counts, piles } = this.takeSeats();
    const { plan, fade } = this.grow(counts, boards.map(peerOf), now, still);
    const reached = reachOf(plan, boards.map(peerOf));
    const lift = (reached.down - reached.up) / 2;
    this.frame = { ...this.frame, plan, fade, lift, boards, piles };
    this.stand(plan, now, still);
    const cartridges: CartridgeFrame[] = [];
    const seated: HelperFrame[] = [];
    const beads: BeadFrame[] = [];
    this.inside = new Map();
    const boardOf = new Map(boards.map((board) => [`board:${board.id}`, board]));
    let busy = false;
    for (const [id, held] of this.held) {
      const drawn = this.draw(id, held, now, still);
      if (!drawn) {
        this.held.delete(id);
        continue;
      }
      if (!still) beads.push(...wired(held, now));
      const board = boardOf.get(held.spot);
      if (drawn.look !== "resting" && drawn.look !== "finished" && (board?.on ?? 1) >= 0.5)
        busy = true;
      if (board) {
        drawn.dark = board.on < 0.5;
        if (drawn.dark) board.asks = false;
        else if (drawn.look === "asking") board.asks = true;
        else if (drawn.look !== "resting" && drawn.look !== "finished") board.working += 1;
        // It comes in with its computer.
        drawn.alpha *= board.slid;
        if (board.closed) {
          this.inside.set(id, { ...drawn, ...this.consoleOf(board.id) });
          continue;
        }
      }
      if (held.seat >= this.limit(held.spot) && !held.flight) {
        this.inside.set(id, drawn);
        continue;
      }
      cartridges.push(drawn);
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
    const byId = new Map([...this.inside, ...cartridges.map((cart) => [cart.id, cart] as const)]);
    const arrows = studio.links.flatMap(({ kind, fromId, toId }): ArrowFrame[] => {
      const from = byId.get(fromId);
      const to = byId.get(toId);
      // Between two inside one console or one pile there is nothing to point across.
      return from && to && (from.x !== to.x || from.y !== to.y) ? [{ kind, from, to }] : [];
    });
    this.frame = {
      ...this.frame,
      cartridges,
      case: this.caseNow(now, seconds, still),
      beads,
      arrows,
      warmth: this.warmth,
    };
    return {
      ...studio,
      studio: seated,
      links: studio.links.filter((link) => byId.has(link.fromId) && byId.has(link.toId)),
      scene: this.size(),
    };
  }

  /** Takes each helper's light, dimmed while another project is in focus. */
  light(studio: readonly HelperFrame[]): void {
    const alpha = new Map(studio.map((cm) => [cm.id, cm.alpha]));
    for (const cart of this.frame.cartridges) cart.alpha = alpha.get(cart.id) ?? cart.alpha;
  }

  /** Where the names go and what can be pressed, scene px, with letters at the window's own size at this scale. */
  spots(scale: number): SpotFrame[] {
    return this.alone ? [] : spotsOf(this.frame, scale);
  }

  /** What each place on the table holds, in the order they came. */
  said(): PlaceSaid[] {
    const places = new Map<string, PlaceSaid["helpers"]>();
    for (const board of this.frame.boards) places.set(`@${board.id}`, []);
    for (const [id, { spot, leaving, last }] of this.held) {
      if (leaving || spot === "console" || spot === "case") continue;
      const key = partOf(spot);
      places.set(key, [...(places.get(key) ?? []), { id, asks: last.asks }]);
    }
    return [...places].map(([key, helpers]) => ({
      key,
      helpers: helpers.sort((a, b) => Number(b.asks) - Number(a.asks)),
    }));
  }

  /** How many cartridges a place shows. */
  private limit(spot: Spot): number {
    if (spot === "case") return Number.POSITIVE_INFINITY;
    if (spot === "tray") return TRAY;
    return spot.startsWith("board:") ? BOARD_SHOWN : shownIn(this.room);
  }

  /** How far the scene reaches from its middle, clear air included. */
  size(): { halfWidth: number; halfHeight: number } {
    const { up, down } = reachOf(this.frame.plan, this.frame.boards.map(peerOf));
    return { halfWidth: this.reach().right, halfHeight: Math.ceil((up + down) / 2) + AIR };
  }

  /** The table it is growing to, so the scene makes room at once and the parts glide into it. */
  reach(): SceneReach {
    if (this.alone) return { left: 0, right: 0 };
    const { left, right } = reachOf(this.plan, this.frame.boards.map(peerOf));
    return { left: Math.ceil(left) + AIR, right: Math.ceil(right) + AIR };
  }

  /** What the canvases hold: the table, and while it grows or shrinks the larger of the two. */
  private cover(): { left: number; right: number; half: number } {
    const plans = this.from ? [this.plan, this.from] : [this.plan];
    const peers = this.frame.boards.map(peerOf);
    const reaches = plans.map((plan) => reachOf(plan, peers));
    const most = (of: (reach: ReturnType<typeof reachOf>) => number, air: number) =>
      Math.ceil(Math.max(...reaches.map(of))) + air;
    return {
      left: this.alone ? 0 : most(({ left }) => left, BESIDE),
      right: this.alone ? 0 : most(({ right }) => right, BESIDE),
      half: most(({ up, down }) => (up + down) / 2, ROUND),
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

  /** A helper inside a closed console or a pile: where to point for it. */
  insideAt(id: string): { x: number; y: number; size: number } | null {
    const cart = this.inside.get(id);
    return cart ? { x: cart.x, y: cart.y, size: cart.unit * 2 } : null;
  }

  /** Another computer's console, its middle in px from the scene's. */
  private consoleOf(id: string): { x: number; y: number; unit: number } {
    const [x = 0, y = 0] = this.frame.plan.get(`foot:${id}`) ?? [];
    return this.seen(x, y, 0.95);
  }

  private follow(
    studio: readonly StudioMember[],
    peers: readonly StudioGroup[],
    now: number,
    still: boolean,
  ): void {
    const present = new Set<string>();
    for (const cm of studio) {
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
          askedAt: Number.NEGATIVE_INFINITY,
          leaving: null,
          sunk: 0,
          last: cm,
          place: this.facts.placeOf(cm.id),
          runs: { model: "", think: 0 },
        };
        // One already out when the table is first drawn is in its place, not on its way there.
        if (cm.phase !== "spawning" || still || !this.started) held.seat = -1;
        this.held.set(cm.id, held);
      }
      held.runs = this.facts.runsOn(cm.id) ?? held.runs;
      if (cm.phase === "leaving") {
        held.leaving ??= { at: now, home: cm.leaveMode !== "away" };
        continue;
      }
      // Its task came back before it was home: it goes to its place again.
      held.leaving = null;
      held.sunk = 0;
      if (cm.asks && !held.last.asks) held.askedAt = now;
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
      const wire = wireOf(held, spot);
      const out = held.leaving && held.spot !== "console" ? OUT_UP / UPRIGHT : 0;
      held.spot = spot;
      held.seat = -1;
      if (seated || still) continue;
      held.flight = {
        at: now,
        ms: wire ? WIRE_MS : spot === "case" ? OVER_MS + SINK_MS : MOVE_MS,
        from: { ...held.stand, z: held.stand.z + (wire ? 0 : out) },
        born: held.stand === IN_CONSOLE && spot !== "case",
        ...(wire ? { wire } : {}),
      };
    }
  }

  private spotOf(held: Cartridge, boards: ReadonlySet<string>, now: number): Spot {
    if (held.leaving) {
      if (!held.leaving.home || held.spot === "case") return held.spot;
      const age = now - held.leaving.at;
      // From another computer it comes through the cable first, and out of the console.
      if (held.spot === "console") return held.flight ? "console" : "case";
      if (held.spot.startsWith("board:")) return age >= TICK_MS ? "console" : held.spot;
      return age >= TICK_MS + OUT_MS ? "case" : held.spot;
    }
    const computer = held.last.computerId;
    if (computer !== undefined && boards.has(computer)) return `board:${computer}`;
    const { asks } = held.last;
    return held.last.status === "idle" && !asks ? "tray" : `slot:${held.place}`;
  }

  /** On a still table one that leaves is gone at once, and leaves its seat to no picture. */
  private sendHome(): void {
    for (const [id, { leaving }] of this.held) {
      if (leaving) this.held.delete(id);
    }
  }

  /** The seat of a finished piece in the case: each has its own, however the older ones move up. */
  private caseSeat(id: string): number {
    const at = this.finished.findIndex((one) => one.id === id);
    return (at < 0 ? this.finished.length : this.finished.length - 1 - at) % CASE;
  }

  /** The case, which is there only while work is put away in it: what lies in it, past what is still on its way, and its lid. */
  private caseNow(now: number, seconds: number, still: boolean): CaseFrame {
    const coming = [...this.held.values()].some(
      ({ leaving, spot }) =>
        leaving?.home &&
        !spot.startsWith("board:") &&
        (spot === "case" || now - leaving.at >= TICK_MS),
    );
    const since = now - this.putAwayAt;
    const there = coming || since < LID_RESTS_MS + LID_MS + CASE_RESTS_MS;
    const toward = (from: number, up: boolean, ms: number) =>
      still ? 0 : clamp01(from + ((up ? 1 : -1) * seconds * 1000) / ms);
    this.caseOn = toward(this.caseOn, there, CASE_MS);
    this.lid = toward(this.lid, coming || since < LID_RESTS_MS, LID_MS);
    const total = this.finished.length;
    const inside = this.finished.flatMap((one, at) =>
      one.id !== null && this.held.has(one.id) ? [] : [{ face: one, at: total - 1 - at }],
    );
    return {
      on: this.caseOn,
      lid: this.lid,
      count: inside.length,
      held: inside.slice(0, CASE).map(({ face, at }) => ({ face, seat: at % CASE })),
    };
  }

  /**
   * Gives each cartridge a free seat at its place, keeping the seat it has.
   * Once a place needs a box less, those in the last one move up, and one that
   * asks changes places with one that does not rather than wait out of sight.
   * Answers how many seats each place needs, for the table to make room for,
   * and how many cartridges each holds past those it shows.
   */
  private takeSeats(): { counts: Map<string, number>; piles: Map<string, number> } {
    const at = new Map<Spot, Cartridge[]>();
    for (const [id, held] of this.held) {
      if (held.spot === "case" && held.seat < 0) held.seat = this.caseSeat(id);
      const there = at.get(held.spot);
      if (there) there.push(held);
      else at.set(held.spot, [held]);
    }
    const counts = new Map<string, number>();
    const piles = new Map<string, number>();
    for (const [spot, there] of at) {
      if (spot === "console" || spot === "case") continue;
      const limit = this.limit(spot);
      const size = spot === "tray" ? TRAY : SLOTS;
      const seats = Math.min(limit, Math.ceil(there.length / size) * size);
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
      const seen = there.filter((held) => held.seat < limit && !held.last.asks);
      for (const held of there) {
        if (held.seat < limit || !held.last.asks) continue;
        const other = seen.pop();
        if (!other) break;
        [held.seat, other.seat] = [other.seat, held.seat];
        held.settled = true;
      }
      counts.set(partOf(spot), Math.min(limit, there.length));
      if (there.length > limit) piles.set(partOf(spot), there.length - limit);
    }
    return { counts, piles };
  }

  /** Where every part lies now: at rest, or on its way to the table this studio needs. */
  private grow(
    counts: ReadonlyMap<string, number>,
    peers: readonly Peer[],
    now: number,
    still: boolean,
  ): { plan: Plan; fade: ReadonlyMap<string, number> } {
    const needs = JSON.stringify([[...counts].sort(), peers]);
    const planned = `${needs}${this.room.width}x${this.room.height}`;
    if (planned !== this.planned) {
      const plan = planTable(AREAS, counts, peers, this.room);
      if (JSON.stringify([...plan]) !== JSON.stringify([...this.plan])) {
        // The table grows before your eyes; into another room it goes at once, as the window does.
        if (needs !== this.needs) {
          this.from = this.started ? this.frame.plan : null;
          this.grownAt = now;
        }
        this.plan = plan;
      }
      this.planned = planned;
      this.needs = needs;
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
    // What the smaller table no longer has goes out where it lies.
    for (const [part, last] of this.from)
      if (!plan.has(part) && /^(tray$|slots:)/.test(part) && !part.startsWith("slots:@")) {
        plan.set(part, last);
        fade.set(part, 1 - across);
      }
    return { plan, fade };
  }

  /** Puts each cartridge in its seat, or on its way there. */
  private stand(plan: Plan, now: number, still: boolean): void {
    for (const held of this.held.values()) {
      const to = standAt(plan, held.spot, held.seat);
      if (held.flight) {
        const since = now - held.flight.at;
        const t = still ? 1 : clamp01(since / held.flight.ms);
        const over = held.spot === "case" ? clamp01(since / OVER_MS) : t;
        held.stand = held.flight.wire
          ? wireStand(held.flight, to, t)
          : held.flight.born
            ? dropStand(to, t)
            : flightStand(held.flight.from, to, over);
        if (held.spot === "case") held.sunk = smooth((since - OVER_MS) / SINK_MS);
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
      if (held.spot === "case" && !flight) {
        this.putAwayAt = now;
        return null;
      }
      if (!leaving.home) alpha = 1 - clamp01((now - leaving.at) / AWAY_MS);
      if (alpha <= 0) return null;
    }
    // In the cable it is only the light that runs there.
    if (flight?.wire) {
      const t = (now - flight.at) / flight.ms;
      alpha *= flight.wire.out ? clamp01((t - WIRE_IN) / 0.1) : 1 - clamp01(t / 0.15);
    }
    const asks = !leaving && cm.asks;
    const look: CartridgeLook = leaving
      ? "finished"
      : asks
        ? "asking"
        : cm.status === "idle"
          ? "resting"
          : cm.wait === "checks" || this.facts.checks(id)
            ? "checking"
            : cm.wait !== null && cm.wait !== "job"
              ? "waiting"
              : "working";
    // It stands on its foot, in its slot's mouth, on the tray or on the case's foam.
    const seen = this.seen(stand.x, stand.y, stand.z);
    const unit = seen.unit * stand.k;
    if (flight?.born) alpha *= clamp01((now - flight.at) / (flight.ms * 0.4));
    // Out of its slot, once: a little while it needs the person, all the way when it is finished.
    const rises = (since: number, ms: number) => (still ? 1 : easeOut(since / ms));
    const up = flight
      ? 0
      : asks
        ? ASKS_UP * rises(now - held.askedAt, POP_MS)
        : leaving?.home && !held.spot.startsWith("board:")
          ? OUT_UP * rises(now - leaving.at - TICK_MS, OUT_MS)
          : 0;
    const air = Boolean(flight && !flight.wire && !flight.born);
    const inSlot = /^(slot|board):/.test(held.spot) && !air;
    const sinks = held.sunk > 0;
    return {
      id,
      x: seen.x + (still ? 0 : stumble(now - cm.stumbledAt)),
      y: seen.y - up * seen.unit - (BODY_TALL / 2 - CASE_DEEP * held.sunk) * unit,
      unit,
      mouth: inSlot ? this.seen(stand.x, stand.y, MOUTH).y + 1 : sinks ? seen.y : null,
      small: stand.k < 0.65,
      look,
      place: held.place,
      ...held.runs,
      flying: flight && !flight.wire && !sinks ? { x: stand.x, y: stand.y } : null,
      dark: false,
      settledFor: (now - held.settledAt) / 1000,
      lamps: held.lamps,
      lampFor: (now - held.lampAt) / 1000,
      alpha,
      order: flight && !flight.wire ? stand.y - 6 : stand.y,
      seed: cm.seed,
    };
  }

  /** Where a point of the table is seen, px from the scene's middle. */
  private seen(x: number, y: number, z = 0): Seen {
    const seen = see(x, y, z);
    return { ...seen, y: seen.y - this.frame.lift };
  }

  private boards(peers: readonly StudioGroup[], now: number, still: boolean): BoardFrame[] {
    const here = new Set(peers.map((peer) => peer.id));
    const fresh = peers.filter((peer) => !this.boardsSeen.has(peer.id));
    const staying = [...this.boardsSeen.keys()].some((id) => here.has(id));
    // One that joins is plugged in for all to see. A first look, another page
    // of computers and several at once just stand there.
    const already = still || !this.started || fresh.length > 1;
    const turned = !staying && this.boardsSeen.size > 0 && fresh.length > 0;
    for (const [id, seen] of this.boardsSeen) {
      if (here.has(id)) seen.goneAt = null;
      else seen.goneAt ??= now;
      const since = seen.goneAt === null ? 0 : (now - seen.goneAt) * UNPLUG_RATE;
      if (since > HERE_MS || (seen.goneAt !== null && (still || turned || fresh.length > 0)))
        this.boardsSeen.delete(id);
    }
    for (const peer of fresh) {
      const taken = new Set([...this.boardsSeen.values()].map(({ port }) => port));
      const before = this.ports.get(peer.id);
      const free =
        before !== undefined && !taken.has(before)
          ? before
          : PORTS.findIndex((_, port) => !taken.has(port));
      const port = free < 0 ? PORTS.length - 1 : free;
      this.ports.set(peer.id, port);
      this.boardsSeen.set(peer.id, {
        port,
        since: already || turned ? Number.NEGATIVE_INFINITY : now,
        reachable: peer.reachable,
        turnedAt: Number.NEGATIVE_INFINITY,
        goneAt: null,
      });
    }
    const reachable = new Map(peers.map((peer) => [peer.id, peer.reachable]));
    const closed = peers.length > boardsOpenIn(this.room);
    const narrow = this.room.width / this.room.height < 1.3;
    return [...this.boardsSeen].map(([id, seen]) => {
      const inReach = reachable.get(id) ?? seen.reachable;
      if (inReach !== seen.reachable) {
        seen.reachable = inReach;
        seen.turnedAt = now;
      }
      // Off: dark, then loose. Back: plugged in, then lit.
      const turned = still ? Number.POSITIVE_INFINITY : now - seen.turnedAt;
      const lit = clamp01((turned - (inReach ? DARK_MS : 0)) / DARK_MS);
      const loose = smooth((turned - (inReach ? 0 : LOOSE_AT_MS)) / MOVE_MS);
      const age =
        seen.goneAt === null ? now - seen.since : HERE_MS - (now - seen.goneAt) * UNPLUG_RATE;
      const { side, at } = portOf(seen.port, narrow);
      return {
        id,
        port: seen.port,
        side,
        at,
        closed,
        on: inReach ? lit : 1 - lit,
        etched: clamp01(age / ETCH_MS),
        socket: easeOut((age - ETCH_MS) / SOCKET_MS),
        slid: smooth((age - SLIDE_AT_MS) / SLIDE_MS),
        plugged: Math.min(
          smooth((age - PLUG_AT_MS) / PLUG_MS),
          1 - LOOSE * (inReach ? 1 - loose : loose),
        ),
        pluggedFor: seen.goneAt === null ? age - HERE_MS : Number.POSITIVE_INFINITY,
        working: 0,
        asks: false,
      };
    });
  }
}

const peerOf = ({ id, side, at, closed }: BoardFrame): Peer => ({ id, side, at, closed });

/** The part of its way through a cable a cartridge takes before it comes out. */
const WIRE_IN = 0.82;

/** Whether a cartridge goes to its new place through a computer's cable. */
function wireOf(held: Cartridge, to: Spot): Flight["wire"] | null {
  const board = (spot: Spot) => (spot.startsWith("board:") ? spot.slice("board:".length) : null);
  const there = board(to);
  if (there && held.spot === "console") return { board: there, out: true };
  const from = board(held.spot);
  return from && to === "console" ? { board: from, out: false } : null;
}

/** Out of the cable it drops into its slot; on its way home it is lifted out and gone. */
function wireStand({ from, wire }: Flight, to: Stand, t: number): Stand {
  if (wire?.out) return { ...to, z: to.z + 1.3 * (1 - easeOut((t - WIRE_IN) / (1 - WIRE_IN))) };
  return t < 1 ? { ...from, z: from.z + easeOut(t / 0.15) } : to;
}

/** What a cartridge has in its computer's cable now. */
function wired(held: Cartridge, now: number): BeadFrame[] {
  const wire = held.flight?.wire;
  if (held.flight && wire) {
    const t = clamp01((now - held.flight.at) / (held.flight.ms * (wire.out ? WIRE_IN : 1)));
    const kind = wire.out ? "job" : "saved";
    return t < 1
      ? [{ board: wire.board, kind, at: wire.out ? smooth(t) : 1 - smooth(t), out: wire.out }]
      : [];
  }
  if (!held.spot.startsWith("board:")) return [];
  const board = held.spot.slice("board:".length);
  const home = (since: number, kind: BeadFrame["kind"]): BeadFrame[] => {
    const t = (now - since) / WIRE_MS;
    return t >= 0 && t < 1 ? [{ board, kind, at: 1 - smooth(t), out: false }] : [];
  };
  return [...home(held.lampAt, "saved"), ...home(held.askedAt, "asks")];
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
const partOf = (spot: Spot): string => spot.replace(/^slot:/, "").replace(/^board:/, "@");

function standAt(plan: Plan, spot: Spot, seat: number): Stand {
  if (spot === "console") return IN_CONSOLE;
  if (spot === "case") return caseStand(plan, seat);
  return spot === "tray" ? trayStand(plan, seat) : slotStand(plan, partOf(spot), seat);
}

const ALL_THERE: ReadonlyMap<string, number> = new Map();

/** The console's own middle, scene px: where the GM stands. */
export const CONSOLE_SEEN = see(CONSOLE.x, CONSOLE.y, 0.05 + 1.25 * CONSOLE.size);
