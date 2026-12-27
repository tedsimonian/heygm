import * as m from "@shared/i18n/messages.generated";
import type { CanvasBox, Layer } from "../crew/crewCanvas";
import { picture, ready } from "./art";
import { clamp01, MIDDLE, see } from "./camera";
import { drawShell } from "./figures";
import { dotsOn, drawFace, FILM_STILL } from "./pixels";
import { BOXES, boardAt, type JobPlace, SLOT_BOX } from "./places";
import type {
  ArrowFrame,
  BoardFrame,
  CartridgeFrame,
  CartridgeLook,
  CartridgeTable,
} from "./table";

// One frame of the table (./table.ts) on the crew's two canvases: the mats
// and the other computers behind the GM's console, the cartridges in front.

/** The one light color for what a cartridge is doing, on the always-dark mat in every theme. */
const LIGHT: Readonly<Record<CartridgeLook, string>> = {
  working: "#a3c2ff",
  waiting: "#a3c2ff",
  checking: "#5fd6b0",
  asking: "#ffb0a3",
  resting: "#c0b8c8",
  finished: "#5fd6b0",
};
const WORDS = "#f6f0ea";
const MAT_SHADE = "#241f29";
const LAMP = "#ffd766";
/** A cartridge's picture, in world units. */
const SHELL_PICTURE = { width: 1.5, height: 1.8 } as const;
/** From a cartridge's middle up to where an arrow meets it, in world units. */
const ARROW_EDGE = 0.5;
const PEER_CONSOLE = { width: 4.8, height: 3, screen: { x: 0.36, y: 0.3392, w: 0.28, h: 0.3113 } };

const mix = (a: number, b: number, t: number) => a + (b - a) * t;

export function jobPlaceName(place: JobPlace): string {
  return {
    design: m.crewPlaceDesign,
    ui: m.crewPlaceUi,
    animation: m.crewPlaceAnimation,
    release: m.crewPlaceRelease,
    art: m.crewPlaceArt,
    story: m.crewPlaceStory,
    levels: m.crewPlaceLevels,
    sound: m.crewPlaceSound,
    code: m.crewPlaceCode,
    tests: m.crewPlaceTests,
  }[place]();
}

function glow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  color: string,
  a: number,
) {
  if (a <= 0) return;
  const light = ctx.createRadialGradient(x, y, 0, x, y, r);
  light.addColorStop(0, color);
  light.addColorStop(1, `${color}00`);
  ctx.globalCompositeOperation = "lighter";
  ctx.globalAlpha = clamp01(a);
  ctx.fillStyle = light;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = "source-over";
}

function words(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, font: string) {
  ctx.font = font;
  ctx.textAlign = "center";
  ctx.lineWidth = 4;
  ctx.lineJoin = "round";
  ctx.strokeStyle = MAT_SHADE;
  ctx.strokeText(text, x, y);
  ctx.fillStyle = WORDS;
  ctx.fillText(text, x, y);
}

/** Draws a picture laid over the whole table, by where it was cut from. */
function lay(
  ctx: CanvasRenderingContext2D,
  name: Parameters<typeof picture>[0],
  dx: number,
  dy: number,
  alpha: number,
) {
  const art = picture(name);
  if (!ready(art.image) || alpha <= 0) return;
  ctx.globalAlpha = clamp01(alpha);
  ctx.drawImage(art.image, art.x - MIDDLE.x + dx, art.y - MIDDLE.y + dy, art.width, art.height);
  ctx.globalAlpha = 1;
}

function drawCartridge(
  ctx: CanvasRenderingContext2D,
  cart: CartridgeFrame,
  now: number,
  still: boolean,
) {
  const resting = cart.look === "resting";
  const t = still ? 0 : now / 1000;
  const width = SHELL_PICTURE.width * cart.unit;
  const height = SHELL_PICTURE.height * cart.unit;
  const color = LIGHT[cart.look];
  const shake =
    cart.look === "asking" && !still && !cart.flying && Math.sin(t * 2.2) > 0.4
      ? Math.sin(t * 22) * 2
      : 0;
  // It gives a little as it clicks into its place.
  const press =
    !cart.flying && cart.settledFor < 0.22 ? Math.sin((cart.settledFor / 0.22) * Math.PI) * 5 : 0;
  const x = cart.x + shake;
  const y = cart.y + press;
  if (cart.flying) {
    const under = see(cart.flying.x, cart.flying.y - 0.05, 0.12);
    ctx.globalAlpha = 0.3 * cart.alpha;
    ctx.fillStyle = "#000";
    ctx.beginPath();
    ctx.ellipse(under.x, under.y, cart.unit * 0.36, cart.unit * 0.25, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  } else if (!resting)
    glow(ctx, x, y + cart.unit * 0.25, cart.unit * 0.95, color, 0.38 * cart.alpha);
  const shells = picture("shells").image;
  ctx.globalAlpha = cart.alpha * (resting ? 0.82 : 1);
  drawShell(
    ctx,
    ready(shells) ? shells : null,
    { x, y, width, height },
    {
      shell: cart.shell,
      look: cart.look,
      place: cart.place,
      t: still ? FILM_STILL : t + cart.seed * 7,
    },
  );
  ctx.globalAlpha = 1;
  if (cart.flying) return;
  if (!resting && !cart.small && cart.look !== "finished") {
    const row = cart.y + cart.unit * 0.78;
    for (let i = 0; i < 4; i++) {
      const lampX = cart.x + (i - 1.5) * 9.5;
      const on = i < cart.lamps;
      const fresh = !still && i === cart.lamps - 1 ? 1 - clamp01(cart.lampFor / 0.5) : 0;
      if (on) glow(ctx, lampX, row, 11 + 16 * fresh, LAMP, 0.8 * cart.alpha);
      ctx.fillStyle = on ? LAMP : "#1d1820";
      ctx.globalAlpha = cart.alpha;
      ctx.fillRect(lampX - 3.2, row - 3, 6.4, 6);
      ctx.globalAlpha = 1;
    }
  }
  if (!still && cart.settledFor < 0.45) {
    const u = cart.settledFor / 0.45;
    ctx.globalAlpha = 1 - u;
    ctx.strokeStyle = "#ffe9b0";
    ctx.lineWidth = 3;
    ctx.beginPath();
    const r = cart.unit * (0.35 + u * 0.7);
    ctx.ellipse(cart.x, cart.y + cart.unit * 0.3, r, r * 0.7, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
}

function drawBoard(
  ctx: CanvasRenderingContext2D,
  board: BoardFrame,
  warmth: number,
  now: number,
  still: boolean,
) {
  const at = boardAt(board.index);
  const shape = (board.index % 2) as 0 | 1;
  const home = boardAt(shape);
  const slide = (1 - board.slid) * 520 + (1 - board.on) * 46;
  const seen = see(at.x, at.y);
  const own = see(home.x, home.y);
  const dx = slide + seen.x - own.x;
  const dy = seen.y - own.y;
  lay(ctx, shape ? "mat-near" : "mat-far", dx, dy, 0.55 + 0.45 * board.on);
  const stand = see(at.x, at.y + 1.5, 0.12 + 0.95 * 0.95);
  const k = stand.unit * 0.95;
  const width = PEER_CONSOLE.width * k;
  const height = PEER_CONSOLE.height * k;
  const left = stand.x + slide - width / 2;
  const top = stand.y - height / 2;
  const art = picture("console-far");
  if (ready(art.image)) {
    ctx.globalAlpha = 1 - 0.45 * (1 - board.on);
    ctx.drawImage(art.image, left, top, width, height);
    ctx.globalAlpha = 1;
  }
  if (board.plugged > 0.9) {
    const { x, y, w, h } = PEER_CONSOLE.screen;
    const face = dotsOn(
      ctx,
      left + x * width,
      top + y * height,
      (w * width) / 32,
      (h * height) / 22,
    );
    drawFace(face, warmth > 0.4 ? "work" : "rest", still ? 0 : now / 1000 + 2, 0, still);
  }
  // Its cable, from its console to a socket at our mat's edge.
  const socket = { x: 7.45, y: shape ? -0.35 : 0.6 };
  const away = (1 - board.slid) * 6;
  const from = { x: at.x - 1.05 + away, y: at.y + 1.35, z: 0.5 };
  const to = {
    x: mix(at.x - 1.7 + away, socket.x + 0.12, board.plugged),
    y: mix(at.y + 0.2, socket.y, board.plugged),
    z: 0.25,
  };
  ctx.lineCap = "round";
  for (const [thick, color] of [
    [9, "#1a1216"],
    [5.5, "#35b8a5"],
  ] as const) {
    ctx.strokeStyle = color;
    ctx.lineWidth = thick;
    ctx.beginPath();
    for (let i = 0; i <= 20; i++) {
      const u = i / 20;
      const sag = Math.sin(u * Math.PI);
      const p = see(
        mix(from.x, to.x, u) - sag * 0.12,
        mix(from.y, to.y, u),
        mix(from.z, to.z, u) * (1 - sag * 0.75) + 0.05,
      );
      if (i) ctx.lineTo(p.x, p.y);
      else ctx.moveTo(p.x, p.y);
    }
    ctx.stroke();
  }
  const plug = see(to.x, to.y, to.z);
  ctx.fillStyle = "#e8dccb";
  ctx.beginPath();
  ctx.roundRect(plug.x - 12, plug.y - 9, 22, 18, 4);
  ctx.fill();
  if (board.plugged > 0.9) {
    const light = see(socket.x, socket.y, 0.3);
    glow(ctx, light.x, light.y, 42, "#5fd6b0", 0.7 * board.plugged);
  }
}

/** Raised between two cartridges, over what lies on the table, its head at the edge of the one it points to. */
function drawArrow(ctx: CanvasRenderingContext2D, { kind, from, to }: ArrowFrame) {
  if (from.flying || to.flying) return;
  const reach = Math.hypot(to.x - from.x, to.y - from.y);
  if (reach < 1) return;
  const start = { x: from.x, y: from.y - from.unit * ARROW_EDGE };
  const end = { x: to.x, y: to.y - to.unit * ARROW_EDGE };
  const bend = { x: (start.x + end.x) / 2, y: Math.min(start.y, end.y) - 18 - reach * 0.16 };
  const angle = Math.atan2(end.y - bend.y, end.x - bend.x);
  const corner = (turn: number) => ({
    x: end.x - Math.cos(angle + turn) * 11,
    y: end.y - Math.sin(angle + turn) * 11,
  });
  const [a, b] = [corner(0.45), corner(-0.45)];
  ctx.globalAlpha = Math.min(from.alpha, to.alpha);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  // A dark edge first, so it reads over a cartridge as well as over the mat.
  for (const [width, color] of [
    [5, MAT_SHADE],
    [2, kind === "review" ? LIGHT.checking : LIGHT.resting],
  ] as const) {
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(start.x, start.y);
    ctx.quadraticCurveTo(bend.x, bend.y, end.x, end.y);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(end.x, end.y);
    ctx.lineTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

/** Clears both layers and paints the table. Alone, there is nothing but the GM's own console. */
export function paintTable(
  near: Layer,
  far: Layer,
  box: CanvasBox,
  stage: CartridgeTable,
  now: number,
  still: boolean,
): void {
  const table = stage.shown();
  near.ctx.clearRect(0, 0, box.width, box.height);
  far.ctx.clearRect(0, 0, box.width, box.height);
  if (stage.alone) return;
  const middle = stage.middle();
  const fontFamily = getComputedStyle(near.canvas).fontFamily;
  for (const { ctx } of [near, far]) {
    ctx.save();
    ctx.translate(middle.x, middle.y);
  }
  const back = far.ctx;
  lay(back, "table-rest", 0, 0, 1);
  lay(back, "table-work", 0, 0, table.warmth * table.warmth * (3 - 2 * table.warmth));
  for (const board of [...table.boards].sort((a, b) => boardAt(b.index).y - boardAt(a.index).y))
    drawBoard(back, board, table.warmth, now, still);
  const front = near.ctx;
  for (const light of table.lights) {
    glow(front, light.x, light.y, 20, LIGHT[light.look], 0.65 * light.alpha);
    front.fillStyle = LIGHT[light.look];
    front.globalAlpha = light.alpha;
    front.fillRect(light.x - 5, light.y - 4, 10, 8);
    front.globalAlpha = 1;
  }
  for (const place of BOXES) {
    const spot = SLOT_BOX[place];
    const at = see(spot.x, spot.y - 0.72);
    words(front, jobPlaceName(place), at.x, at.y + 15, `650 16px ${fontFamily}`);
  }
  for (const cart of table.cartridges) drawCartridge(front, cart, now, still);
  for (const arrow of table.arrows) drawArrow(front, arrow);
  for (const { ctx } of [near, far]) ctx.restore();
}

/** What the painted table says of itself, for a journey to read: each cartridge, where it stands and its look. */
export function publishTable(canvas: HTMLCanvasElement, table: CartridgeTable): void {
  const said = table.alone
    ? ""
    : table
        .shown()
        .cartridges.map(
          (cart) => `${cart.id}:${cart.look === "resting" ? "case" : cart.place}:${cart.look}`,
        )
        .sort()
        .join(" ");
  if (canvas.dataset.cartridges !== said) canvas.dataset.cartridges = said;
  // Where each one that has landed stands, px from the scene's middle.
  const at = table
    .shown()
    .cartridges.filter((cart) => !cart.flying)
    .map((cart) => `${cart.id}:${Math.round(cart.x)},${Math.round(cart.y)}`)
    .sort()
    .join(" ");
  if (canvas.dataset.cartridgesAt !== at) canvas.dataset.cartridgesAt = at;
}
