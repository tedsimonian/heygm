import { CONSOLE_SHAPE, drawFace, GLASS, type GmFace, glassColor, SCREEN } from "@shared/gmFace";
import { ASKS_INKS, dotsOn, drawLabel, filmInks, LABEL, TICK_INKS } from "./pixels";
import { type JobPlace, PLUSES, shellOf } from "./places";
import type { CartridgeLook } from "./table";

// The two figures of the table, the GM's console and a cartridge, drawn from
// a picture the caller holds, so the home stage (./CartridgeGm.tsx, ./paint.ts)
// and the first-run cards (../stage/cardStage.ts) show the same ones.

/** The console with its face, its top left corner at 0, 0. `t` is in seconds. */
export function drawConsole(
  ctx: CanvasRenderingContext2D,
  art: HTMLImageElement,
  width: number,
  on: { face: GmFace; t: number; look: number; still: boolean },
): void {
  const height = width / CONSOLE_SHAPE;
  ctx.drawImage(art, 0, 0, width, height);
  const x = GLASS.x * width;
  const y = GLASS.y * height;
  const dotWidth = (GLASS.width * width) / SCREEN.columns;
  const dotHeight = (GLASS.height * height) / SCREEN.rows;
  ctx.fillStyle = glassColor(on.face);
  ctx.fillRect(x, y, GLASS.width * width, GLASS.height * height);
  const dots = dotsOn(ctx, x, y, dotWidth, dotHeight);
  drawFace(dots, on.face, on.t, on.look, on.still);
}

/** How many shells the picture holds side by side: one in each family's color, then the plain one. */
export const SHELLS = 5;
/** Each shell's color in the light, for the little screen's second ink. */
const TINT = ["#f0a860", "#86a9ec", "#ee9aa8", "#6fcfa8", "#b9b1bf"] as const;
/** A cartridge's body is this many times as high as it is wide. */
export const BODY_TALL = 1.5;
/** Its picture, with room for its shine and its pins, in widths of the body. */
const PICTURE = { width: 1.7 / 1.5, height: 2.55 / 1.5 } as const;
export const SHELL_ROOM = PICTURE.width;
/** Its little screen, from the middle of its body, in widths of the body. */
const LITTLE_SCREEN = {
  x: -0.59 / 1.5,
  y: -0.87 / 1.5,
  width: 1.18 / 1.5,
  height: 0.64 / 1.5,
} as const;
const percent = (part: number) => `${part * 100}%`;
/** Where one shell and its little screen lie in the picture, for a page that shows them without a canvas. */
export const shellOnPage = (shell: number) => ({
  shell: {
    aspectRatio: PICTURE.width / PICTURE.height,
    backgroundSize: `${percent(SHELLS)} 100%`,
    backgroundPosition: `${percent(shell / (SHELLS - 1))} 0`,
  },
  screen: {
    left: percent(0.5 + LITTLE_SCREEN.x / PICTURE.width),
    top: percent(0.5 + LITTLE_SCREEN.y / PICTURE.height),
    width: percent(LITTLE_SCREEN.width / PICTURE.width),
    height: percent(LITTLE_SCREEN.height / PICTURE.height),
  },
});

const DARK = "#241019";
const CREAM = "#fff1d6";
const NAME_INK = "#2a1a22";
/** The app's own letters, as the canvas names them. */
// i18n-exempt: a font, not words
export const NAME_FACE = "700 100px Onest";

/** What a cartridge says of its job, the same wherever it is drawn. */
export type CartridgeFace = {
  /** The kind of job, or null for finished news that names none. */
  place: JobPlace | null;
  /** The model it runs on, or nothing while no model is known. */
  model: string;
  /** How many of its five plus signs are lit. */
  think: number;
};

/** The name on two lines, broken at a space, or after a hyphen when it has none, where they come closest in length. */
export function twoLines(name: string): string[] {
  const between = /\s/.test(name.trim()) ? " " : "";
  const words = name
    .trim()
    .split(between ? /\s+/ : /(?<=-)(?=.)/)
    .filter(Boolean);
  if (words.length < 2) return words;
  const broken = words
    .slice(1)
    .map((_, at) =>
      [words.slice(0, at + 1), words.slice(at + 1)].map((half) => half.join(between)),
    );
  const longest = (lines: string[]) => Math.max(...lines.map((line) => line.length));
  return broken.reduce((best, lines) => (longest(lines) < longest(best) ? lines : best));
}

function plus(ctx: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  const arm = r * 0.36;
  ctx.fillRect(x - r, y - arm, r * 2, arm * 2);
  ctx.fillRect(x - arm, y - r, arm * 2, r * 2);
}

/** The model's name, as big as its sticker lets it be; a very long one is cut rather than made too small to read. */
function drawName(ctx: CanvasRenderingContext2D, name: string, x: number, y: number, p: number) {
  const lines = twoLines(name);
  if (lines.length === 0) return;
  ctx.font = NAME_FACE;
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = NAME_INK;
  const wide = Math.max(...lines.map((line) => ctx.measureText(line).width)) / 100;
  const room = 1.2 * p;
  const size = Math.max(0.2 * p, Math.min((lines.length > 1 ? 0.43 : 0.5) * p, room / wide));
  ctx.font = NAME_FACE.replace("100px", `${size}px`);
  const step = Math.min(0.43 * p, size * 1.08);
  lines.forEach((line, i) => {
    let said = line;
    while (said.length > 2 && ctx.measureText(said).width > room + 1)
      said = `${said.replace(/\u2026$/, "").slice(0, -1)}\u2026`;
    ctx.fillText(said, x, y + (i - (lines.length - 1) / 2) * step + size * 0.35);
  });
}

/**
 * A cartridge: its shell says the kind of job by color and its little screen
 * by picture, its sticker names the model, and its plus signs say how hard it
 * thinks. The middle of its body is at `x`, `y`; `t` is in seconds.
 */
export function drawShell(
  ctx: CanvasRenderingContext2D,
  shells: HTMLImageElement | null,
  { x, y, width }: { x: number; y: number; width: number },
  on: CartridgeFace & { look: CartridgeLook; t: number },
): void {
  const p = width / 1.5;
  const shell = shellOf(on.place);
  if (shells) {
    const cut = shells.naturalWidth / SHELLS;
    const w = PICTURE.width * width;
    const h = PICTURE.height * width;
    ctx.drawImage(shells, shell * cut, 0, cut, shells.naturalHeight, x - w / 2, y - h / 2, w, h);
  }
  const look = on.place || on.look !== "resting" ? on.look : "finished";
  const tint = TINT[shell] ?? CREAM;
  const [screenX, screenY] = [x + LITTLE_SCREEN.x * width, y + LITTLE_SCREEN.y * width];
  const [screenW, screenH] = [LITTLE_SCREEN.width * width, LITTLE_SCREEN.height * width];
  ctx.fillStyle = look === "finished" ? CREAM : DARK;
  ctx.beginPath();
  ctx.roundRect(screenX, screenY, screenW, screenH, 0.03 * p);
  ctx.fill();
  const dot = (0.6 * p) / LABEL.rows;
  const inks = look === "asking" ? ASKS_INKS : look === "finished" ? TICK_INKS : filmInks(tint);
  const film = dotsOn(ctx, x - (LABEL.columns / 2) * dot, screenY + 0.03 * p, dot, dot, inks);
  drawLabel(film, look, on.place ?? "code", on.t);
  if (look === "checking") {
    // The light of the check goes over it.
    const across = ((Math.sin(on.t * 2.2) + 1) / 2) * (screenW - 0.1 * p);
    ctx.fillStyle = "rgba(255, 241, 214, 0.35)";
    ctx.fillRect(screenX + across, screenY, 0.1 * p, screenH);
  }
  drawName(ctx, on.model, x, y + 0.25 * p, p);
  const signs = y + 0.915 * p;
  const r = 0.105 * p;
  for (let i = 0; i < PLUSES; i++) {
    const signX = x + (i - (PLUSES - 1) / 2) * 0.255 * p;
    if (i < on.think) {
      ctx.fillStyle = "rgba(42, 16, 24, 0.45)";
      plus(ctx, signX, signs + 0.02 * p, r * 1.12);
      ctx.fillStyle = "#fffaf0";
      plus(ctx, signX, signs, r);
    } else {
      ctx.fillStyle = "rgba(42, 16, 24, 0.3)";
      ctx.fillRect(signX - r * 0.36, signs - r * 0.36, r * 0.72, r * 0.72);
    }
  }
}
