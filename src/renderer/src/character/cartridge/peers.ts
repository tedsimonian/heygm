import { see } from "./camera";

// Where the other computers lie round the table (./layout.ts): to the right,
// the left, behind and in front of it, each on a cable of its own. A new
// circuit runs from the console to the edge, and the cable's plug goes into
// the connector there. While there is room each is a small board with its
// cartridges; past that each is only its console. Its name lies under it, or
// over it behind the table, on the side that leads away.

/** A side of the table a computer can stand at. */
export type Side = "right" | "left" | "back" | "front";
/** A port: its side of the table, and how many of that side's are taken before it. */
export type Port = { side: Side; at: number };
/** A computer as the layout needs it: its port, and whether only its console shows. */
export type Peer = Port & { id: string; closed: boolean };

/** The ports in the order they are taken, so the table stays in the middle: side by side, then round again. */
export const PORTS: readonly Port[] = [
  { side: "right", at: 0 },
  { side: "left", at: 0 },
  { side: "back", at: 0 },
  { side: "front", at: 0 },
  { side: "right", at: 1 },
  { side: "left", at: 1 },
  { side: "back", at: 1 },
  { side: "front", at: 1 },
  { side: "back", at: 2 },
  { side: "front", at: 2 },
];

/** The port a computer has. In a room narrower than the table is wide, all lie behind it and in front. */
export function portOf(port: number, narrow: boolean): Port {
  if (narrow) return { side: port % 2 ? "front" : "back", at: port >> 1 };
  return PORTS[port] ?? { side: "right", at: 0 };
}
export const sideways = (side: Side) => side === "right" || side === "left";
/** Which way a side lies from the middle, along its own axis. */
export const outward = (side: Side): readonly [number, number] =>
  ({ right: [1, 0], left: [-1, 0], back: [0, 1], front: [0, -1] })[side] as [number, number];

/** The table a computer plugs into: its edges, its copper line, and where its areas leave a way through. */
export type Table = {
  half: number;
  back: number;
  front: number;
  line: number;
  /** The gaps between two areas, x, in the row behind the console and in the row before it. */
  gaps: { back: readonly number[]; front: readonly number[] };
};

const BOX = { across: 2.62, deep: 1.55 } as const;
/** From the table's edge to a computer: room for its cable. */
const CABLE = 1.35;
/** A console stands nearer, and those in front of the table stand far enough to hide nothing of it. */
const CONSOLE_CABLE = { back: 0.95, front: 1.87, side: 1 } as const;
/** A console stands up this high, in world units, and in front of the table it hides what is behind it. */
const CONSOLE_HIGH = 1.9;
const FRONT_MORE = 0.55;
/** A new circuit runs this far beside the copper line. */
export const LANE = 0.34;
/** Px of the window a computer's name needs on its line, and beside its neighbour's. */
const NAME_LINE = 34;
/** What a computer's name may take: more of a wide window, so two names that begin alike can be told apart. */
export const nameWideIn = (across: number) => Math.max(132, Math.min(160, across / 9));

/** `room`: the half width it keeps to itself; its mat may be narrower. */
type Size = { half: number; room: number; deep: number; columns: number };
function sizeOf(side: Side, closed: boolean, boxes: number): Size {
  if (closed) return { half: 1.35, room: 1.5, deep: 1.12, columns: 1 };
  if (sideways(side)) {
    const columns = Math.ceil(boxes / 3);
    const half = Math.max(1.75, (columns * BOX.across) / 2 + 0.35);
    return {
      half,
      room: half,
      deep: 4.25 + (Math.ceil(boxes / columns) - 1) * BOX.deep,
      columns,
    };
  }
  const columns = Math.ceil(boxes / 2);
  const half = (3.3 + columns * BOX.across) / 2;
  return {
    half,
    room: half,
    deep: 2.3 + (Math.min(2, boxes) - 1) * BOX.deep,
    columns,
  };
}

/** Where a port lies on the table's edge. */
function portAt({ side, at }: Port, table: Table): [number, number] {
  if (sideways(side)) return [outward(side)[0] * table.half, at === 0 ? table.line : -table.line];
  const edge = side === "back" ? table.back : table.front;
  // The gap nearest the middle first, so the ways stay short.
  const gaps = [...table.gaps[side as "back" | "front"]].sort(
    (a, b) => Math.abs(a) - Math.abs(b) || (side === "back" ? a - b : b - a),
  );
  return [gaps[at] ?? (at % 2 ? -1 : 1) * table.half * 0.62, edge];
}

/** The new circuit's way to a port: out of the console, beside the copper line, and to the edge. */
function wayTo({ side }: { side: Side }, [x, y]: readonly [number, number], table: Table) {
  if (sideways(side)) {
    const s = Math.sign(x);
    const away = Math.sign(y);
    const lane = y - away * LANE;
    return [
      [0, away * 0.6],
      [s * LANE, lane],
      [s * (table.half - 1.2), lane],
      [s * (table.half - 1.2 + LANE), y],
      [x, y],
    ];
  }
  const away = Math.sign(y);
  const s = Math.sign(x) || 1;
  const lane = away * (table.line + LANE);
  return [
    [0, away * 0.6],
    [s * LANE, lane],
    [x - s * LANE, lane],
    [x, lane + away * LANE],
    [x, y],
  ];
}

/**
 * The parts of every computer on the page: `board:<id>` (its middle, half its
 * width, its back, its front), `foot:<id>` (where its console stands),
 * `jack:<id>` (where its cable leaves it), `port:<id>` (where it goes in),
 * `way:<id>` (the circuit's corners) and `slots:@<id>:<n>`.
 */
export function planPeers(
  peers: readonly Peer[],
  boxesOf: (id: string) => number,
  table: Table,
  scale: number,
  nameWide: number,
): Map<string, readonly number[]> {
  const plan = new Map<string, readonly number[]>();
  const mats = peers.map((peer) => {
    const boxes = boxesOf(peer.id);
    return { ...peer, boxes, ...sizeOf(peer.side, peer.closed, boxes) };
  });
  type Mat = (typeof mats)[number];
  const put = (mat: Mat, x: number, back: number) => {
    const { id, half, deep, columns, side, closed, boxes } = mat;
    const front = back - deep;
    const flat = !sideways(side);
    plan.set(`board:${id}`, [x, half, back, front]);
    const foot = closed
      ? [x, back - 0.62]
      : flat
        ? [x - half + 1.5, (back + front) / 2 - 0.1]
        : [x, back - 0.75];
    plan.set(`foot:${id}`, foot);
    const [dx, dy] = outward(side);
    plan.set(
      `jack:${id}`,
      flat ? [x, dy > 0 ? front : back] : [x - dx * half, (back + front) / 2 - 0.1],
    );
    const port = portAt(mat, table);
    plan.set(`port:${id}`, port);
    plan.set(`way:${id}`, wayTo(mat, port, table).flat());
    if (closed) return;
    for (let n = 0; n < boxes; n++) {
      const column = n % columns;
      const row = Math.floor(n / columns);
      plan.set(
        `slots:@${id}:${n}`,
        flat
          ? [x - half + 3 + (column + 0.5) * BOX.across, back - 1.1 - row * BOX.deep]
          : [x + (column - (columns - 1) / 2) * BOX.across, back - 2.9 - row * BOX.deep],
      );
    }
  };

  // How far the ones beside the table reach behind it and in front of it.
  let furthest = table.back;
  let nearest = table.front;
  const beside = (mat: Mat, x: number, back: number) => {
    put(mat, x, back);
    furthest = Math.max(furthest, back);
    nearest = Math.min(nearest, back - mat.deep);
  };
  for (const side of ["right", "left"] as const) {
    const own = mats.filter((mat) => mat.side === side).sort((a, b) => a.at - b.at);
    const widest = Math.max(0, ...own.map(({ room }) => room));
    const [one, two] = own;
    if (!one) continue;
    const cable = one.closed ? CONSOLE_CABLE.side : CABLE;
    const x = outward(side)[0] * (table.half + cable + widest);
    if (one.closed) {
      // A console stands by its own port, and clear of the name of the one behind it.
      const { unit, y } = see(0, 0, CONSOLE_HIGH);
      const clear = 0.9 + (NAME_LINE / scale - y) / (-see(0, 1).y * (unit / see(0, 0).unit));
      const off = Math.max(table.line + 0.35, clear / 2);
      for (const mat of own) beside(mat, x, (mat.at === 0 ? off : -off) + 0.4);
      continue;
    }
    if (!two) {
      // Alone on its side it stands by its port, its middle a little nearer the table's.
      const y = one.at === 0 ? 1.2 : -1.6;
      beside(one, x, y + one.deep / 2);
      continue;
    }
    // The nearer one's console stands up into the air between the two.
    const all = one.deep + CONSOLE_HIGH + two.deep;
    const top = (table.back + table.front) / 2 + all / 2 + 0.4;
    beside(one, x, top);
    beside(two, x, top - one.deep - CONSOLE_HIGH);
  }
  for (const side of ["back", "front"] as const) {
    const own = mats
      .filter((mat) => mat.side === side)
      .sort((a, b) => portAt(a, table)[0] - portAt(b, table)[0]);
    // Each stands far enough from the next for their names.
    const least = nameWide / (scale * see(0, side === "back" ? table.back : table.front).unit);
    const roomOf = ({ room, closed }: Mat) =>
      closed ? Math.max(room * 2 + 0.7, least) : room * 2 + 0.7;
    const wide = own.reduce((sum, mat) => sum + roomOf(mat), 0);
    // A row wider than the table keeps clear of those beside it.
    const wider = wide / 2 > table.half + CABLE;
    const edge = { back: wider ? furthest : table.back, front: wider ? nearest : table.front };
    let x = -wide / 2;
    for (const mat of own) {
      const cable = mat.closed
        ? CONSOLE_CABLE
        : { back: CABLE + 0.15, front: CABLE + FRONT_MORE + 0.1 };
      const back = side === "back" ? edge.back + cable.back + mat.deep : edge.front - cable.front;
      put(mat, x + roomOf(mat) / 2, back);
      x += roomOf(mat);
    }
  }
  return plan;
}

/** How far a name wider than its computer moves away from the table, scene px. */
export const nameLean = (side: Side, half: number, nameHalf: number): number =>
  sideways(side) ? outward(side)[0] * Math.max(0, nameHalf - half) : 0;

/** How far a computer reaches from the world's middle, scene px, its console and its name included. */
export function peerReach(
  plan: ReadonlyMap<string, readonly number[]>,
  { id, side }: Peer,
): { left: number; right: number; up: number; down: number } | null {
  const [x = 0, half = 0, , front = 0] = plan.get(`board:${id}`) ?? [];
  const foot = plan.get(`foot:${id}`);
  if (!foot) return null;
  const { unit, y } = see(0, front);
  const head = see(foot[0] ?? 0, foot[1] ?? 0, CONSOLE_HIGH).y;
  const [scale = 1] = plan.get("fit") ?? [];
  const name = NAME_LINE / scale;
  // The name too, where it is wider than the computer.
  const wide = (plan.get("names")?.[0] ?? 0) / 2 / scale;
  const middle = x * unit + nameLean(side, half * unit, wide);
  return {
    left: Math.max((half - x) * unit, wide - middle),
    right: Math.max((half + x) * unit, wide + middle),
    up: -head + (side === "back" ? name : 0),
    down: y + (side === "back" ? 0 : name),
  };
}
