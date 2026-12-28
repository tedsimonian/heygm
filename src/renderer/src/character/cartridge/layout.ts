import { MIN_FIT } from "../crew/sceneFrame";
import { see, UNIT } from "./camera";
import { nameWideIn, type Peer, peerReach, planPeers } from "./peers";

// Where every part of the table lies, in world units (./camera.ts): worked out
// from the list of work areas and how many cartridges each place holds, so the
// table grows with the crew and takes any number of areas. The GM's console is
// the middle of it: one row of areas stands behind the console and one in
// front, the trays for resting cartridges left and right of it while anyone
// rests, and the other computers round the table (./peers.ts). Letters keep
// their size however small the table is drawn, so in a small window the rows
// step apart and the table widens until every name has a place of its own.

/** A work area as the table needs it: its name, and the family its neighbours share a heading with. */
export type Area = { id: string; family?: string | undefined };

/** The parts by name. Each value is a list of numbers, so one plan can glide into the next. */
export type Plan = ReadonlyMap<string, readonly number[]>;

/** How many cartridges a slot box holds, the resting tray, and the open case. */
export const SLOTS = 3;
export const TRAY = 8;
export const CASE = 8;
/** Seats of the tray, and of the case, in one of their two rows. */
const ACROSS = 4;

/** The window's room for the scene, px. */
export type Room = { width: number; height: number };
const ANY_ROOM: Room = { width: Number.POSITIVE_INFINITY, height: Number.POSITIVE_INFINITY };
/** Clear air round the scene, scene px. */
export const AIR = 24;
/** A room lower than this shows fewer cartridges, so the table stays big enough to read. */
const LOW_ROOM = 470;
/** How many cartridges an area shows before a number counts the rest, and another computer's board. */
export const shownIn = ({ height }: Room) => (height < LOW_ROOM ? 6 : 9);
export const BOARD_SHOWN = 6;
/** More computers than this show their consoles alone; a low room has no height for a board behind the table and one before it. */
export const boardsOpenIn = ({ height }: Room) => (height < LOW_ROOM ? 3 : 4);
/** Px a name needs on its line, and beside its neighbour's. */
const NAME_LINE = 25;
const NAME_WIDE = 106;
/** The names' px in this room: in one too narrow for five side by side they are cut shorter, so the table stays inside it. */
const namesIn = ({ width }: Room) => ({
  area: Math.min(NAME_WIDE, width / 5.6),
  computer: nameWideIn(width),
});
/** The table widens this far for its names, and no further. */
const WIDEST = 1.56;

/** From one slot box to the next: beside it, and behind it. */
const BOX = { across: 3.3, deep: 2 } as const;
const AREA_GAP = 0.32;
const FAMILY_GAP = 0.3;
/** Half the console's width, and the room it needs to each side of the middle row. */
const CONSOLE_HALF = 1.8;
const MIDDLE_ROW = 1.75;
/** The table is never narrower than the console with the tray and the case beside it. */
const LEAST_WIDTH = 11.4;
const EDGE = 0.55;
/** The window's usual room: the shape the table keeps as near as it can while it grows. */
const ROOM_SHAPE = 2.15;
/** From a copper line to the middle of the nearest box behind it, and in front of it, where cartridges stand up into the way. */
const BEHIND_LINE = 1.9;
const BEFORE_LINE = 2.15;
/** From a box's middle to its area's name. */
const NAME_BEFORE = 0.92;
/** From an area's name to its family's, on the near edge of the field they share. */
const FAMILY_BEFORE = 0.6;
const MOST_DEEP = 6;

type Boxes = ReadonlyMap<string, number>;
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
function rowAt(areas: readonly Area[], boxes: Boxes, deep: number): Row {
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

/** The copper lines' distance from the middle. */
const LINE = MIDDLE_ROW + 0.3;
/** Where the table's edges lie, for rows this deep and family names this far from the areas'. */
function depthOf(behind: number, before: number, family: number) {
  return {
    back: LINE + BEHIND_LINE + (behind - 1) * BOX.deep + 1.05 + family - FAMILY_BEFORE,
    front: -(LINE + BEFORE_LINE + (before - 1) * BOX.deep + NAME_BEFORE + family + 0.5),
  };
}

/** How big the table can be drawn in the usual room, to choose between shapes. */
function sizeOf(width: number, back: number, front: number): number {
  const across = width * see(0, front).unit;
  const down = see(0, front).y - see(0, back).y;
  return Math.min(ROOM_SHAPE / across, 1 / down);
}

type Rows = { rows: [Row, Row]; width: number };
/** The two rows' shape that can be drawn largest. */
function shapeOf(
  [behind, before]: readonly [readonly Area[], readonly Area[]],
  boxes: Boxes,
): Rows {
  let best: (Rows & { score: number }) | undefined;
  for (let a = 1; a <= MOST_DEEP; a++)
    for (let b = 1; b <= MOST_DEEP; b++) {
      const rows: [Row, Row] = [rowAt(behind, boxes, a), rowAt(before, boxes, b)];
      const width = Math.max(LEAST_WIDTH, rows[0].width + EDGE * 2, rows[1].width + EDGE * 2);
      const { back, front } = depthOf(rows[0].deep, rows[1].deep, FAMILY_BEFORE);
      const score = sizeOf(width, back, front);
      if (!best || score > best.score + 1e-9) best = { rows, width, score };
    }
  return best as Rows;
}

/**
 * The whole table. `counts` says how many seats each place needs: an area by
 * its name, `tray` for the ones that rest, `@` and its name for another computer.
 * Parts: `mat` (half its width, its back, its front), `line` (the copper
 * lines' distance from the middle), `fit` (the scale it is drawn at in this
 * room), `names` (the px of the window a computer's name may take), `slots:<place>:<n>`, `tray` and `case` (their middles), `name:<area>`
 * (its middle, and the width it may take), `family:<name>` (left, right,
 * back, front), and those of ./peers.ts for each other computer.
 */
export function planTable(
  areas: readonly Area[],
  counts: ReadonlyMap<string, number>,
  peers: readonly Peer[] = [],
  room: Room = ANY_ROOM,
): Plan {
  const boxes = new Map(areas.map((area) => [area.id, boxesFor(counts.get(area.id) ?? 0)]));
  const sides = rowsOf(areas);
  const shape = shapeOf(sides, boxes);
  // A smaller drawing needs more table for its names, which makes the drawing
  // smaller again; a few rounds settle it.
  let scale = 1;
  const names = namesIn(room);
  let plan = planAt(sides, boxes, shape, counts, peers, scale, names);
  for (let round = 0; round < 20; round++) {
    const next = fitOf(plan, peers, room);
    if (Math.abs(next - scale) < 0.002) break;
    scale = (scale + next) / 2;
    plan = planAt(sides, boxes, shape, counts, peers, scale, names);
  }
  return plan;
}

/** The scale the whole scene fits the room at, never above its own size. */
function fitOf(plan: Plan, peers: readonly Peer[], room: Room): number {
  const { left, right, up, down } = reachOf(plan, peers);
  const across = room.width / (2 * (Math.max(left, right) + AIR));
  return Math.max(MIN_FIT, Math.min(1, across, room.height / (up + down + 2 * AIR)));
}

function planAt(
  [behind, before]: readonly [readonly Area[], readonly Area[]],
  boxes: Boxes,
  { rows, width: least }: Rows,
  counts: ReadonlyMap<string, number>,
  peers: readonly Peer[],
  scale: number,
  names: ReturnType<typeof namesIn>,
): Plan {
  const family = Math.max(FAMILY_BEFORE, NAME_LINE / (UNIT * 0.68 * scale));
  const { back, front } = depthOf(rows[0].deep, rows[1].deep, family);
  const line = LINE;
  // The names need room side by side too, and width is what a window has to spare.
  const narrowest = (least - EDGE * 2) / Math.max(behind.length, before.length);
  const wide = names.area / (narrowest * see(0, back).unit * scale);
  const width = least * Math.max(1, Math.min(WIDEST, wide));
  const half = width / 2;
  const plan = new Map<string, readonly number[]>([
    ["mat", [half, back, front]],
    ["line", [line]],
    ["fit", [scale]],
    ["names", [names.computer]],
  ]);

  const gaps: [number[], number[]] = [[], []];
  for (const [index, row] of [behind, before].entries()) {
    const { across, width: used } = rows[index as 0 | 1];
    const away = index === 0 ? 1 : -1;
    // What the row leaves free is shared out, so the areas stand evenly over the whole table.
    const spare = (width - EDGE * 2 - used) / Math.max(1, row.length);
    let x = -half + EDGE;
    const families = new Map<string, [number, number]>();
    row.forEach((area, at) => {
      const gap = at === 0 ? 0 : AREA_GAP + (area.family === row[at - 1]?.family ? 0 : FAMILY_GAP);
      if (gap > 0) gaps[index as 0 | 1].push(x + gap / 2);
      x += gap;
      const columns = across[at] ?? 1;
      const own = columns * BOX.across + spare;
      const middle = x + own / 2;
      const first = away * (line + (away > 0 ? BEHIND_LINE + family - FAMILY_BEFORE : BEFORE_LINE));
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
      plan.set(`name:${area.id}`, [middle, nearest - NAME_BEFORE, own]);
      if (area.family !== undefined) {
        const reach = families.get(area.family);
        families.set(area.family, [reach?.[0] ?? x, x + own]);
      }
      x += own;
    });
    const field =
      away > 0
        ? [back - 0.33, line + BEHIND_LINE - NAME_BEFORE - FAMILY_BEFORE]
        : [-line - 0.24, front + 0.5];
    for (const [name, [left, right]] of families)
      plan.set(`family:${name}`, [left, right, ...field]);
  }

  // The tray and the case lie halfway between the console and the table's edges.
  const beside = (CONSOLE_HALF + half - 0.15) / 2;
  if (counts.has("tray")) plan.set("tray", [-beside, -0.05]);
  plan.set("case", [beside, -0.2]);

  const boxesOf = (id: string) => boxesFor(counts.get(`@${id}`) ?? 0);
  const table = { half, back, front, line, gaps: { back: gaps[0], front: gaps[1] } };
  for (const [part, value] of planPeers(peers, boxesOf, table, scale, names.computer))
    plan.set(part, value);
  return plan;
}

/** A cartridge's stand: its foot's place on the table, and how wide its body is, in world units. */
export type Stand = { x: number; y: number; z: number; k: number };
/** How high a slot's mouth is over the table: what of a cartridge is lower is inside the slot. */
export const MOUTH = 0.33;

const at = (plan: Plan, part: string): readonly [number, number] => {
  const [x = 0, y = 0] = plan.get(part) ?? [];
  return [x, y];
};

/** The seat's slot in its area's boxes, or in another computer's smaller ones: the middle one of a box first. */
export function slotStand(plan: Plan, place: string, seat: number): Stand {
  const [x, y] = at(plan, `slots:${place}:${Math.floor(seat / SLOTS)}`);
  const [apart, k] = place.startsWith("@") ? [0.733, 0.67] : [0.953, 0.88];
  return { x: x + ([0, apart, -apart][seat % SLOTS] ?? 0), y: y + 0.1, z: MOUTH, k };
}

/** The seat's place in the tray: the back row before the front one. */
export function trayStand(plan: Plan, seat: number): Stand {
  const [x, y] = at(plan, "tray");
  return {
    x: x + ((seat % ACROSS) - (ACROSS - 1) / 2) * 0.68,
    y: y + 0.1 - (Math.floor(seat / ACROSS) % 2) * 0.6,
    z: 0.12,
    k: 0.6,
  };
}

/** How big the case is drawn next to its picture. */
export const CASE_SIZE = 0.92;
/** The seat's place in the open case: on its foam, where a cartridge is pushed in. */
export function caseStand(plan: Plan, seat: number): Stand {
  const [x, y] = at(plan, "case");
  const row = seat < ACROSS ? 0.34 : -0.36;
  return {
    x: x + ((seat % ACROSS) - (ACROSS - 1) / 2) * 0.66 * CASE_SIZE,
    y: y + (row - 0.35) * CASE_SIZE,
    z: 0.52 * CASE_SIZE,
    k: 0.56 * CASE_SIZE,
  };
}

/** Px over the back row that its cartridges stand up into. */
const NAMES_ABOVE = 64;

/** How far the table reaches from the world's middle, scene px: to each side, up and down. */
export function reachOf(
  plan: Plan,
  peers: readonly Peer[] = [],
): { left: number; right: number; up: number; down: number } {
  const [half = 0, back = 0, front = 0] = plan.get("mat") ?? [];
  const reach = {
    left: half * see(0, front).unit,
    right: half * see(0, front).unit,
    up: NAMES_ABOVE - see(0, back).y,
    down: see(0, front).y,
  };
  for (const peer of peers) {
    const own = peerReach(plan, peer);
    if (!own) continue;
    for (const way of ["left", "right", "up", "down"] as const)
      reach[way] = Math.max(reach[way], own[way]);
  }
  return reach;
}
