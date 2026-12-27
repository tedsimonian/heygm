import { clamp01, see } from "./camera";
import type { Plan } from "./layout";
import { outward, sideways } from "./peers";
import type { BeadFrame, BoardFrame } from "./table";

// How the other computers hang on the table: the circuit etched for each one,
// the connector at its end, the cable, and what travels through it. ./peers.ts
// says where they lie, ./table.ts how far along each step of plugging in is.

/** A point of a way: world units, `z` over the table. */
export type Point3 = { x: number; y: number; z: number };

const COPPER = "#d79f6c";
const GROOVE = "#1d1513";
/** The one color for what a computer's cable carries, on the always-dark table in every theme. */
const MOOD = { asks: "#ffc83d", works: "#5fd6b0", rests: "#8fb5b0" } as const;
const BEAD: Readonly<Record<BeadFrame["kind"], string>> = {
  job: "#a3c2ff",
  saved: "#5fd6b0",
  asks: "#ffc83d",
};
/** How far outside its place a computer starts. */
const COMES_FROM = 3.2;

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (t: number) => {
  const u = clamp01(t);
  return u * u * (3 - 2 * u);
};

/** World units a computer still is from its place as it slides in. */
export function awayOf({ side, slid }: BoardFrame): readonly [number, number] {
  const [x, y] = outward(side);
  const far = (1 - slid) * COMES_FROM;
  return [x * far, y * far];
}

/** The part of a way that is done at `t`, 0 to 1, and its head. */
export function along(way: readonly Point3[], t: number): { done: Point3[]; head: Point3 } {
  const [start = { x: 0, y: 0, z: 0 }, ...rest] = way;
  const done = [start];
  let last = start;
  const long = rest.map((to) => {
    const length = Math.hypot(to.x - last.x, to.y - last.y);
    last = to;
    return length;
  });
  let left = clamp01(t) * long.reduce((sum, length) => sum + length, 0);
  last = start;
  for (const [index, to] of rest.entries()) {
    const length = long[index] ?? 0;
    if (left > length) {
      left -= length;
      done.push(to);
      last = to;
      continue;
    }
    const part = length ? left / length : 1;
    last = {
      x: mix(last.x, to.x, part),
      y: mix(last.y, to.y, part),
      z: mix(last.z, to.z, part),
    };
    done.push(last);
    break;
  }
  return { done, head: last };
}

/** The circuit on our board, from the console to the connector. */
function circuitOf(plan: Plan, id: string): Point3[] {
  const flat = plan.get(`way:${id}`) ?? [];
  return Array.from({ length: flat.length / 2 }, (_, n) => ({
    x: flat[n * 2] ?? 0,
    y: flat[n * 2 + 1] ?? 0,
    z: 0.02,
  }));
}

/** The cable, from its plug to the computer: straight out of both, and a bend between. */
function cableOf(plan: Plan, board: BoardFrame): Point3[] {
  const [dx, dy] = outward(board.side);
  const [awayX, awayY] = awayOf(board);
  const [portX = 0, portY = 0] = plan.get(`port:${board.id}`) ?? [];
  const [jackX = 0, jackY = 0] = plan.get(`jack:${board.id}`) ?? [];
  const jack = { x: jackX + awayX, y: jackY + awayY };
  const plug = {
    x: mix(jack.x - dx * 0.6, portX + dx * 0.12, board.plugged),
    y: mix(jack.y - dy * 0.4, portY + dy * 0.12, board.plugged),
  };
  const reach =
    0.62 *
    Math.max(
      Math.abs(jack.x - plug.x) * Math.abs(dx),
      0.5,
      Math.abs(jack.y - plug.y) * Math.abs(dy),
    );
  const bend = (t: number, a: number, b: number, way: number) => {
    const u = 1 - t;
    return (
      u ** 3 * a +
      3 * u * u * t * (a + way * reach) +
      3 * u * t * t * (b - way * reach) +
      t ** 3 * b
    );
  };
  return Array.from({ length: 25 }, (_, n) => {
    const t = n / 24;
    return {
      x: bend(t, plug.x, jack.x, dx),
      y: bend(t, plug.y, jack.y, dy),
      z: mix(0.22, 0.08, t) - 0.12 * Math.sin(t * Math.PI),
    };
  });
}

/** All the way from the GM's console to the computer. */
export const wayHome = (plan: Plan, board: BoardFrame): Point3[] => [
  ...circuitOf(plan, board.id),
  ...cableOf(plan, board),
];

function trace(ctx: CanvasRenderingContext2D, way: readonly Point3[]): void {
  ctx.beginPath();
  for (const { x, y, z } of way) {
    const seen = see(x, y, z);
    ctx.lineTo(seen.x, seen.y);
  }
  ctx.stroke();
}

function shine(
  ctx: CanvasRenderingContext2D,
  at: { x: number; y: number },
  r: number,
  color: string,
  a: number,
): void {
  if (a <= 0) return;
  const light = ctx.createRadialGradient(at.x, at.y, 0, at.x, at.y, r);
  light.addColorStop(0, color);
  light.addColorStop(1, `${color}00`);
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  ctx.globalAlpha = clamp01(a);
  ctx.fillStyle = light;
  ctx.fillRect(at.x - r, at.y - r, r * 2, r * 2);
  ctx.restore();
}

/** A little block standing on the table, its top and the side toward the viewer. */
function block(
  ctx: CanvasRenderingContext2D,
  { x, y }: { x: number; y: number },
  [wide, deep, high]: readonly [number, number, number],
  colors: { top: string; side: string },
): void {
  const face = (color: string, corners: readonly (readonly [number, number, number])[]) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    for (const corner of corners) {
      const seen = see(...corner);
      ctx.lineTo(seen.x, seen.y);
    }
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "rgba(255, 255, 255, 0.1)";
    ctx.lineWidth = 1.2;
    ctx.stroke();
  };
  const [l, r, f, b] = [x - wide, x + wide, y - deep, y + deep];
  face(colors.side, [
    [l, f, 0],
    [r, f, 0],
    [r, f, high],
    [l, f, high],
  ]);
  face(colors.top, [
    [l, f, high],
    [r, f, high],
    [r, b, high],
    [l, b, high],
  ]);
}

const moodOf = ({ asks, working }: BoardFrame) =>
  MOOD[asks ? "asks" : working > 0 ? "works" : "rests"];

/** The connector's middle, a little inside the table's edge. */
function connectorAt(plan: Plan, { id, side }: BoardFrame): { x: number; y: number } {
  const [x = 0, y = 0] = plan.get(`port:${id}`) ?? [];
  const [dx, dy] = outward(side);
  return { x: x - dx * 0.2, y: y - dy * 0.16 };
}

/** The groove, the copper in it and the connector, as far as they have come. */
export function drawCircuit(ctx: CanvasRenderingContext2D, plan: Plan, board: BoardFrame): void {
  if (board.etched <= 0) return;
  const { done } = along(circuitOf(plan, board.id), board.etched);
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.strokeStyle = GROOVE;
  ctx.lineWidth = 14;
  trace(ctx, done);
  ctx.strokeStyle = COPPER;
  ctx.lineWidth = 6.5;
  trace(ctx, done);
  ctx.strokeStyle = "#fff0d4";
  ctx.globalAlpha = 0.35;
  ctx.lineWidth = 2;
  trace(ctx, done);
  ctx.restore();
  if (board.socket <= 0) return;
  const [wide, deep] = sideways(board.side) ? [0.3, 0.4] : [0.52, 0.26];
  const s = board.socket;
  block(ctx, connectorAt(plan, board), [wide * s, deep * s, 0.46 * s], {
    top: "#4b3a3a",
    side: "#2a2022",
  });
}

/** What moves or glows on the circuit: the spark that etches it, and the light of what it carries. */
export function drawCircuitLight(
  ctx: CanvasRenderingContext2D,
  plan: Plan,
  board: BoardFrame,
  now: number,
  still: boolean,
): void {
  const color = moodOf(board);
  const { done, head } = along(circuitOf(plan, board.id), board.etched);
  if (board.etched > 0 && board.etched < 1 && !still) {
    // Fresh copper is still hot.
    ctx.save();
    ctx.lineCap = "round";
    ctx.strokeStyle = "#ffe2b0";
    ctx.globalAlpha = 0.7;
    ctx.lineWidth = 4;
    trace(ctx, done.slice(-2));
    ctx.restore();
    const seen = see(head.x, head.y, 0.02);
    shine(ctx, seen, 92, "#ffb45a", 0.85);
    shine(ctx, seen, 34, "#ffffff", 1);
    const t = now / 1000;
    for (let i = 0; i < 9; i++) {
      const life = (t * 2.3 + i / 9) % 1;
      const angle = i * 2.4 + Math.floor(t * 2.3 + i / 9) * 1.7;
      ctx.globalAlpha = 1 - life;
      ctx.fillStyle = i % 3 ? "#ffd9a0" : "#ffffff";
      ctx.fillRect(
        seen.x + Math.cos(angle) * life * 46,
        seen.y - Math.abs(Math.sin(angle)) * life * 58 + life * life * 34,
        5,
        5,
      );
    }
    ctx.globalAlpha = 1;
  }
  if (board.on > 0.5 && board.plugged > 0.95 && (board.working > 0 || board.asks)) {
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = color;
    ctx.globalAlpha = board.asks ? 0.85 : 0.4;
    ctx.lineWidth = 4;
    trace(ctx, done);
    ctx.restore();
  }
  if (board.socket < 1) return;
  const { x, y } = connectorAt(plan, board);
  const lamp = see(x, y, 0.48);
  const lit = board.on > 0.5 && board.plugged > 0.95;
  ctx.fillStyle = lit ? color : "#6b5552";
  ctx.beginPath();
  ctx.ellipse(lamp.x, lamp.y, 8, 5.5, 0, 0, Math.PI * 2);
  ctx.fill();
  if (lit) shine(ctx, lamp, 40, color, 0.6);
  // It clicks: one ring where the plug went in.
  const ring = board.pluggedFor / 550;
  if (still || ring <= 0 || ring >= 1) return;
  const r = 20 + ring * 80;
  ctx.globalAlpha = 1 - ring;
  ctx.strokeStyle = "#ffe9b0";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.ellipse(lamp.x, lamp.y, r, r * 0.7, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 1;
}

/** The cable and its plug, drawn in the color of what the computer does. */
export function drawCable(ctx: CanvasRenderingContext2D, plan: Plan, board: BoardFrame): void {
  if (board.slid <= 0) return;
  const way = cableOf(plan, board);
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.globalAlpha = board.slid;
  ctx.save();
  ctx.translate(0, 9);
  ctx.strokeStyle = "rgba(0, 0, 0, 0.28)";
  ctx.lineWidth = 15;
  trace(ctx, way);
  ctx.restore();
  ctx.strokeStyle = "#1a1216";
  ctx.lineWidth = 14;
  trace(ctx, way);
  // Its light goes out before the plug comes loose.
  ctx.strokeStyle = board.on > 0.5 ? "#2a5e58" : "#4a4646";
  ctx.lineWidth = 8.5;
  trace(ctx, way);
  ctx.globalAlpha =
    board.slid * board.on * board.plugged * (board.asks || board.working > 0 ? 0.85 : 0.3);
  ctx.strokeStyle = moodOf(board);
  trace(ctx, way);
  ctx.globalAlpha = board.slid * 0.35;
  ctx.translate(0, -2.5);
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 2;
  trace(ctx, way);
  ctx.restore();
  const [plug] = way;
  if (!plug) return;
  ctx.globalAlpha = board.slid;
  block(ctx, plug, sideways(board.side) ? [0.2, 0.2, 0.36] : [0.3, 0.14, 0.36], {
    top: board.on > 0.5 ? "#efe4d3" : "#a39c93",
    side: board.on > 0.5 ? "#b7a994" : "#6f6a65",
  });
  ctx.globalAlpha = 1;
}

/** The mark inside a bead, in dots from its middle: lines of a job, a tick, a question mark. */
const MARK: Readonly<
  Record<BeadFrame["kind"], readonly (readonly [number, number, number, number])[]>
> = {
  job: [
    [-2.5, -2, 5, 1],
    [-2.5, -0.4, 3.4, 1],
    [-2.5, 1.2, 4.4, 1],
  ],
  saved: [
    [-3, 0, 1.2, 1.2],
    [-2, 1, 1.2, 1.2],
    [-1, 1.8, 1.2, 1.2],
    [0, 0.6, 1.2, 1.2],
    [1, -0.6, 1.2, 1.2],
    [2, -1.8, 1.2, 1.2],
  ],
  asks: [
    [-1.5, -3, 3, 1],
    [1, -2.4, 1, 1.8],
    [-0.4, -0.6, 1.2, 1.2],
    [-0.4, 1.6, 1.2, 1.2],
  ],
};
const DOT = 3.2;

/** What travels through a cable, with a short tail that shows which way it goes. */
function drawBead(
  ctx: CanvasRenderingContext2D,
  way: readonly Point3[],
  {
    at,
    out,
    color,
    kind,
  }: { at: number; out: boolean; color: string; kind: BeadFrame["kind"] | null },
): void {
  for (let i = 6; i >= 1; i--) {
    const { x, y, z } = along(way, at + ((out ? -1 : 1) * i) / 60).head;
    shine(ctx, see(x, y, z), 34 - i * 3, color, 0.5 - i * 0.06);
  }
  const { x, y, z } = along(way, at).head;
  const seen = see(x, y, z + 0.05);
  shine(ctx, seen, 62, color, 0.6);
  if (!kind) return;
  const r = 17;
  ctx.fillStyle = "#241019";
  ctx.strokeStyle = color;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(seen.x - r, seen.y - r, r * 2, r * 2, 6);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = color;
  for (const [left, top, wide, high] of MARK[kind])
    ctx.fillRect(seen.x + left * DOT, seen.y + top * DOT, wide * DOT, high * DOT);
}

/** Everything that travels now: jobs, saved work, questions, and a new computer's first light home. */
export function drawBeads(
  ctx: CanvasRenderingContext2D,
  plan: Plan,
  boards: readonly BoardFrame[],
  beads: readonly BeadFrame[],
): void {
  for (const board of boards) {
    const way = wayHome(plan, board);
    const hello = (board.pluggedFor - 100) / 900;
    if (hello > 0 && hello < 1)
      drawBead(ctx, way, { at: 1 - smooth(hello), out: false, color: MOOD.works, kind: null });
    if (board.plugged < 0.95) continue;
    for (const bead of beads)
      if (bead.board === board.id) drawBead(ctx, way, { ...bead, color: BEAD[bead.kind] });
  }
}
