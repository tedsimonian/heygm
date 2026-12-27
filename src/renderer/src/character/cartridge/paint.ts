import * as m from "@shared/i18n/messages.generated";
import { WORK_AREA_IDS, WORK_FAMILIES, type WorkFamily } from "@shared/workAreas";
import type { CanvasBox, Layer } from "../crew/crewCanvas";
import { picture, ready } from "./art";
import { drawTable, FAMILY } from "./board";
import { clamp01, see } from "./camera";
import { drawShell } from "./figures";
import { dotsOn, drawFace, FILM_STILL } from "./pixels";
import type { JobPlace } from "./places";
import type {
  ArrowFrame,
  BoardFrame,
  CartridgeFrame,
  CartridgeLook,
  CartridgeTable,
  TableFrame,
} from "./table";
import { peerAway } from "./table";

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
/** How big another computer's console stands on its mat. */
const PEER_SIZE = 0.95;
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

/** The heading over a family's areas; art and sound share their one area's word. */
function familyName(family: WorkFamily): string {
  return {
    design: m.crewFamilyDesign,
    sound: m.crewPlaceSound,
    art: m.crewPlaceArt,
    build: m.crewFamilyBuild,
  }[family]();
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

function words(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  font: string,
  { color = WORDS, from = "center" }: { color?: string; from?: "center" | "left" } = {},
) {
  ctx.font = font;
  ctx.textAlign = from;
  ctx.lineWidth = 5;
  ctx.lineJoin = "round";
  ctx.strokeStyle = MAT_SHADE;
  ctx.strokeText(text, x, y);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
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

/** Another computer's console at the back of its mat, and its cable to our table's socket. */
function drawPeer(
  ctx: CanvasRenderingContext2D,
  board: BoardFrame,
  { plan, warmth }: TableFrame,
  now: number,
  still: boolean,
) {
  const [x = 0, , back = 0] = plan.get(`board:${board.id}`) ?? [];
  const [half = 0] = plan.get("mat") ?? [];
  const [line = 0] = plan.get("line") ?? [];
  const slide = board.side * peerAway(board);
  const stand = see(x, back - 0.75, 0.95 * PEER_SIZE);
  const k = stand.unit * PEER_SIZE;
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
  // Its cable, from its console to the nearest socket at our table's edge.
  const socket = { x: board.side * (half - 0.1), y: Math.sign(back - 0.75) * line };
  const away = board.side * (1 - board.slid) * 6;
  const from = { x: x - board.side * 1.05 + away, y: back - 0.95, z: 0.4 };
  const to = {
    x: mix(from.x - board.side * 0.7, socket.x, board.plugged),
    y: mix(from.y - 0.6, socket.y, board.plugged),
    z: 0.2,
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
        mix(from.x, to.x, u),
        mix(from.y, to.y, u) - sag * 0.3,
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
  ctx.roundRect(plug.x - 11, plug.y - 9, 22, 18, 4);
  ctx.fill();
  if (board.plugged > 0.9)
    glow(ctx, plug.x - board.side * 20, plug.y, 42, "#5fd6b0", 0.7 * board.plugged);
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

const backOf = ({ plan }: TableFrame, { id }: BoardFrame) => plan.get(`board:${id}`)?.[2] ?? 0;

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
  // The table's parts are placed from the world's middle, the crew from the scene's.
  far.ctx.translate(0, -table.lift);
  drawTable(far, table);
  for (const board of [...table.boards].sort((a, b) => backOf(table, b) - backOf(table, a)))
    drawPeer(far.ctx, board, table, now, still);
  const front = near.ctx;
  for (const light of table.lights) {
    glow(front, light.x, light.y, 20, LIGHT[light.look], 0.65 * light.alpha);
    front.fillStyle = LIGHT[light.look];
    front.globalAlpha = light.alpha;
    front.fillRect(light.x - 5, light.y - 4, 10, 8);
    front.globalAlpha = 1;
  }
  for (const family of WORK_FAMILIES) {
    const [left = 0, , , near = 0] = table.plan.get(`family:${family}`) ?? [];
    const at = see(left + 0.3, near);
    words(front, familyName(family), at.x, at.y - table.lift + 5, `700 16px ${fontFamily}`, {
      color: FAMILY[family],
      from: "left",
    });
  }
  for (const place of WORK_AREA_IDS) {
    const [x = 0, y = 0] = table.plan.get(`name:${place}`) ?? [];
    const at = see(x, y);
    words(front, jobPlaceName(place), at.x, at.y - table.lift + 6, `650 17px ${fontFamily}`);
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
