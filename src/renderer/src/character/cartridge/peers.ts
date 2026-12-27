import { see } from "./camera";

// Where the other computers lie round the table (./layout.ts): to the right,
// the left, behind and in front of it, each on a cable of its own. A new
// circuit runs from the console to the edge, and the cable's plug goes into
// the connector there. While there is room each is a small board with its
// cartridges; past that each is only its console, until one is opened.

/** A side of the table a computer can stand at. */
export type Side = "right" | "left" | "back" | "front";
/** A computer as the layout needs it: the port it has, and whether only its console shows. */
export type Peer = { id: string; port: number; closed: boolean };

/** The ports in the order they are taken, so the table stays in the middle: side by side, then round again. */
export const PORTS: readonly { side: Side; at: number }[] = [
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
/** More computers than this show their consoles alone. */
export const OPEN_BOARDS = 4;

const FIRST = { side: "right", at: 0 } as const;
export const portOf = (port: number) => PORTS[port] ?? FIRST;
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
/** A console stands up this high, in world units, and in front of the table it hides what is behind it. */
const CONSOLE_HIGH = 1.9;
const FRONT_MORE = 0.55;
/** A new circuit runs this far beside the copper line. */
export const LANE = 0.34;
/** Px a closed console's words need over or under it. */
const WORDS_PX = 96;

type Size = { half: number; deep: number; columns: number };
function sizeOf(side: Side, closed: boolean, boxes: number): Size {
  if (closed) return { half: 1.35, deep: 1.12, columns: 1 };
  if (sideways(side)) {
    const columns = Math.ceil(boxes / 3);
    return {
      half: Math.max(1.75, (columns * BOX.across) / 2 + 0.35),
      deep: 4.25 + (Math.ceil(boxes / columns) - 1) * BOX.deep,
      columns,
    };
  }
  const columns = Math.ceil(boxes / 2);
  return {
    half: (3.3 + columns * BOX.across) / 2,
    deep: 2.3 + (Math.min(2, boxes) - 1) * BOX.deep,
    columns,
  };
}

/** Where a port lies on the table's edge. */
function portAt({ side, at }: { side: Side; at: number }, table: Table): [number, number] {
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
): Map<string, readonly number[]> {
  const plan = new Map<string, readonly number[]>();
  const mats = peers.map((peer) => {
    const port = portOf(peer.port);
    const boxes = boxesOf(peer.id);
    return { ...peer, ...port, boxes, ...sizeOf(port.side, peer.closed, boxes) };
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
    const widest = Math.max(0, ...own.map(({ half }) => half));
    const x = outward(side)[0] * (table.half + CABLE + widest);
    const [one, two] = own;
    if (!one) continue;
    if (!two) {
      // Alone on its side it stands by its port, its middle a little nearer the table's.
      const y = (one.at === 0 ? 1 : -1) * (one.closed ? table.line : 1.4);
      beside(one, x, y + one.deep / 2);
      continue;
    }
    // The nearer one's console stands up into the air between the two.
    const between = one.closed && two.closed ? 2.9 : CONSOLE_HIGH;
    const all = one.deep + between + two.deep;
    const top = (table.back + table.front) / 2 + all / 2 + 0.4;
    beside(one, x, top);
    beside(two, x, top - one.deep - between);
  }
  for (const side of ["back", "front"] as const) {
    const own = mats
      .filter((mat) => mat.side === side)
      .sort((a, b) => portAt(a, table)[0] - portAt(b, table)[0]);
    const wide = own.reduce((sum, { half }) => sum + half * 2 + 0.7, -0.7);
    // A row wider than the table keeps clear of those beside it.
    const wider = wide / 2 > table.half + CABLE - 0.3;
    const edge = { back: wider ? furthest : table.back, front: wider ? nearest : table.front };
    let x = -wide / 2;
    for (const mat of own) {
      const back = side === "back" ? edge.back + CABLE + mat.deep : edge.front - CABLE - FRONT_MORE;
      put(mat, x + mat.half, back);
      x += mat.half * 2 + 0.7;
    }
  }
  return plan;
}

/** How far a computer reaches from the world's middle, scene px, its console and its words included. */
export function peerReach(
  plan: ReadonlyMap<string, readonly number[]>,
  { id, port, closed }: Peer,
): { left: number; right: number; up: number; down: number } | null {
  const [x = 0, half = 0, , front = 0] = plan.get(`board:${id}`) ?? [];
  const foot = plan.get(`foot:${id}`);
  if (!foot) return null;
  const { side } = portOf(port);
  const { unit, y } = see(0, front);
  const head = see(foot[0] ?? 0, foot[1] ?? 0, CONSOLE_HIGH).y;
  return {
    left: (half - x) * unit,
    right: (half + x) * unit,
    up: -head + (closed && side === "back" ? WORDS_PX : 24),
    down: y + (closed && side !== "back" ? WORDS_PX : 0),
  };
}
