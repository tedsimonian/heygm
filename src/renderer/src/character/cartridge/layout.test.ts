import { describe, expect, test } from "vitest";
import { see } from "./camera";
import {
  AIR,
  type Area,
  boardsOpenIn,
  CASE,
  caseStand,
  type Plan,
  planTable,
  type Room,
  reachOf,
  rowsOf,
  SLOTS,
  shownIn,
  slotStand,
  TRAY,
  trayStand,
} from "./layout";
import { type Peer, PORTS, portOf } from "./peers";

const SIX: Area[] = ["a", "b", "c", "d", "e", "f"].map((id) => ({ id }));
const FAMILIES: Area[] = [
  ...["rules", "story", "levels", "menus"].map((id) => ({ id, family: "design" })),
  { id: "sound", family: "sound" },
  ...["art", "motion"].map((id) => ({ id, family: "art" })),
  ...["code", "tests", "release"].map((id) => ({ id, family: "build" })),
];
const plan = (
  areas: Area[],
  counts: Record<string, number> = {},
  peers: Peer[] = [],
  room?: Room,
) => planTable(areas, new Map(Object.entries(counts)), peers, room);
const mat = (table: Plan) => {
  const [half = 0, back = 0, front = 0] = table.get("mat") ?? [];
  return { half, back, front };
};
const boxes = (table: Plan, start = "slots:") =>
  [...table].filter(([part]) => part.startsWith(start));

/** Each part's own room, half across and half away. */
const ROOM = { slots: [1.6, 0.575], tray: [1.55, 0.85], case: [1.45, 0.9] } as const;
const parts = (table: Plan) =>
  [...table].flatMap(([part, [x = 0, y = 0]]) => {
    const room = ROOM[part.split(":")[0] as keyof typeof ROOM];
    return room && !part.startsWith("slots:@")
      ? [{ part, x, y, wide: room[0], deep: room[1] }]
      : [];
  });
const CONSOLE = { part: "console", x: 0, y: 0, wide: 1.75, deep: 1.6 };

/** Nothing stands on anything else, and all of it is on the board. */
function expectRoom(table: Plan): void {
  const { half, back, front } = mat(table);
  const all = [...parts(table), CONSOLE];
  for (const [index, one] of all.entries()) {
    expect(Math.abs(one.x) + one.wide, one.part).toBeLessThan(half);
    expect(one.y + one.deep, one.part).toBeLessThan(back);
    expect(one.y - one.deep, one.part).toBeGreaterThan(front);
    for (const other of all.slice(index + 1)) {
      const apart =
        Math.abs(one.x - other.x) >= one.wide + other.wide - 1e-9 ||
        Math.abs(one.y - other.y) >= one.deep + other.deep - 1e-9;
      expect(apart, `${one.part} and ${other.part}`).toBe(true);
    }
  }
}

describe("the table's layout", () => {
  test("the board is as wide to the left of the console as to the right, back edge and front edge", () => {
    for (const table of [plan(SIX), plan(FAMILIES), plan(SIX, { c: 20, tray: 40 })]) {
      const { half, back, front } = mat(table);
      const { left, right } = reachOf(table);
      expect(left).toBe(right);
      for (const y of [back, front]) expect(see(-half, y).x).toBeCloseTo(-see(half, y).x);
      // The tray stands as far to its left as the case to its right.
      const [tray, held] = ["tray", "case"].map((part) => table.get(part)?.[0]);
      if (tray !== undefined) expect(tray).toBeCloseTo(-(held ?? 0));
    }
    const names = SIX.slice(0, 3).map(({ id }) => plan(SIX).get(`name:${id}`)?.[0] ?? 0);
    expect(names[1]).toBeCloseTo(0);
    expect(names[0]).toBeCloseTo(-(names[2] ?? 0));
  });

  test("any number of areas has a place, for any crew, and nothing stands on anything else", () => {
    for (const count of [1, 2, 3, 5, 6, 7, 8, 10, 13, 18]) {
      const areas = Array.from({ length: count }, (_, n) => ({ id: `area${n}` }));
      expectRoom(plan(areas));
      expectRoom(plan(areas, { area0: 25, area1: 4, tray: 50 }));
    }
    expectRoom(plan(FAMILIES));
    expectRoom(plan(FAMILIES, { code: 40, story: 7, sound: 9, tray: 17 }));
  });

  test("one more box for every three more, and the board grows to hold it", () => {
    expect(boxes(plan(SIX, { b: SLOTS }), "slots:b:")).toHaveLength(1);
    expect(boxes(plan(SIX, { b: SLOTS + 1 }), "slots:b:")).toHaveLength(2);
    expect(boxes(plan(SIX, { b: 30 }), "slots:b:")).toHaveLength(10);
    const area = (table: Plan) => {
      const { half, back, front } = mat(table);
      return half * (back - front);
    };
    let last = area(plan(SIX));
    for (const each of [4, 7, 13, 25]) {
      const counts = Object.fromEntries(SIX.map(({ id }) => [id, each]));
      const grown = area(plan(SIX, counts));
      expect(grown).toBeGreaterThan(last);
      last = grown;
    }
  });

  test("the tray stands on the board only while someone rests; the case always does", () => {
    for (const resting of [0, 1, TRAY, TRAY + 1]) {
      const table = plan(SIX, resting ? { tray: resting } : {});
      expect(table.has("tray")).toBe(resting > 0);
      expect(table.has("case")).toBe(true);
    }
  });

  test("every seat is a place of its own", () => {
    const table = plan(SIX, { e: 31, tray: TRAY });
    const seats = [
      ...Array.from({ length: 31 }, (_, seat) => slotStand(table, "e", seat)),
      ...Array.from({ length: TRAY }, (_, seat) => trayStand(table, seat)),
      ...Array.from({ length: CASE }, (_, seat) => caseStand(table, seat)),
    ];
    const spots = new Set(seats.map(({ x, y }) => `${x.toFixed(2)},${y.toFixed(2)}`));
    expect(spots.size).toBe(31 + TRAY + CASE);
    // All the same size: a crowd makes the table larger, never its cartridges smaller.
    expect(new Set(seats.slice(0, 31).map(({ k }) => k)).size).toBe(1);
  });

  test("a family stays together in one row, under one heading", () => {
    const rows = rowsOf(FAMILIES).map((row) => [...new Set(row.map(({ family }) => family))]);
    expect(rows).toEqual([
      ["design", "sound"],
      ["art", "build"],
    ]);
    const table = plan(FAMILIES, { story: 8 });
    for (const { id, family } of FAMILIES) {
      const [left = 0, right = 0, back = 0, front = 0] = table.get(`family:${family}`) ?? [];
      for (const [part, [x = 0, y = 0]] of boxes(table, `slots:${id}:`)) {
        expect(x - 1.25, part).toBeGreaterThanOrEqual(left);
        expect(x + 1.25, part).toBeLessThanOrEqual(right);
        expect(y, part).toBeLessThan(back);
        expect(y, part).toBeGreaterThan(front);
      }
    }
  });

  test("in every room the whole scene fits, and each name has a line and a width of its own", () => {
    const full = Object.fromEntries(FAMILIES.map(({ id }) => [id, 9]));
    for (const [width, height] of [
      [960, 392],
      [1440, 592],
      [1920, 772],
    ] as const)
      for (const count of [0, 1, 3, 4, 5, 8, 10]) {
        const peers = PORTS.slice(0, count).map((port, n) => ({
          ...port,
          id: `c${n}`,
          closed: count > boardsOpenIn({ width, height }),
        }));
        const low = shownIn({ width, height });
        const counts = Object.fromEntries(
          Object.entries(full).map(([id, many]) => [id, Math.min(many, low)]),
        );
        const table = plan(FAMILIES, { ...counts, tray: TRAY }, peers, { width, height });
        const [scale = 1] = table.get("fit") ?? [];
        const { left, right, up, down } = reachOf(table, peers);
        const at = `${count} computers in ${width} by ${height}`;
        expect((up + down + 2 * AIR) * scale, at).toBeLessThanOrEqual(height * 1.02);
        expect((Math.max(left, right) + AIR) * 2 * scale, at).toBeLessThanOrEqual(width * 1.02);
        const row = FAMILIES.slice(0, 5).map(({ id }) => table.get(`name:${id}`) ?? []);
        for (const [n, [x = 0, y = 0]] of row.entries()) {
          const [before = Number.NEGATIVE_INFINITY] = row[n - 1] ?? [];
          expect((x - before) * see(0, y).unit * scale, at).toBeGreaterThan(80);
        }
        // An area's name lies a whole line behind its family's.
        const [, y = 0] = table.get("name:story") ?? [];
        const [, , , front = 0] = table.get("family:design") ?? [];
        expect((see(0, front).y - see(0, y).y) * scale, at).toBeGreaterThan(18);
      }
    expect(shownIn({ width: 960, height: 392 })).toBeLessThan(
      shownIn({ width: 1440, height: 676 }),
    );
  });

  test("in a room narrower than it is high, every computer lies behind the table or before it", () => {
    const sides = PORTS.map((_, port) => portOf(port, true));
    expect(new Set(sides.map(({ side }) => side))).toEqual(new Set(["back", "front"]));
    expect(new Set(sides.map(({ side, at }) => `${side}${at}`)).size).toBe(PORTS.length);
    expect(PORTS.map((_, port) => portOf(port, false))).toEqual(PORTS);
  });

  test("the other computers stand round the table, clear of it and of each other", () => {
    for (const count of [1, 2, 3, 4, 5, 7, 10])
      for (const closed of [false, true])
        for (const areas of [SIX, FAMILIES]) {
          const peers = PORTS.slice(0, count).map((port, n) => ({ ...port, id: `c${n}`, closed }));
          const table = plan(areas, { "@c0": 14, "@c3": 9 }, peers);
          const { half, back, front } = mat(table);
          const mats = peers.map(({ id }) => {
            const [x = 0, wide = 0, far = 0, near = 0] = table.get(`board:${id}`) ?? [];
            return { id, left: x - wide, right: x + wide, far, near };
          });
          const own = { id: "ours", left: -half, right: half, far: back, near: front };
          for (const [index, one] of [own, ...mats].entries())
            for (const other of [own, ...mats].slice(index + 1))
              expect(
                one.left >= other.right ||
                  other.left >= one.right ||
                  one.near >= other.far ||
                  other.near >= one.far,
                `${count} computers: ${one.id} and ${other.id}`,
              ).toBe(true);
          expect(boxes(table, "slots:@c0:")).toHaveLength(closed ? 0 : 5);
        }
  });

  test("four computers take a side each, and every circuit reaches the edge through a gap", () => {
    expect(PORTS.slice(0, 4).map(({ side }) => side)).toEqual(["right", "left", "back", "front"]);
    const peers = PORTS.map((port, n) => ({ ...port, id: `c${n}`, closed: true }));
    const table = plan(FAMILIES, {}, peers);
    const { half, back, front } = mat(table);
    const ports = new Set<string>();
    for (const { id } of peers) {
      const way = table.get(`way:${id}`) ?? [];
      const [x = 0, y = 0] = table.get(`port:${id}`) ?? [];
      expect(way.slice(-2)).toEqual([x, y]);
      expect(Math.abs(x) === half || y === back || y === front).toBe(true);
      ports.add(`${x},${y}`);
      for (let n = 0; n < way.length; n += 2)
        for (const box of parts(table))
          expect(
            Math.abs((way[n] ?? 0) - box.x) >= box.wide ||
              Math.abs((way[n + 1] ?? 0) - box.y) >= box.deep,
            `${id} runs through ${box.part}`,
          ).toBe(true);
    }
    expect(ports.size).toBe(PORTS.length);
  });
});
