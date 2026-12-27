import { see } from "./camera";

// Where every part of the table lies, in world units (./camera.ts): worked out
// from the list of work areas and how many cartridges each place holds, so the
// table grows with the crew and takes any number of areas. The GM's console is
// the middle of it: one row of areas stands behind the console and one in
// front, the trays for resting cartridges left and right of it, and the other
// computers' mats beside the table.

/** A work area as the table needs it: its name, and the family its neighbours share a heading with. */
export type Area = { id: string; family?: string | undefined };

/** The parts by name. Each value is a list of numbers, so one plan can glide into the next. */
export type Plan = ReadonlyMap<string, readonly number[]>;

/** How many cartridges a slot box holds, and how many a pair of trays. */
export const SLOTS = 3;
export const TRAYS = 16;
/** Seats of a tray in one row, and the two rows of it. */
const TRAY_ACROSS = 4;

/** From one slot box to the next: beside it, and behind it. */
const BOX = { across: 2.62, deep: 1.55 } as const;
const AREA_GAP = 0.32;
const FAMILY_GAP = 0.3;
const TRAY = { halfWidth: 1.55, deep: 1.95 } as const;
/** Half the console's width, and the room it needs to each side of the middle row. */
const CONSOLE_HALF = 1.8;
const MIDDLE_ROW = 1.75;
/** The table is never narrower than the console with a tray on each side. */
const LEAST_WIDTH = 11.4;
const EDGE = 0.55;
/** The window's usual room: the shape the table keeps as near as it can while it grows. */
const ROOM_SHAPE = 2.15;
/** From a copper line to the middle of the nearest box behind it, and in front of it, where cartridges stand up into the way. */
const BEHIND_LINE = 1.98;
const BEFORE_LINE = 1.55;
/** From a box's middle to its area's name. */
const NAME_BEFORE = 0.92;
/** From an area's name to its family's, on the near edge of the field they share. */
const FAMILY_BEFORE = 0.6;
const MOST_DEEP = 6;

const boxesFor = (count: number) => Math.max(1, Math.ceil(count / SLOTS));

/** The areas in two rows, one behind the console and one in front, a family never split when it can be helped. */
export function rowsOf(areas: readonly Area[]): [readonly Area[], readonly Area[]] {
  const half = Math.ceil(areas.length / 2);
  let cut = half;
  let off = Number.POSITIVE_INFINITY;
  for (let at = 1; at < areas.length; at++) {
    const family = areas[at]?.family;
    if (family !== undefined && family === areas[at - 1]?.family) continue;
    if (Math.abs(at - half) < off) {
      off = Math.abs(at - half);
      cut = at;
    }
  }
  return [areas.slice(0, cut), areas.slice(cut)];
}

type Row = { deep: number; width: number; across: number[] };
/** One row with its boxes stacked at most `deep`: how many stand side by side in each area, and how wide that is. */
function rowAt(areas: readonly Area[], boxes: ReadonlyMap<string, number>, deep: number): Row {
  const across = areas.map((area) => Math.ceil((boxes.get(area.id) ?? 1) / deep));
  const gaps = areas.reduce(
    (sum, area, at) =>
      at === 0 ? 0 : sum + AREA_GAP + (area.family === areas[at - 1]?.family ? 0 : FAMILY_GAP),
    0,
  );
  const width = across.reduce((sum, columns) => sum + columns * BOX.across, gaps);
  const used = Math.max(
    1,
    ...areas.map((area, at) => Math.ceil((boxes.get(area.id) ?? 1) / (across[at] ?? 1))),
  );
  return { deep: used, width, across };
}

/** Where the table's edges and its two copper lines lie, for rows this deep. */
function depthOf(behind: number, before: number, trays: number) {
  const line = Math.max(MIDDLE_ROW, (trays * TRAY.deep + 0.1) / 2) + 0.3;
  return {
    line,
    back: line + BEHIND_LINE + (behind - 1) * BOX.deep + 1.05,
    front: -(line + BEFORE_LINE + (before - 1) * BOX.deep + NAME_BEFORE + FAMILY_BEFORE + 0.5),
  };
}

/** How big the table can be drawn in the usual room, to choose between shapes. */
function sizeOf(width: number, back: number, front: number): number {
  const across = width * see(0, front).unit;
  const down = see(0, front).y - see(0, back).y;
  return Math.min(ROOM_SHAPE / across, 1 / down);
}

/** The other computers' mats: right, left, then a second one before each, then a column further right. */
const PEER_SIDES = [
  { side: 1, column: 0, behind: true },
  { side: -1, column: 0, behind: true },
  { side: 1, column: 0, behind: false },
  { side: -1, column: 0, behind: false },
  { side: 1, column: 1, behind: true },
] as const;
const peerPlace = (index: number) =>
  PEER_SIDES[index] ?? { side: 1, column: index - 3, behind: true };
/** A mat's least half width, its first box and its front edge from what is behind them, and its gap to the table. */
const PEER = { least: 1.75, firstBox: 2.9, front: 1.35, gap: 0.75 } as const;

/**
 * The whole table. `counts` says how many seats each place needs: an area by
 * its name, `case` for the trays, `@` and its name for another computer.
 * Parts: `mat` (half its width, its back, its front), `line` (the copper
 * lines' distance from the middle), `slots:<place>:<n>` and `tray:<n>` (their
 * middles), `name:<area>`, `family:<name>` (left, right, back, front),
 * `board:<id>` (its middle, half its width, its back, its front).
 */
export function planTable(
  areas: readonly Area[],
  counts: ReadonlyMap<string, number>,
  peers: readonly string[] = [],
): Plan {
  const boxes = new Map(areas.map((area) => [area.id, boxesFor(counts.get(area.id) ?? 0)]));
  const trays = Math.max(1, Math.ceil((counts.get("case") ?? 0) / TRAYS));
  const [behind, before] = rowsOf(areas);
  let best: { rows: [Row, Row]; width: number; score: number } | undefined;
  for (let a = 1; a <= MOST_DEEP; a++)
    for (let b = 1; b <= MOST_DEEP; b++) {
      const rows: [Row, Row] = [rowAt(behind, boxes, a), rowAt(before, boxes, b)];
      const width = Math.max(LEAST_WIDTH, rows[0].width + EDGE * 2, rows[1].width + EDGE * 2);
      const { back, front } = depthOf(rows[0].deep, rows[1].deep, trays);
      const score = sizeOf(width, back, front);
      if (!best || score > best.score + 1e-9) best = { rows, width, score };
    }
  const { rows, width } = best as NonNullable<typeof best>;
  const { line, back, front } = depthOf(rows[0].deep, rows[1].deep, trays);
  const half = width / 2;
  const plan = new Map<string, readonly number[]>([
    ["mat", [half, back, front]],
    ["line", [line]],
  ]);

  for (const [index, row] of [behind, before].entries()) {
    const { across, width: used, deep } = rows[index as 0 | 1];
    const away = index === 0 ? 1 : -1;
    // What the row leaves free is shared out, so the areas stand evenly over the whole table.
    const spare = (width - EDGE * 2 - used) / Math.max(1, row.length);
    let x = -half + EDGE;
    const families = new Map<string, [number, number]>();
    row.forEach((area, at) => {
      if (at > 0) x += AREA_GAP + (area.family === row[at - 1]?.family ? 0 : FAMILY_GAP);
      const columns = across[at] ?? 1;
      const own = columns * BOX.across + spare;
      const middle = x + own / 2;
      const first = away * (line + (away > 0 ? BEHIND_LINE : BEFORE_LINE));
      const count = boxes.get(area.id) ?? 1;
      let nearest = first;
      for (let n = 0; n < count; n++) {
        const y = first + away * Math.floor(n / columns) * BOX.deep;
        nearest = Math.min(nearest, y);
        plan.set(`slots:${area.id}:${n}`, [
          middle + ((n % columns) - (columns - 1) / 2) * BOX.across,
          y,
        ]);
      }
      plan.set(`name:${area.id}`, [middle, nearest - NAME_BEFORE]);
      if (area.family !== undefined) {
        const reach = families.get(area.family);
        families.set(area.family, [reach?.[0] ?? x, x + own]);
      }
      x += own;
    });
    const far = line + (away > 0 ? BEHIND_LINE : BEFORE_LINE) + (deep - 1) * BOX.deep;
    for (const [family, [left, right]] of families)
      plan.set(
        `family:${family}`,
        away > 0
          ? [left, right, far + 0.72, line + BEHIND_LINE - NAME_BEFORE - FAMILY_BEFORE]
          : [left, right, -line - 0.24, -far - NAME_BEFORE - FAMILY_BEFORE],
      );
  }

  const trayX = (CONSOLE_HALF + half - 0.15) / 2;
  for (let n = 0; n < trays; n++)
    for (const side of [0, 1])
      plan.set(`tray:${n * 2 + side}`, [
        side ? trayX : -trayX,
        ((trays - 1) / 2 - n) * TRAY.deep - 0.05,
      ]);

  const mats = peers.map((id, index) => {
    const count = boxesFor(counts.get(`@${id}`) ?? 0);
    const columns = Math.ceil(count / 3);
    return {
      id,
      count,
      columns,
      ...peerPlace(index),
      half: Math.max(PEER.least, (columns * BOX.across) / 2 + 0.35),
      deep: PEER.firstBox + (Math.ceil(count / columns) - 1) * BOX.deep + PEER.front,
    };
  });
  for (const mat of mats) {
    const widest = (column: number) =>
      Math.max(
        0,
        ...mats
          .filter((other) => other.side === mat.side && other.column === column)
          .map((other) => other.half),
      );
    let x = half + PEER.gap + widest(0);
    for (let column = 1; column <= mat.column; column++)
      x += widest(column - 1) + 0.35 + widest(column);
    // The consoles of the nearer mats stand up into the gap between the two.
    const top = mat.behind ? mat.deep : -0.95;
    plan.set(`board:${mat.id}`, [mat.side * x, mat.half, top, top - mat.deep]);
    for (let n = 0; n < mat.count; n++)
      plan.set(`slots:@${mat.id}:${n}`, [
        mat.side * x + ((n % mat.columns) - (mat.columns - 1) / 2) * BOX.across,
        top - PEER.firstBox - Math.floor(n / mat.columns) * BOX.deep,
      ]);
  }
  return plan;
}

/** A cartridge's stand: its middle's place on the table, and its size next to the picture's own. */
export type Stand = { x: number; y: number; z: number; k: number };

const at = (plan: Plan, part: string): readonly [number, number] => {
  const [x = 0, y = 0] = plan.get(part) ?? [];
  return [x, y];
};

/** The seat's slot in its area's boxes, or in another computer's: the middle one of a box first. */
export function slotStand(plan: Plan, place: string, seat: number): Stand {
  const [x, y] = at(plan, `slots:${place}:${Math.floor(seat / SLOTS)}`);
  return { x: x + ([0, 0.733, -0.733][seat % SLOTS] ?? 0), y: y + 0.1, z: 0.3, k: 0.78 };
}

/** The seat's place in the trays: the back rows of a pair first, the left tray before the right one. */
export function trayStand(plan: Plan, seat: number): Stand {
  const pair = Math.floor(seat / TRAYS);
  const row = Math.floor((seat % TRAYS) / (TRAY_ACROSS * 2));
  const side = Math.floor(seat / TRAY_ACROSS) % 2;
  const [x, y] = at(plan, `tray:${pair * 2 + side}`);
  return {
    x: x + ((seat % TRAY_ACROSS) - (TRAY_ACROSS - 1) / 2) * 0.68,
    y: y + 0.26 - row * 0.6,
    z: 0.12,
    k: 0.6,
  };
}

/** Px over the back row that its cartridges and their names stand up into. */
const NAMES_ABOVE = 64;

/** How far the table reaches from the world's middle, scene px: to each side, up and down. */
export function reachOf(plan: Plan): { left: number; right: number; up: number; down: number } {
  const [half = 0, back = 0, front = 0] = plan.get("mat") ?? [];
  const reach = {
    left: half * see(0, front).unit,
    right: half * see(0, front).unit,
    up: NAMES_ABOVE - see(0, back).y,
    down: see(0, front).y,
  };
  for (const [part, value] of plan) {
    if (!part.startsWith("board:")) continue;
    const [x = 0, wide = 0, top = 0, bottom = 0] = value;
    const side = x < 0 ? "left" : "right";
    reach[side] = Math.max(reach[side], (Math.abs(x) + wide) * see(0, bottom).unit);
    reach.up = Math.max(reach.up, NAMES_ABOVE - see(0, top).y);
    reach.down = Math.max(reach.down, see(0, bottom).y);
  }
  return reach;
}
