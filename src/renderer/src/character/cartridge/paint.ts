import { drawFace } from "@shared/gmFace";
import { formatNumber } from "@shared/i18n/format";
import * as m from "@shared/i18n/messages.generated";
import type { WorkFamily } from "@shared/workAreas";
import type { CanvasBox, Layer } from "../studio/studioCanvas";
import { picture, ready } from "./art";
import { drawArriving, drawTable } from "./board";
import { clamp01, see } from "./camera";
import { dimmed } from "./dimmed";
import { BODY_TALL, type CartridgeFace, drawShell, NAME_FACE, SHELL_ROOM, SHELLS } from "./figures";
import { CASE_SIZE, caseStand } from "./layout";
import { dotsOn, FILM_STILL } from "./pixels";
import type { JobPlace } from "./places";
import {
  type ArrowFrame,
  type BoardFrame,
  CASE_DEEP,
  type CartridgeFrame,
  type CartridgeLook,
  type CartridgeTable,
  type TableFrame,
} from "./table";
import { awayOf, drawBeads, drawCable, drawCircuitLight } from "./wires";

// One frame of the table (./table.ts) on the studio's two canvases: the mats
// and the other computers behind the GM's console, the cartridges in front.

/** The light for what a cartridge is doing, on the always-dark mat in every theme. */
const LIGHT: Readonly<Record<CartridgeLook, string>> = {
  working: "#ffe9c4",
  waiting: "#ffe9c4",
  checking: "#ffe9c4",
  asking: "#ffc83d",
  resting: "#c0b8c8",
  finished: "#ffffff",
};
/** How strong that light is: one that needs the person stands out. */
const GLOW: Readonly<Record<CartridgeLook, number>> = {
  working: 0.26,
  waiting: 0.14,
  checking: 0.26,
  asking: 0.5,
  resting: 0,
  finished: 0.26,
};
const MAT_SHADE = "#241f29";
const LAMP = "#ffd766";
/** From a cartridge's middle up to where an arrow meets it, in widths of its body. */
const ARROW_EDGE = 0.75;
/** How big another computer's console stands on its mat. */
const PEER_SIZE = 0.95;
const PEER_CONSOLE = { width: 4.8, height: 3, screen: { x: 0.36, y: 0.3392, w: 0.28, h: 0.3113 } };

export function jobPlaceName(place: JobPlace): string {
  return {
    design: m.studioPlaceDesign,
    ui: m.studioPlaceUi,
    animation: m.studioPlaceAnimation,
    release: m.studioPlaceRelease,
    art: m.studioPlaceArt,
    story: m.studioPlaceStory,
    levels: m.studioPlaceLevels,
    sound: m.studioPlaceSound,
    code: m.studioPlaceCode,
    tests: m.studioPlaceTests,
  }[place]();
}

/** A family of work, as All work names it; art and sound share their one area's word. */
export function familyName(family: WorkFamily): string {
  return {
    design: m.studioFamilyDesign,
    sound: m.studioPlaceSound,
    art: m.studioPlaceArt,
    build: m.studioFamilyBuild,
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

/** The cartridges of a computer that is off stand still, so each kind is drawn once and kept. */
const offShells = new Map<string, HTMLCanvasElement>();
const OFF_KEPT = 60;

function offShell(shells: HTMLImageElement, { place, model, think }: CartridgeFace) {
  const key = JSON.stringify([place, model, think]);
  const known = offShells.get(key);
  if (known) return dimmed(known, 1);
  const made = document.createElement("canvas");
  made.width = shells.naturalWidth / SHELLS;
  made.height = shells.naturalHeight;
  const ctx = made.getContext("2d");
  if (ctx)
    drawShell(
      ctx,
      shells,
      { x: made.width / 2, y: made.height / 2, width: made.width / SHELL_ROOM },
      { place, model, think, look: "resting", t: FILM_STILL },
    );
  if (offShells.size >= OFF_KEPT) offShells.clear();
  offShells.set(key, made);
  return dimmed(made, 1);
}

/** Draws only what of it stands over `mouth`. */
function over(
  ctx: CanvasRenderingContext2D,
  x: number,
  mouth: number,
  w: number,
  draw: () => void,
) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x - w, mouth - w * 6, w * 2, w * 6);
  ctx.clip();
  draw();
  ctx.restore();
}

function drawCartridge(
  ctx: CanvasRenderingContext2D,
  cart: CartridgeFrame,
  now: number,
  still: boolean,
) {
  const look = cart.dark ? "resting" : cart.look;
  const resting = look === "resting";
  const width = cart.unit;
  // It gives a little as it clicks into its place.
  const press =
    !cart.flying && cart.settledFor < 0.22 ? Math.sin((cart.settledFor / 0.22) * Math.PI) * 5 : 0;
  const { x } = cart;
  const y = cart.y + press;
  if (cart.flying) {
    const under = see(cart.flying.x, cart.flying.y - 0.05, 0.12);
    ctx.globalAlpha = 0.3 * cart.alpha;
    ctx.fillStyle = "#000";
    ctx.beginPath();
    ctx.ellipse(under.x, under.y, width * 0.5, width * 0.3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  if (!resting) glow(ctx, x, y, width * 1.15, LIGHT[look], GLOW[look] * cart.alpha);
  const shells = picture("shells").image;
  const paint = () => {
    ctx.globalAlpha = cart.alpha;
    if (cart.dark && ready(shells)) {
      const off = offShell(shells, cart);
      const w = width * SHELL_ROOM;
      const h = (w * shells.naturalHeight * SHELLS) / shells.naturalWidth;
      ctx.drawImage(off, x - w / 2, y - h / 2, w, h);
    } else
      drawShell(
        ctx,
        ready(shells) ? shells : null,
        { x, y, width },
        {
          place: cart.place,
          model: cart.model,
          think: cart.think,
          look,
          t: still || cart.dark ? FILM_STILL : now / 1000 + cart.seed * 7,
        },
      );
    ctx.globalAlpha = 1;
  };
  if (cart.mouth === null) paint();
  else over(ctx, x, cart.mouth, width, paint);
  if (cart.flying || cart.mouth === null) return;
  // The lamps on its slot's front: a step behind it each.
  if (!resting && look !== "finished") {
    for (let i = 0; i < cart.lamps; i++) {
      const lampX = cart.x + (i - (cart.lamps - 1) / 2) * 10;
      const fresh = !still && i === cart.lamps - 1 ? 1 - clamp01(cart.lampFor / 0.5) : 0;
      const row = cart.mouth + 9;
      glow(ctx, lampX, row, 9 + 16 * fresh, LAMP, 0.7 * cart.alpha);
      ctx.fillStyle = LAMP;
      ctx.globalAlpha = cart.alpha;
      ctx.fillRect(lampX - 2.6, row - 2.4, 5.2, 4.8);
      ctx.globalAlpha = 1;
    }
  }
  if (!still && cart.settledFor < 0.45) {
    const u = cart.settledFor / 0.45;
    ctx.globalAlpha = 1 - u;
    ctx.strokeStyle = "#ffe9b0";
    ctx.lineWidth = 3;
    ctx.beginPath();
    const r = width * (0.4 + u * 0.8);
    ctx.ellipse(cart.x, cart.mouth, r, r * 0.5, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
}

/** The case's picture: how many steps of its lid it holds, its size in world units and how high its middle stands. */
const CASE_PICTURE = { steps: 6, width: 4.2, height: 4, middle: 0.5 } as const;
/** The tick on its shut lid, in dots. */
const TICK = [0, 1, 2, 3, 2, 1, 0, -1, -2] as const;

/** The case for finished work, while it is there: shut with its count on the lid, or open with the last ones in it. */
function drawCase(ctx: CanvasRenderingContext2D, table: TableFrame) {
  const [x = 0, y = 0] = table.plan.get("case") ?? [];
  const middle = see(x, y, CASE_PICTURE.middle);
  const art = picture("case").image;
  const { on, lid, count, held } = table.case;
  if (on <= 0) return;
  ctx.globalAlpha = on;
  const step = Math.round(lid * (CASE_PICTURE.steps - 1));
  const width = CASE_PICTURE.width * CASE_SIZE * middle.unit;
  const height = (width * CASE_PICTURE.height) / CASE_PICTURE.width;
  if (ready(art)) {
    const cut = art.naturalWidth / CASE_PICTURE.steps;
    ctx.drawImage(
      art,
      step * cut,
      0,
      cut,
      art.naturalHeight,
      middle.x - width / 2,
      middle.y - height / 2,
      width,
      height,
    );
  }
  const shells = picture("shells").image;
  if (step >= CASE_PICTURE.steps - 2)
    for (const { face, seat } of [...held].sort((a, b) => a.seat - b.seat)) {
      const stand = caseStand(table.plan, seat);
      const foam = see(stand.x, stand.y, stand.z);
      const wide = foam.unit * stand.k;
      over(ctx, foam.x, foam.y, wide, () =>
        drawShell(
          ctx,
          ready(shells) ? shells : null,
          { x: foam.x, y: foam.y - (BODY_TALL / 2 - CASE_DEEP) * wide, width: wide },
          { ...face, look: "resting", t: FILM_STILL },
        ),
      );
    }
  if (step > 0 || count === 0) return;
  const said = formatNumber(count);
  const size = 0.13 * width;
  const dot = 0.0115 * width;
  ctx.fillStyle = "#fff1d6";
  ctx.font = NAME_FACE.replace("100px", `${size}px`);
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  const wide = ctx.measureText(said).width;
  const left = middle.x - (wide + 13 * dot) / 2;
  const top = middle.y - 0.02 * width;
  for (const [i, down] of TICK.entries())
    ctx.fillRect(left + i * dot, top + (down - 1.6) * dot, dot * 1.4, dot * 2.4);
  ctx.fillText(said, left + 13 * dot, top + 0.006 * width);
}

/** Another computer's console on its mat, its face showing what goes on there. */
function drawPeerConsole(
  ctx: CanvasRenderingContext2D,
  board: BoardFrame,
  { plan }: TableFrame,
  now: number,
  still: boolean,
) {
  if (board.slid <= 0) return;
  const [x = 0, y = 0] = plan.get(`foot:${board.id}`) ?? [];
  const [awayX, awayY] = awayOf(board);
  const stand = see(x + awayX, y + awayY, 0.95 * PEER_SIZE);
  const k = stand.unit * PEER_SIZE;
  const width = PEER_CONSOLE.width * k;
  const height = PEER_CONSOLE.height * k;
  const left = stand.x - width / 2;
  const top = stand.y - height / 2;
  const art = picture("console-far");
  if (ready(art.image)) {
    ctx.globalAlpha = board.slid;
    ctx.drawImage(dimmed(art.image, 1 - board.on), left, top, width, height);
    ctx.globalAlpha = 1;
  }
  if (board.plugged <= 0.9 || board.on < 0.5) return;
  const { screen } = PEER_CONSOLE;
  const face = dotsOn(
    ctx,
    left + screen.x * width,
    top + screen.y * height,
    (screen.w * width) / 32,
    (screen.h * height) / 22,
  );
  const shows = board.asks ? "ask" : board.working > 0 ? "work" : "rest";
  drawFace(face, shows, still ? 0 : now / 1000 + 2 + board.port, 0, still);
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
  for (const { ctx } of [near, far]) {
    ctx.save();
    ctx.translate(middle.x, middle.y);
  }
  // The table's parts are placed from the world's middle, the studio from the scene's.
  far.ctx.translate(0, -table.lift);
  drawTable(far, table);
  drawArriving(far.ctx, table);
  for (const board of table.boards) drawCircuitLight(far.ctx, table.plan, board, now, still);
  // From the back to the front, and a cable behind the console it leaves in front of the table.
  for (const board of [...table.boards].sort((a, b) => backOf(table, b) - backOf(table, a))) {
    if (board.side === "front") drawCable(far.ctx, table.plan, board);
    drawPeerConsole(far.ctx, board, table, now, still);
    if (board.side !== "front") drawCable(far.ctx, table.plan, board);
  }
  const front = near.ctx;
  // The case stands in its row: what is behind it is drawn first, what is nearer over it.
  const caseY = table.plan.get("case")?.[1] ?? 0;
  const behind = table.cartridges.filter(({ order }) => order > caseY);
  for (const cart of behind) drawCartridge(front, cart, now, still);
  front.save();
  front.translate(0, -table.lift);
  drawCase(front, table);
  front.restore();
  for (const cart of table.cartridges.slice(behind.length)) drawCartridge(front, cart, now, still);
  for (const arrow of table.arrows) drawArrow(front, arrow);
  front.translate(0, -table.lift);
  drawBeads(front, table.plan, table.boards, table.beads);
  for (const { ctx } of [near, far]) ctx.restore();
}

/** What the painted table says of itself, for a journey to read: each cartridge, where it stands and its look. */
export function publishTable(canvas: HTMLCanvasElement, table: CartridgeTable): void {
  const said = table.alone
    ? ""
    : table
        .shown()
        .cartridges.map(
          (cart) => `${cart.id}:${cart.look === "resting" ? "tray" : cart.place}:${cart.look}`,
        )
        .sort()
        .join(" ");
  if (canvas.dataset.cartridges !== said) canvas.dataset.cartridges = said;
  // How many pieces the case holds, and whether it is away, open or shut.
  const { on, lid, count } = table.shown().case;
  const stored = table.alone ? "" : `${count}:${on <= 0 ? "away" : lid > 0.5 ? "open" : "shut"}`;
  if (canvas.dataset.case !== stored) canvas.dataset.case = stored;
  // Where each one that has landed stands, px from the scene's middle.
  const at = table
    .shown()
    .cartridges.filter((cart) => !cart.flying)
    .map((cart) => `${cart.id}:${Math.round(cart.x)},${Math.round(cart.y)}`)
    .sort()
    .join(" ");
  if (canvas.dataset.cartridgesAt !== at) canvas.dataset.cartridgesAt = at;
  // How many each place holds past those it shows.
  const piled = table.alone
    ? ""
    : [...table.shown().piles].map(([place, more]) => `${place}:${more}`).join(" ");
  if (canvas.dataset.piled !== piled) canvas.dataset.piled = piled;
  // Each other computer: its side of the table, and whether it is arriving, dark, a console or a board.
  const computers = table
    .shown()
    .boards.map(({ id, side, closed, slid, on }) => {
      const shows = slid < 1 ? "arriving" : on < 0.5 ? "dark" : closed ? "console" : "board";
      return `${id}:${side}:${shows}`;
    })
    .sort()
    .join(" ");
  if (canvas.dataset.computers !== computers) canvas.dataset.computers = computers;
}
