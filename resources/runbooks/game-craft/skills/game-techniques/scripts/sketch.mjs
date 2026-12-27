#!/usr/bin/env node
/**
 * Draws what a technique gives the player, so a person can pick by looking. Needs Node 20 or newer and
 * nothing else, no picture service and no engine.
 *
 *   node sketch.mjs --list                               name every sketch
 *   node sketch.mjs --out pictures caves rooms loops     write one PNG for each name
 *   node sketch.mjs --out pictures --seed 7 caves        start from another seed
 *   node sketch.mjs --check 1000 caves rooms             draw nothing; count maps that can be finished
 *
 * World and luck pictures show three tries side by side, so the person sees what changes on each play.
 * On maps the ring is the start, the flag is the goal, the key opens the barred door and dark dots are
 * trees. Exits 0 when every map can be finished, 1 when one cannot, and 2 on a wrong name.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { deflateSync } from "node:zlib";

const WIDE = 44;
const HIGH = 30;
const CELL = 8;
const AROUND = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
];

/** One stream of chance per job, so adding a tree never moves a wall. */
function chance(seed, job) {
  let state = 2166136261;
  for (const letter of `${job}:${seed}`) {
    state = Math.imul(state ^ letter.charCodeAt(0), 16777619);
  }
  const next = () => {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
  const whole = (low, high) => low + Math.floor(next() * (high - low + 1));
  const pick = (list) => list[whole(0, list.length - 1)];
  const mix = (list) => {
    const mixed = [...list];
    for (let at = mixed.length - 1; at > 0; at -= 1) {
      const other = whole(0, at);
      [mixed[at], mixed[other]] = [mixed[other], mixed[at]];
    }
    return mixed;
  };
  return { next, whole, pick, mix };
}

/** A map: one letter per cell. `#` is solid, `~` is deep water, and every other letter can be walked on. */
class Land {
  constructor(fill = "#") {
    this.cells = new Array(WIDE * HIGH).fill(fill);
    this.marks = [];
  }
  inside(x, y) {
    return x >= 0 && y >= 0 && x < WIDE && y < HIGH;
  }
  at(x, y) {
    return this.inside(x, y) ? this.cells[y * WIDE + x] : "#";
  }
  put(x, y, letter) {
    if (this.inside(x, y)) this.cells[y * WIDE + x] = letter;
  }
  open(x, y) {
    return !"#~".includes(this.at(x, y));
  }
  room(left, top, wide, high) {
    for (let y = top; y < top + high; y += 1) {
      for (let x = left; x < left + wide; x += 1) this.put(x, y, ".");
    }
  }
  /** A corridor with one bend. */
  corridor([fromX, fromY], [toX, toY], flat) {
    const bend = flat ? [toX, fromY] : [fromX, toY];
    for (const [a, b] of [
      [[fromX, fromY], bend],
      [bend, [toX, toY]],
    ]) {
      const steps = Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]));
      for (let step = 0; step <= steps; step += 1) {
        const x = a[0] + Math.sign(b[0] - a[0]) * step;
        const y = a[1] + Math.sign(b[1] - a[1]) * step;
        if (!this.open(x, y)) this.put(x, y, ".");
      }
    }
  }
  /** Steps from one cell to every cell that can be reached. `shut` cells are walls for this walk. */
  steps(from, shut = []) {
    const seen = new Map([[from[1] * WIDE + from[0], 0]]);
    const blocked = new Set(shut.map(([x, y]) => y * WIDE + x));
    const queue = [from];
    for (let head = 0; head < queue.length; head += 1) {
      const [x, y] = queue[head];
      const walked = seen.get(y * WIDE + x);
      for (const [dx, dy] of AROUND) {
        const spot = (y + dy) * WIDE + x + dx;
        if (!this.open(x + dx, y + dy) || seen.has(spot) || blocked.has(spot)) continue;
        seen.set(spot, walked + 1);
        queue.push([x + dx, y + dy]);
      }
    }
    return seen;
  }
  /** Fills every open area but the largest, and says how many cells are left. */
  keepLargest(filler) {
    let best = new Map();
    const done = new Set();
    for (let y = 0; y < HIGH; y += 1) {
      for (let x = 0; x < WIDE; x += 1) {
        if (!this.open(x, y) || done.has(y * WIDE + x)) continue;
        const area = this.steps([x, y]);
        for (const spot of area.keys()) done.add(spot);
        if (area.size > best.size) best = area;
      }
    }
    for (const spot of done) if (!best.has(spot)) this.cells[spot] = filler;
    return best.size;
  }
  /** Puts the start and the goal at the two ends of a long walk. */
  startAndGoal() {
    const farthest = (from) => {
      const [spot] = [...this.steps(from)].reduce((far, next) => (next[1] > far[1] ? next : far));
      return [spot % WIDE, Math.floor(spot / WIDE)];
    };
    const first = this.cells.findIndex((letter) => !"#~".includes(letter));
    const start = farthest([first % WIDE, Math.floor(first / WIDE)]);
    this.marks.push({ kind: "start", at: start }, { kind: "goal", at: farthest(start) });
  }
  mark(kind) {
    return this.marks.find((mark) => mark.kind === kind)?.at;
  }
  /** Whether a player can walk from the start to the goal, fetching the key first when there is one. */
  finishable() {
    const start = this.mark("start");
    const goal = this.mark("goal");
    if (!start || !goal) return false;
    const spot = ([x, y]) => y * WIDE + x;
    const lock = this.mark("lock");
    if (!lock) return this.steps(start).has(spot(goal));
    const shut = this.steps(start, [lock]);
    return (
      shut.has(spot(this.mark("key"))) && !shut.has(spot(goal)) && this.steps(start).has(spot(goal))
    );
  }
}

/** Smooth hills between 0 and 1: random heights on a coarse grid, blended, in four sizes. */
function hills(seed, job) {
  const roll = chance(seed, job);
  const size = 64;
  const heights = Array.from({ length: size * size }, () => roll.next());
  const height = (x, y) => heights[(y & (size - 1)) * size + (x & (size - 1))];
  const ease = (part) => part * part * (3 - 2 * part);
  const smooth = (x, y) => {
    const left = Math.floor(x);
    const top = Math.floor(y);
    const across = ease(x - left);
    const down = ease(y - top);
    const upper = height(left, top) * (1 - across) + height(left + 1, top) * across;
    const lower = height(left, top + 1) * (1 - across) + height(left + 1, top + 1) * across;
    return upper * (1 - down) + lower * down;
  };
  return (x, y) => {
    let sum = 0;
    let share = 0.5;
    let zoom = 1 / 11;
    for (let layer = 0; layer < 4; layer += 1) {
      sum += smooth(x * zoom + layer * 17, y * zoom + layer * 31) * share;
      share /= 2;
      zoom *= 2;
    }
    return sum / 0.9375;
  };
}

const HANDMADE = [
  "############################################",
  "#..........#####............####...........#",
  "#..........#####............####...........#",
  "#...................###....................#",
  "#..........#####....###.....####....##.....#",
  "#..........#####............####....##.....#",
  "####..##########............####...........#",
  "####..##############..##########...........#",
  "####..##############..###############..#####",
  "####..###..............##############..#####",
  "#......##..............##############..#####",
  "#......##...~~~~~~~~...####..............###",
  "#...........~~~~~~~~...####..#..#..#..#..###",
  "#...........~~~~~~~~.........#..#..#..#..###",
  "#......##...~~~~~~~~.........#..#..#..#..###",
  "#......##...~~~~~~~~...####..............###",
  "#......##..............####..............###",
  "###..####..............####..............###",
  "###..#########..###########..#..#..#..#..###",
  "###..#########..###########..#..#..#..#..###",
  "###..#########..###########..............###",
  "#.........####..###################..#######",
  "#.........####..##############.............#",
  "#....#..............##########..#.......#..#",
  "#.....................................#....#",
  "#....#....####........................#....#",
  "#.........####......##########..#.......#..#",
  "#.........####......##########.............#",
  "#.........##################################",
  "############################################",
];

/** Rooms a designer drew, 9 by 8. The middle row and column stay free, so any side can hold a door. */
const DRAWN_ROOMS = [
  [
    ".........",
    ".#.....#.",
    ".........",
    ".........",
    ".........",
    ".........",
    ".#.....#.",
    ".........",
  ],
  [
    ".........",
    ".~~...~~.",
    ".~~...~~.",
    ".........",
    ".........",
    ".~~...~~.",
    ".~~...~~.",
    ".........",
  ],
  [
    "##.....##",
    "#.......#",
    ".........",
    "...~~~...",
    ".........",
    ".........",
    "#.......#",
    "##.....##",
  ],
  [
    ".........",
    ".###.###.",
    ".#.....#.",
    ".........",
    ".........",
    ".#.....#.",
    ".###.###.",
    ".........",
  ],
  [
    ".........",
    ".#.#.#.#.",
    ".........",
    ".........",
    ".........",
    ".........",
    ".#.#.#.#.",
    ".........",
  ],
];

const lands = {
  handmade: () => {
    const land = new Land();
    HANDMADE.forEach((row, y) => {
      [...row].forEach((letter, x) => {
        land.put(x, y, letter);
      });
    });
    land.marks.push({ kind: "start", at: [3, 3] }, { kind: "goal", at: [41, 24] });
    return land;
  },

  "room-kit": (seed) => {
    const roll = chance(seed, "room-kit");
    const land = new Land();
    // The way through comes first: go sideways or down until the last row is done.
    const way = [[roll.whole(0, 3), 0]];
    let side = roll.pick([-1, 1]);
    for (;;) {
      const [column, row] = way.at(-1);
      const next = column + side;
      if (next < 0 || next > 3 || roll.next() < 0.35) {
        if (row === 2) break;
        way.push([column, row + 1]);
        side = column === 0 ? 1 : column === 3 ? -1 : roll.pick([-1, 1]);
      } else way.push([next, row]);
    }
    const used = new Set(way.map(String));
    const doors = way.slice(1).map((to, at) => [way[at], to]);
    // Then side rooms, each joined to a room that is already there.
    for (const spot of roll.mix(
      Array.from({ length: 12 }, (_, at) => [at % 4, Math.floor(at / 4)]),
    )) {
      if (used.has(String(spot)) || used.size >= 10) continue;
      const near = AROUND.map(([dx, dy]) => [spot[0] + dx, spot[1] + dy]).filter((to) =>
        used.has(String(to)),
      );
      if (near.length === 0) continue;
      used.add(String(spot));
      doors.push([spot, roll.pick(near)]);
    }
    const middle = ([column, row]) => [column * 11 + 5, row * 10 + 5];
    // Every drawn room is dealt once before any comes back.
    const deck = [1, 2, 3].flatMap(() => roll.mix(DRAWN_ROOMS));
    for (const spot of used) {
      const [column, row] = spot.split(",").map(Number);
      const drawn = deck.pop();
      drawn.forEach((line, y) => {
        [...line].forEach((letter, x) => {
          land.put(column * 11 + 1 + x, row * 10 + 1 + y, letter);
        });
      });
    }
    for (const [from, to] of doors) land.corridor(middle(from), middle(to), true);
    const [start, goal] = [middle(way[0]), middle(way.at(-1))];
    land.put(...start, ".");
    land.put(...goal, ".");
    land.marks.push({ kind: "start", at: start }, { kind: "goal", at: goal });
    return land;
  },

  rooms: (seed) => {
    const roll = chance(seed, "rooms");
    const land = new Land();
    /** Cuts a box in two until the pieces are room size, then joins the two halves on the way back. */
    const cut = (left, top, wide, high) => {
      const upright = wide > high * 1.3 || (wide >= high && roll.next() < 0.5);
      const long = upright ? wide : high;
      if (long < 16) {
        const roomWide = roll.whole(Math.min(5, wide - 2), wide - 2);
        const roomHigh = roll.whole(Math.min(4, high - 2), high - 2);
        const x = left + roll.whole(1, wide - roomWide - 1);
        const y = top + roll.whole(1, high - roomHigh - 1);
        land.room(x, y, roomWide, roomHigh);
        return [x + Math.floor(roomWide / 2), y + Math.floor(roomHigh / 2)];
      }
      const at = roll.whole(7, long - 7);
      const one = upright ? cut(left, top, at, high) : cut(left, top, wide, at);
      const two = upright
        ? cut(left + at, top, wide - at, high)
        : cut(left, top + at, wide, high - at);
      land.corridor(one, two, roll.next() < 0.5);
      return roll.pick([one, two]);
    };
    cut(0, 0, WIDE, HIGH);
    land.startAndGoal();
    return land;
  },

  caves: (seed) => {
    const roll = chance(seed, "caves");
    // A cave can come out tiny, so draw again until it is big enough.
    for (let tries = 0; tries < 50; tries += 1) {
      const land = new Land();
      const edge = (x, y) => x < 1 || y < 1 || x >= WIDE - 1 || y >= HIGH - 1;
      for (let y = 0; y < HIGH; y += 1) {
        for (let x = 0; x < WIDE; x += 1) {
          if (!edge(x, y) && roll.next() > 0.45) land.put(x, y, ".");
        }
      }
      for (let pass = 0; pass < 5; pass += 1) {
        const before = [...land.cells];
        for (let y = 0; y < HIGH; y += 1) {
          for (let x = 0; x < WIDE; x += 1) {
            let solid = 0;
            for (let dy = -1; dy <= 1; dy += 1) {
              for (let dx = -1; dx <= 1; dx += 1) {
                const open =
                  land.inside(x + dx, y + dy) && before[(y + dy) * WIDE + x + dx] === ".";
                if (!open) solid += 1;
              }
            }
            land.put(x, y, edge(x, y) || solid >= 5 ? "#" : ".");
          }
        }
      }
      if (land.keepLargest("#") < 420) continue;
      land.startAndGoal();
      return land;
    }
    throw new Error(`No cave of a good size from seed ${seed}`);
  },

  loops: (seed) => {
    const roll = chance(seed, "loops");
    const land = new Land();
    // Rooms sit around a rough ring, so there are two ways round to the key and no walk back.
    const flip = roll.next() < 0.5;
    const turn = roll.next() < 0.5;
    const ring = [
      [6, 15],
      [11, 6],
      [22, 5],
      [33, 6],
      [38, 15],
      [32, 24],
      [21, 24],
      [11, 24],
    ].map(([x, y]) => [
      Math.min(39, Math.max(4, (flip ? WIDE - 1 - x : x) + roll.whole(-2, 2))),
      Math.min(25, Math.max(4, (turn ? HIGH - 1 - y : y) + roll.whole(-1, 1))),
    ]);
    for (const [x, y] of ring) {
      const [wide, high] = [roll.whole(2, 3), roll.whole(1, 2)];
      land.room(x - wide, y - high, wide * 2 + 1, high * 2 + 1);
    }
    ring.forEach((room, at) => {
      land.corridor(room, ring[(at + 1) % 8], at % 2 === 0);
    });
    const vault = [22, 15];
    land.room(vault[0] - 3, vault[1] - 1, 7, 3);
    const gate = ring[0][0] < vault[0] ? [vault[0] - 5, vault[1]] : [vault[0] + 5, vault[1]];
    land.corridor(ring[0], gate, false);
    land.corridor(gate, [vault[0], vault[1]], true);
    land.marks.push(
      { kind: "start", at: ring[0] },
      { kind: "key", at: ring[roll.whole(3, 5)] },
      { kind: "lock", at: gate },
      { kind: "goal", at: [vault[0], vault[1]] },
    );
    return land;
  },

  land: (seed) => {
    const height = hills(seed, "height");
    const wet = hills(seed, "rain");
    const land = new Land("~");
    for (let y = 0; y < HIGH; y += 1) {
      for (let x = 0; x < WIDE; x += 1) {
        const across = (2 * x) / (WIDE - 1) - 1;
        const down = (2 * y) / (HIGH - 1) - 1;
        // Lower the edges, so the land is an island.
        const edge = 1 - (1 - across * across) * (1 - down * down);
        const high = (height(x, y) + (1 - edge) * 1.1) / 2;
        const rain = wet(x, y);
        let letter = "~";
        if (high > 0.78) letter = "s";
        else if (high > 0.66) letter = "r";
        else if (high > 0.44) letter = rain > 0.52 ? "f" : "g";
        else if (high > 0.4) letter = "b";
        land.put(x, y, letter);
      }
    }
    land.keepLargest("~");
    land.startAndGoal();
    // Trees keep their distance from each other, which looks planted by nature and not by a grid.
    const roll = chance(seed, "trees");
    const trees = [];
    for (let tries = 0; tries < 900; tries += 1) {
      const spot = [roll.next() * WIDE, roll.next() * HIGH];
      const ground = land.at(Math.floor(spot[0]), Math.floor(spot[1]));
      const gap = { f: 1.5, g: 4 }[ground];
      if (!gap || trees.some((tree) => Math.hypot(tree[0] - spot[0], tree[1] - spot[1]) < gap)) {
        continue;
      }
      trees.push(spot);
    }
    for (const at of trees) land.marks.push({ kind: "tree", at });
    return land;
  },

  tiles: (seed) => {
    const roll = chance(seed, "tiles");
    const [columns, rows] = [14, 10];
    // Each tile says which sides carry a road. Neighbors must agree, and that is the only rule.
    const kinds = [];
    const weigh = { 0: 9, 1: 0.4, 2: 3, 3: 1, 4: 0.3 };
    for (let sides = 0; sides < 16; sides += 1) {
      const roads = AROUND.map((_, side) => Boolean(sides & (1 << side)));
      const count = roads.filter(Boolean).length;
      kinds.push({ roads, weight: weigh[count] });
    }
    for (let tries = 0; tries < 200; tries += 1) {
      const left = Array.from({ length: columns * rows }, (_, at) => {
        const [x, y] = [at % columns, Math.floor(at / columns)];
        // No road may leave the map.
        return kinds.filter(({ roads }) =>
          AROUND.every(([dx, dy], side) => {
            const outside = x + dx < 0 || y + dy < 0 || x + dx >= columns || y + dy >= rows;
            return !outside || !roads[side];
          }),
        );
      });
      for (;;) {
        const open = left.map((_, at) => at).filter((at) => left[at].length > 1);
        if (open.length === 0) break;
        const fewest = Math.min(...open.map((at) => left[at].length));
        const at = roll.pick(open.filter((spot) => left[spot].length === fewest));
        let aim = roll.next() * left[at].reduce((sum, kind) => sum + kind.weight, 0);
        left[at] = [left[at].find((kind) => (aim -= kind.weight) <= 0) ?? left[at][0]];
        const changed = [at];
        while (changed.length > 0) {
          const from = changed.pop();
          const [x, y] = [from % columns, Math.floor(from / columns)];
          AROUND.forEach(([dx, dy], side) => {
            if (x + dx < 0 || y + dy < 0 || x + dx >= columns || y + dy >= rows) return;
            const to = (y + dy) * columns + x + dx;
            const kept = left[to].filter((kind) =>
              left[from].some((mine) => mine.roads[side] === kind.roads[(side + 2) % 4]),
            );
            if (kept.length < left[to].length) {
              left[to] = kept;
              changed.push(to);
            }
          });
        }
      }
      const land = new Land("#");
      left.forEach(([kind], at) => {
        const [x, y] = [(at % columns) * 3 + 2, Math.floor(at / columns) * 3 + 1];
        if (!kind?.roads.some(Boolean)) return;
        land.put(x, y, "p");
        AROUND.forEach(([dx, dy], side) => {
          if (kind.roads[side]) land.put(x + dx, y + dy, "p");
        });
      });
      // The rule only looks at neighbors, so it leaves separate pieces. Keep the biggest one.
      if (land.keepLargest("#") < 110) continue;
      land.startAndGoal();
      const houses = chance(seed, "houses");
      for (let y = 0; y < HIGH; y += 1) {
        for (let x = 0; x < WIDE; x += 1) {
          if (land.at(x, y) !== "#") continue;
          const byRoad = AROUND.some(([dx, dy]) => land.at(x + dx, y + dy) === "p");
          if (byRoad && x % 3 !== 2 && y % 3 !== 1 && houses.next() < 0.5) {
            land.marks.push({ kind: "house", at: [x, y] });
          } else if (!byRoad && houses.next() < 0.1) {
            land.marks.push({ kind: "tree", at: [x + 0.5, y + 0.5] });
          }
        }
      }
      land.ground = "g";
      return land;
    }
    throw new Error(`No road map of a good size from seed ${seed}`);
  },
};

/** A map of choices, as in a card game: rows of stops, and paths that never cross. */
function routes(seed) {
  const roll = chance(seed, "routes");
  const [columns, rows] = [6, 8];
  const links = new Set();
  for (let walk = 0; walk < 5; walk += 1) {
    let column = roll.whole(0, columns - 1);
    for (let row = 0; row < rows - 1; row += 1) {
      const steps = roll.mix([-1, 0, 1]).filter((step) => {
        const to = column + step;
        if (to < 0 || to >= columns) return false;
        return step === 0 || !links.has(`${row},${to},${column}`);
      });
      const to = column + (steps[0] ?? 0);
      links.add(`${row},${column},${to}`);
      column = to;
    }
  }
  const stops = new Map();
  for (const link of links) {
    const [row, from, to] = link.split(",").map(Number);
    stops.set(`${row},${from}`, "");
    stops.set(`${row + 1},${to}`, "");
  }
  for (const stop of stops.keys()) {
    const row = Number(stop.split(",")[0]);
    // Rules keep it fair: the first row is a plain fight, no hard fight comes early, a rest comes last.
    let kind = "fight";
    if (row === rows - 1) kind = "rest";
    else if (row > 0) {
      const at = roll.next();
      if (at < 0.18 && row > 2) kind = "hard";
      else if (at < 0.4) kind = "gift";
    }
    stops.set(stop, kind);
  }
  return { links: [...links].map((link) => link.split(",").map(Number)), stops, columns, rows };
}

/** Sixty tries at a one in five reward, under three rules for luck. */
const luck = {
  "luck-dice": (seed) => {
    const roll = chance(seed, "luck");
    return Array.from({ length: 60 }, () => roll.next() < 0.2);
  },
  "luck-bag": (seed) => {
    const roll = chance(seed, "luck");
    return Array.from({ length: 6 }, () =>
      roll.mix([true, true, false, false, false, false, false, false, false, false]),
    ).flat();
  },
  "luck-rising": (seed) => {
    const roll = chance(seed, "luck");
    // A start of 5.57% that grows by itself after every miss still averages one in five.
    let misses = 1;
    return Array.from({ length: 60 }, () => {
      const hit = roll.next() < 0.0557 * misses;
      misses = hit ? 1 : misses + 1;
      return hit;
    });
  },
};
const longestDry = (tries) =>
  Math.max(
    ...tries.reduce(
      (runs, hit) => (hit ? [...runs, 0] : [...runs.slice(0, -1), runs.at(-1) + 1]),
      [0],
    ),
  );

/** Where a player comes back after failing. Numbers are parts of the way through the level. */
const saves = {
  "save-anywhere": { flags: [0.12, 0.27, 0.41, 0.55, 0.7], back: 0.7 },
  "save-checkpoints": { flags: [0.3, 0.6], back: 0.6 },
  "save-run": { flags: [], back: 0 },
};

const COLORS = {
  back: [24, 26, 38],
  void: [33, 36, 51],
  wall: [92, 99, 130],
  wallTop: [126, 134, 168],
  ".": [214, 203, 178],
  "~": [58, 112, 168],
  b: [226, 209, 156],
  g: [132, 178, 98],
  f: [78, 134, 82],
  r: [140, 134, 128],
  s: [238, 241, 245],
  p: [205, 186, 150],
  start: [40, 160, 220],
  goal: [226, 62, 72],
  key: [240, 180, 30],
  dark: [28, 30, 42],
  tree: [38, 88, 56],
  house: [184, 92, 70],
  line: [120, 128, 160],
  hit: [240, 180, 30],
  miss: [58, 63, 86],
  white: [250, 248, 240],
};

class Picture {
  constructor(wide, high) {
    this.wide = wide;
    this.high = high;
    this.bytes = Buffer.alloc(wide * high * 3);
    this.box(0, 0, wide, high, COLORS.back);
  }
  dot(x, y, color) {
    const [across, down] = [Math.floor(x), Math.floor(y)];
    if (across < 0 || down < 0 || across >= this.wide || down >= this.high) return;
    this.bytes.set(color, (down * this.wide + across) * 3);
  }
  box(x, y, wide, high, color) {
    for (let down = 0; down < high; down += 1) {
      for (let across = 0; across < wide; across += 1) this.dot(x + across, y + down, color);
    }
  }
  circle(x, y, size, color) {
    for (let down = -size; down <= size; down += 1) {
      for (let across = -size; across <= size; across += 1) {
        if (Math.hypot(across, down) <= size) this.dot(x + across, y + down, color);
      }
    }
  }
  line(fromX, fromY, toX, toY, thick, color) {
    const steps = Math.ceil(Math.hypot(toX - fromX, toY - fromY));
    for (let step = 0; step <= steps; step += 1) {
      const part = steps === 0 ? 0 : step / steps;
      const [x, y] = [fromX + (toX - fromX) * part, fromY + (toY - fromY) * part];
      this.box(x - thick / 2, y - thick / 2, thick, thick, color);
    }
  }
  flag(x, y, color, size = 1) {
    this.box(x - 6 * size, y - 13 * size, 5 * size, 21 * size, COLORS.dark);
    this.box(x - 5 * size, y - 12 * size, 3 * size, 19 * size, COLORS.white);
    for (let row = 0; row < 11 * size; row += 1) {
      const wide = (1 - Math.abs(row / (5.5 * size) - 1)) * 13 * size;
      this.box(x - 2 * size, y - 13 * size + row, wide, 1, color);
    }
  }
  png() {
    const chunk = (name, body) => {
      const named = Buffer.concat([Buffer.from(name, "latin1"), body]);
      const whole = Buffer.alloc(named.length + 8);
      whole.writeUInt32BE(body.length, 0);
      named.copy(whole, 4);
      whole.writeUInt32BE(checksum(named), named.length + 4);
      return whole;
    };
    const head = Buffer.alloc(13);
    head.writeUInt32BE(this.wide, 0);
    head.writeUInt32BE(this.high, 4);
    head.set([8, 2, 0, 0, 0], 8);
    const lines = Buffer.alloc((this.wide * 3 + 1) * this.high);
    for (let y = 0; y < this.high; y += 1) {
      this.bytes.copy(
        lines,
        y * (this.wide * 3 + 1) + 1,
        y * this.wide * 3,
        (y + 1) * this.wide * 3,
      );
    }
    return Buffer.concat([
      Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
      chunk("IHDR", head),
      chunk("IDAT", deflateSync(lines)),
      chunk("IEND", Buffer.alloc(0)),
    ]);
  }
}
function checksum(bytes) {
  let sum = 0xffffffff;
  for (const byte of bytes) {
    sum ^= byte;
    for (let bit = 0; bit < 8; bit += 1) sum = (sum >>> 1) ^ (sum & 1 ? 0xedb88320 : 0);
  }
  return (sum ^ 0xffffffff) >>> 0;
}

function drawLand(picture, land, left, top) {
  const shade = chance(1, "shade");
  const tint = (color, by) => color.map((part) => Math.max(0, Math.min(255, part + by)));
  for (let y = 0; y < HIGH; y += 1) {
    for (let x = 0; x < WIDE; x += 1) {
      const letter = land.at(x, y);
      const [px, py] = [left + x * CELL, top + y * CELL];
      if (letter !== "#") {
        picture.box(px, py, CELL, CELL, tint(COLORS[letter], shade.whole(-5, 5)));
        continue;
      }
      if (land.ground) {
        picture.box(px, py, CELL, CELL, tint(COLORS[land.ground], shade.whole(-4, 4)));
        continue;
      }
      const near = [-1, 0, 1].some((dy) =>
        [-1, 0, 1].some((dx) => land.inside(x + dx, y + dy) && land.at(x + dx, y + dy) !== "#"),
      );
      picture.box(px, py, CELL, CELL, near ? COLORS.wallTop : COLORS.void);
      if (near && land.inside(x, y + 1) && land.at(x, y + 1) !== "#") {
        picture.box(px, py + 3, CELL, CELL - 3, COLORS.wall);
      }
    }
  }
  const middle = ([x, y]) => [left + x * CELL + CELL / 2, top + y * CELL + CELL / 2];
  // Plants and houses first, so nothing hides the start or the goal.
  for (const { kind, at } of land.marks) {
    if (kind === "tree") {
      const [x, y] = [left + at[0] * CELL, top + at[1] * CELL];
      picture.circle(x, y, 4, COLORS.tree);
      picture.circle(x - 1, y - 1, 2, tint(COLORS.tree, 34));
    } else if (kind === "house") {
      const [x, y] = middle(at);
      picture.box(x - 3, y - 3, 7, 7, COLORS.house);
      picture.box(x - 3, y - 3, 7, 3, tint(COLORS.house, 30));
    }
  }
  for (const { kind, at } of land.marks) {
    const [x, y] = middle(at);
    if (kind === "start") {
      picture.circle(x, y, 9, COLORS.dark);
      picture.circle(x, y, 7, COLORS.start);
      picture.circle(x, y, 3, COLORS.white);
    } else if (kind === "goal") picture.flag(x, y, COLORS.goal);
    else if (kind === "lock") {
      picture.box(x - 7, y - 9, 14, 18, COLORS.dark);
      for (const bar of [-5, -1, 3]) picture.box(x + bar, y - 9, 2, 18, COLORS.key);
    } else if (kind === "key") {
      picture.circle(x - 5, y, 7, COLORS.dark);
      picture.box(x - 1, y - 3, 14, 7, COLORS.dark);
      picture.circle(x - 5, y, 5, COLORS.key);
      picture.circle(x - 5, y, 2, COLORS.dark);
      picture.box(x, y - 1, 11, 3, COLORS.key);
      picture.box(x + 7, y + 1, 3, 4, COLORS.key);
    }
  }
}

function drawRoutes(picture, map, left, top) {
  const place = (row, column) => [
    left + 34 + (column * (WIDE * CELL - 68)) / (map.columns - 1),
    top + 18 + (row * (HIGH * CELL - 36)) / (map.rows - 1),
  ];
  for (const [row, from, to] of map.links) {
    picture.line(...place(row, from), ...place(row + 1, to), 3, COLORS.line);
  }
  for (const [stop, kind] of map.stops) {
    const [x, y] = place(...stop.split(",").map(Number));
    picture.circle(x, y, 11, COLORS.back);
    if (kind === "fight") picture.circle(x, y, 7, COLORS.wallTop);
    else if (kind === "gift") picture.box(x - 7, y - 7, 14, 14, COLORS.key);
    else if (kind === "rest") {
      picture.circle(x, y, 8, COLORS.g);
      picture.circle(x, y, 4, COLORS.back);
    } else {
      for (let row = 0; row < 18; row += 1)
        picture.box(x - row / 2, y - 10 + row, row, 1, COLORS.goal);
    }
  }
}

function drawLuck(picture, tries, left, top) {
  const step = 34;
  tries.forEach((hit, at) => {
    const x = left + 6 + (at % 10) * step;
    const y = top + 8 + Math.floor(at / 10) * (step + 5);
    picture.box(x, y, 28, 28, COLORS.miss);
    if (!hit) return;
    // A star, so a hit never depends on its color alone.
    picture.circle(x + 14, y + 14, 9, COLORS.hit);
    picture.line(x + 14, y + 1, x + 14, y + 26, 4, COLORS.hit);
    picture.line(x + 1, y + 14, x + 26, y + 14, 4, COLORS.hit);
  });
}

function drawSave(plan) {
  const picture = new Picture(1000, 200);
  const [left, wide, y] = [60, 880, 130];
  const fail = 0.8;
  const place = (part) => left + wide * part;
  picture.line(left, y, left + wide, y, 8, COLORS.miss);
  picture.line(left, y, place(plan.back), y, 8, COLORS.g);
  // What is played again: a broken line, so it does not depend on its color alone.
  for (let x = place(plan.back) + 6; x < place(fail) - 8; x += 22) {
    picture.box(x, y - 7, 13, 14, COLORS.goal);
  }
  // The way back.
  const [from, to] = [place(fail), place(plan.back)];
  for (let step = 0; step <= 400; step += 1) {
    const part = step / 400;
    const rise = Math.sin(part * Math.PI) * 74;
    picture.box(from + (to - from) * part - 1, y - 26 - rise, 3, 3, COLORS.white);
  }
  picture.line(to, y - 26, to + 11, y - 38, 4, COLORS.white);
  picture.line(to, y - 26, to - 7, y - 40, 4, COLORS.white);
  picture.circle(left, y, 13, COLORS.start);
  picture.circle(left, y, 5, COLORS.white);
  for (const flag of plan.flags) picture.flag(place(flag) + 3, y + 34, COLORS.key, 1.4);
  picture.line(place(fail) - 11, y - 11, place(fail) + 11, y + 11, 6, COLORS.white);
  picture.line(place(fail) - 11, y + 11, place(fail) + 11, y - 11, 6, COLORS.white);
  picture.flag(left + wide, y, COLORS.goal, 1.6);
  return picture;
}

const SHOWS = {
  handmade: "One level drawn by hand. It is the same every time",
  "room-kit": "Rooms drawn by hand, joined in a new order. The way through is laid first",
  rooms: "Tidy rooms and corridors, cut from one box",
  caves: "Rough natural caves",
  loops: "Rooms in a ring with a locked prize: two ways round to the key, and no walk back",
  land: "An island with beaches, woods and mountains, grown from smooth hills",
  tiles: "Roads built from tiles that must match their neighbors",
  routes:
    "A map of choices with paths that never cross. Circle: fight, square: gift, triangle: hard fight, ring: rest",
  "luck-dice": "Sixty tries at a one in five reward, plain dice. A star is a win",
  "luck-bag": "The same reward from a bag: two wins in every ten",
  "luck-rising": "The same reward, with a chance that grows after every miss",
  "save-anywhere": "The player saves when they like. The red blocks are played again after failing",
  "save-checkpoints":
    "The game saves at fixed flags. The red blocks are played again after failing",
  "save-run": "One life: failing starts the run again. The red blocks are played again",
};

function main() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      list: { type: "boolean" },
      out: { type: "string", default: "." },
      seed: { type: "string", default: "1" },
      check: { type: "string" },
    },
  });
  const seed = Number(values.seed);
  const check = Number(values.check ?? 0);
  const wrong = positionals.filter((name) => !Object.hasOwn(SHOWS, name));
  if (!Number.isSafeInteger(seed) || !Number.isSafeInteger(check) || check < 0) {
    console.error("--seed and --check take a whole number");
    return 2;
  }
  if (values.list || wrong.length > 0 || positionals.length === 0) {
    if (wrong.length > 0) console.error(`No sketch is called ${wrong.join(", ")}. These are:`);
    for (const [name, shows] of Object.entries(SHOWS)) console.log(`${name}: ${shows}.`);
    return values.list && wrong.length === 0 ? 0 : 2;
  }
  let unfinished = 0;
  if (!check) mkdirSync(values.out, { recursive: true });
  for (const name of positionals) {
    if (check) {
      if (!lands[name]) {
        console.log(`${name}: has no map to walk, so there is nothing to check.`);
        continue;
      }
      let good = 0;
      for (let at = 0; at < check; at += 1) if (lands[name](seed + at).finishable()) good += 1;
      unfinished += check - good;
      console.log(`${name}: ${good} of ${check} maps can be finished.`);
      continue;
    }
    let picture;
    let fact = "";
    if (saves[name]) picture = drawSave(saves[name]);
    else {
      const gap = 16;
      picture = new Picture(3 * WIDE * CELL + 4 * gap, HIGH * CELL + 2 * gap);
      const facts = [];
      for (let at = 0; at < 3; at += 1) {
        const left = gap + at * (WIDE * CELL + gap);
        if (name === "routes") drawRoutes(picture, routes(seed + at), left, gap);
        else if (luck[name]) {
          const tries = luck[name](seed + at);
          facts.push(longestDry(tries));
          drawLuck(picture, tries, left, gap);
        } else {
          const land = lands[name](seed + at);
          if (!land.finishable()) unfinished += 1;
          drawLand(picture, land, left, gap);
        }
      }
      if (facts.length > 0) fact = ` Longest wait for a win: ${facts.join(", ")} tries.`;
    }
    const file = join(values.out, `${name}.png`);
    writeFileSync(file, picture.png());
    console.log(`${file}: ${SHOWS[name]}.${fact}`);
  }
  return unfinished > 0 ? 1 : 0;
}

process.exitCode = main();
