import { WORK_FAMILIES, type WorkFamily } from "@shared/workAreas";
import type { Layer } from "../crew/crewCanvas";
import { type PictureName, picture, ready } from "./art";
import { lean, see, UNIT } from "./camera";
import { dimmed, dimmedColor, quarter } from "./dimmed";
import type { BoardFrame, TableFrame } from "./table";
import { awayOf, drawCircuit } from "./wires";

// The table itself, behind the GM: a circuit board of any size with its
// copper, and the parts that lie on it (./layout.ts says where). It is drawn
// twice, with the lamps low and up, and kept until a part moves, so a frame
// only lays the two pictures down.

/** Scene px of a part's picture, all rendered at 2.5 px for each (./art/README.md). */
const PART_PX = 2.5;
/** The table's own slot boxes are this many times as wide as their picture, another computer's are not. */
const BOX_WIDE = 1.3;
const CORNER = 0.45;
/** How thick the board is, px under its front edge. */
const RIM = 13;

type Lamps = "rest" | "work";
type Colors = { near: string; far: string; edge: string; rim: string };
const HOME: Readonly<Record<Lamps, Colors>> = {
  rest: { near: "#474047", far: "#2f2b32", edge: "#5a525b", rim: "#1f1c22" },
  work: { near: "#6d5650", far: "#42332f", edge: "#876c64", rim: "#2c211f" },
};
const PEER: Readonly<Record<Lamps, Colors>> = {
  rest: { near: "#36474a", far: "#26343a", edge: "#4a5e61", rim: "#182224" },
  work: { near: "#435f61", far: "#2d4144", edge: "#5b7b7c", rim: "#1b2a2c" },
};
const COPPER = { rest: "#8d6b45", work: "#f0bd8b" } as const;
const PRINT = { rest: "#77707a", work: "#c7ada4" } as const;

/** The families' colors, printed soft so the lamps and the cartridges stay the bright things. */
export const FAMILY: Readonly<Record<WorkFamily, string>> = {
  design: "#f0a860",
  sound: "#86a9ec",
  art: "#ee9aa8",
  build: "#6fcfa8",
};

/** A board with round corners, from its four sides in world units. */
function outline(left: number, right: number, back: number, front: number, round: number): Path2D {
  const path = new Path2D();
  const corners = [
    [right - round, back - round, 0],
    [left + round, back - round, 1],
    [left + round, front + round, 2],
    [right - round, front + round, 3],
  ] as const;
  for (const [x, y, quarter] of corners)
    for (let step = 0; step <= 8; step++) {
      const angle = ((quarter + step / 8) * Math.PI) / 2;
      const seen = see(x + Math.cos(angle) * round, y + Math.sin(angle) * round);
      path.lineTo(seen.x, seen.y);
    }
  path.closePath();
  return path;
}

function drawMat(
  ctx: CanvasRenderingContext2D,
  [left, right, back, front]: readonly [number, number, number, number],
  colors: Colors,
): void {
  const top = outline(left, right, back, front, CORNER);
  const far = see((left + right) / 2, back);
  const near = see((left + right) / 2, front);
  ctx.save();
  ctx.translate(0, RIM);
  ctx.shadowColor = "rgba(0, 0, 0, 0.45)";
  ctx.shadowBlur = 26;
  ctx.shadowOffsetY = 8;
  ctx.fillStyle = colors.rim;
  ctx.fill(top);
  ctx.restore();
  ctx.fillStyle = colors.rim;
  for (let down = RIM - 1; down > 0; down--) {
    ctx.save();
    ctx.translate(0, down);
    ctx.fill(top);
    ctx.restore();
  }
  // The lamp hangs over the middle, so both sides fall off alike.
  const wide = ((right - left) / 2) * near.unit;
  ctx.save();
  ctx.clip(top);
  ctx.fillStyle = colors.far;
  ctx.fill(top);
  ctx.translate((near.x + far.x) / 2, far.y + (near.y - far.y) * 0.55);
  ctx.scale(wide * 1.12, (near.y - far.y) * 0.85);
  const light = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  light.addColorStop(0, colors.near);
  light.addColorStop(1, `${colors.near}00`);
  ctx.fillStyle = light;
  ctx.fillRect(-1, -1, 2, 2);
  ctx.restore();
  ctx.strokeStyle = colors.edge;
  ctx.lineWidth = 1.5;
  ctx.stroke(top);
}

function line(ctx: CanvasRenderingContext2D, points: readonly (readonly [number, number])[]): void {
  ctx.beginPath();
  for (const [x, y] of points) {
    const seen = see(x, y);
    ctx.lineTo(seen.x, seen.y);
  }
  ctx.stroke();
}

/** Lays a part down where it belongs: as big as things are there, leaning with the lines that run away. */
function lay(
  ctx: CanvasRenderingContext2D,
  name: PictureName,
  x: number,
  y: number,
  { wide = 1, dark = 0 } = {},
) {
  const { image } = picture(name);
  if (!ready(image)) return;
  const seen = see(x, y);
  const size = seen.unit / UNIT;
  const width = image.naturalWidth / PART_PX;
  const height = image.naturalHeight / PART_PX;
  ctx.save();
  ctx.transform(size * wide, 0, lean(x, y) * size, size, seen.x, seen.y);
  ctx.drawImage(dimmed(image, dark), -width / 2, -height / 2, width, height);
  ctx.restore();
}

const partsOf = (plan: TableFrame["plan"], start: string) =>
  [...plan]
    .filter(([part]) => part.startsWith(start))
    .sort(([, a], [, b]) => (b[1] ?? 0) - (a[1] ?? 0));

function drawHome(ctx: CanvasRenderingContext2D, frame: TableFrame, lamps: Lamps): void {
  const { plan, fade } = frame;
  const [half = 0, back = 0, front = 0] = plan.get("mat") ?? [];
  const [bus = 0] = plan.get("line") ?? [];
  drawMat(ctx, [-half, half, back, front], HOME[lamps]);

  // Printed on the board: a hole in each corner.
  ctx.strokeStyle = PRINT[lamps];
  ctx.globalAlpha = 0.55;
  for (const x of [-half + 0.42, half - 0.42])
    for (const y of [back - 0.4, front + 0.4]) {
      const seen = see(x, y);
      ctx.lineWidth = 3;
      ctx.fillStyle = "#17141a";
      ctx.beginPath();
      ctx.ellipse(seen.x, seen.y, seen.unit * 0.12, seen.unit * 0.085, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  ctx.globalAlpha = 1;

  // A family's areas share a faint tint and a printed line round them.
  for (const family of WORK_FAMILIES) {
    const color = FAMILY[family];
    const [left = 0, right = 0, far = 0, near = 0] = plan.get(`family:${family}`) ?? [];
    const field = outline(left + 0.06, right - 0.06, far, near, 0.22);
    ctx.fillStyle = color;
    ctx.globalAlpha = lamps === "work" ? 0.1 : 0.06;
    ctx.fill(field);
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.globalAlpha = lamps === "work" ? 0.75 : 0.5;
    ctx.stroke(field);
  }
  ctx.globalAlpha = 1;

  const boxes = partsOf(plan, "slots:").filter(([part]) => !part.startsWith("slots:@"));
  ctx.strokeStyle = COPPER[lamps];
  ctx.fillStyle = COPPER[lamps];
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.lineWidth = 3;
  if (lamps === "work") {
    ctx.shadowColor = "#ffb06a";
    ctx.shadowBlur = 7;
  }
  for (const side of [1, -1]) {
    const y = side * bus;
    for (const beside of [-0.13, 0, 0.13]) {
      line(ctx, [
        [-half + 0.35, y + beside],
        [half - 0.35, y + beside],
      ]);
      line(ctx, [
        [beside, 0],
        [beside, y],
      ]);
    }
    // Every column of boxes hangs on the line, however many stand in it.
    const columns = new Map<number, { x: number; to: number; alpha: number }>();
    for (const [part, [x = 0, at = 0]] of boxes) {
      if (Math.sign(at) !== side) continue;
      const key = Math.round(x * 100);
      const known = columns.get(key);
      const alpha = fade.get(part) ?? 1;
      if (!known || Math.abs(at) > Math.abs(known.to)) columns.set(key, { x, to: at, alpha });
    }
    for (const { x, to, alpha } of [...columns.values(), { x: 0, to: y, alpha: 1 }]) {
      ctx.globalAlpha = alpha;
      for (const beside of [-0.13, 0, 0.13])
        line(ctx, [
          [x + beside, y],
          [x + beside, to],
        ]);
      const joint = see(x, y);
      ctx.beginPath();
      ctx.ellipse(joint.x, joint.y, joint.unit * 0.17, joint.unit * 0.12, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  ctx.shadowBlur = 0;

  for (const board of frame.boards) if (settled(board)) drawCircuit(ctx, plan, board);
  // The console's own shadow, under its foot.
  const foot = see(0, -1.2);
  const shade = ctx.createRadialGradient(0, 0, 0.2, 0, 0, 1);
  shade.addColorStop(0, "rgba(0, 0, 0, 0.6)");
  shade.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.save();
  ctx.translate(foot.x, foot.y);
  ctx.scale(foot.unit * 2.05, foot.unit * 0.42);
  ctx.fillStyle = shade;
  ctx.fillRect(-1, -1, 2, 2);
  ctx.restore();

  for (const [part, [x = 0, y = 0]] of [...partsOf(plan, "tray"), ...boxes]) {
    ctx.globalAlpha = fade.get(part) ?? 1;
    if (part === "tray") lay(ctx, `tray-${lamps}`, x, y);
    else lay(ctx, `slots-${lamps}`, x, y, { wide: BOX_WIDE });
  }
  ctx.globalAlpha = 1;
}

/** Whether a computer is in its place, its circuit and connector with it. */
const settled = (board: BoardFrame) => board.socket === 1 && board.slid === 1;

function drawPeer(
  ctx: CanvasRenderingContext2D,
  { plan }: TableFrame,
  board: BoardFrame,
  lamps: Lamps,
): void {
  const [x = 0, half = 0, back = 0, front = 0] = plan.get(`board:${board.id}`) ?? [];
  const [footX = 0, footY = 0] = plan.get(`foot:${board.id}`) ?? [];
  const [awayX, awayY] = awayOf(board);
  ctx.save();
  ctx.globalAlpha = board.slid;
  const dark = 1 - board.on;
  const { near, far, edge, rim } = PEER[lamps];
  drawMat(ctx, [x + awayX - half, x + awayX + half, back + awayY, front + awayY], {
    near: dimmedColor(near, dark),
    far: dimmedColor(far, dark),
    edge: dimmedColor(edge, dark),
    rim: dimmedColor(rim, dark),
  });
  ctx.strokeStyle = dimmedColor(COPPER[lamps], dark);
  ctx.lineWidth = 3;
  const boxes = partsOf(plan, `slots:@${board.id}:`);
  if (!board.closed)
    for (const [, [boxX = 0, y = 0]] of boxes)
      for (const beside of [-0.13, 0, 0.13])
        line(ctx, [
          [footX + awayX + beside, footY + awayY],
          [footX + awayX + beside, y + awayY + beside],
          [boxX + awayX, y + awayY + beside],
        ]);
  for (const [, [boxX = 0, y = 0]] of boxes)
    lay(ctx, `slots-${lamps}`, boxX + awayX, y + awayY, { dark });
  ctx.restore();
}

/** The parts of the computers that are still on their way, over the kept pictures. */
export function drawArriving(ctx: CanvasRenderingContext2D, frame: TableFrame): void {
  for (const board of frame.boards) {
    if (settled(board)) continue;
    drawCircuit(ctx, frame.plan, board);
    if (board.slid > 0) drawPeer(ctx, frame, board, frame.warmth > 0.5 ? "work" : "rest");
  }
}

type Kept = { key: string; pictures: Readonly<Record<Lamps, HTMLCanvasElement>> };
const kept = new WeakMap<HTMLCanvasElement, Kept>();

/** What the two pictures depend on, past the window's own size and sharpness. */
function keyOf({ plan, fade, boards }: TableFrame): string {
  const arrived = (["slots", "tray"] as const).flatMap((part) =>
    (["rest", "work"] as const).map((lamps) => ready(picture(`${part}-${lamps}`).image)),
  );
  return JSON.stringify([
    [...plan],
    [...fade],
    boards.map(
      (board) => settled(board) && [board.id, board.port, board.closed, quarter(board.on)],
    ),
    arrived,
  ]);
}

/** Paints the table on the far layer, whose drawing already stands in the world's middle. */
export function drawTable(far: Layer, frame: TableFrame): void {
  const { canvas, ctx } = far;
  const place = ctx.getTransform();
  const key = `${canvas.width}:${canvas.height}:${place.e}:${place.f}:${keyOf(frame)}`;
  let known = kept.get(canvas);
  if (known?.key !== key) {
    const pictures = known?.pictures ?? {
      rest: document.createElement("canvas"),
      work: document.createElement("canvas"),
    };
    for (const lamps of ["rest", "work"] as const) {
      const target = pictures[lamps];
      target.width = canvas.width;
      target.height = canvas.height;
      const on = target.getContext("2d");
      if (!on) return;
      on.setTransform(place);
      drawHome(on, frame, lamps);
      for (const board of frame.boards) if (settled(board)) drawPeer(on, frame, board, lamps);
    }
    known = { key, pictures };
    kept.set(canvas, known);
  }
  const { warmth } = frame;
  const up = warmth * warmth * (3 - 2 * warmth);
  ctx.save();
  ctx.resetTransform();
  ctx.drawImage(known.pictures.rest, 0, 0);
  if (up > 0) {
    ctx.globalAlpha = up;
    ctx.drawImage(known.pictures.work, 0, 0);
  }
  ctx.restore();
}
