import { dotsOn, drawFace, drawLabel, type GmFace, LABEL, SCREEN } from "./pixels";
import type { JobPlace } from "./places";
import type { CartridgeLook } from "./table";

// The two figures of the table, the GM's console and a cartridge, drawn from
// a picture the caller holds, so the home stage (./CartridgeGm.tsx, ./paint.ts)
// and the first-run cards (../stage/cardStage.ts) show the same ones.

/** The console's picture is this many times as wide as it is high. */
export const CONSOLE_SHAPE = 4.8 / 3;
/** The screen's place in the console's picture. */
const GLASS = { x: 0.2733, y: 0.2397, width: 0.4534, height: 0.5039 } as const;
export const MAX_STARS = 8;

/** The console with its face, its top left corner at 0, 0. `t` is in seconds. */
export function drawConsole(
  ctx: CanvasRenderingContext2D,
  art: HTMLImageElement,
  width: number,
  on: { face: GmFace; t: number; look: number; stars: number; still: boolean },
): void {
  const height = width / CONSOLE_SHAPE;
  ctx.drawImage(art, 0, 0, width, height);
  const x = GLASS.x * width;
  const y = GLASS.y * height;
  const dotWidth = (GLASS.width * width) / SCREEN.columns;
  const dotHeight = (GLASS.height * height) / SCREEN.rows;
  ctx.fillStyle = on.face === "work" ? "#3a1420" : "#241019";
  ctx.fillRect(x, y, GLASS.width * width, GLASS.height * height);
  const dots = dotsOn(ctx, x, y, dotWidth, dotHeight);
  drawFace(dots, on.face, on.t, on.look, on.still);
  // One star for each cartridge that came home finished.
  for (let i = 0; i < on.stars; i++) {
    dots(2.6 + i * 3.4, 19, 1, 3, "yellow");
    dots(1.6 + i * 3.4, 20, 3, 1, "yellow");
  }
}

/** How many shells the picture holds side by side, each in its own color. */
export const SHELLS = 4;
/** Where a cartridge's label lies in its picture. */
const SHELL_LABEL = { x: 0.2444, y: 0.412, width: 0.5056, height: 0.3056 } as const;

/** A cartridge with its film, its middle at `x`, `y`. `t` is in seconds. */
export function drawShell(
  ctx: CanvasRenderingContext2D,
  shells: HTMLImageElement | null,
  at: { x: number; y: number; width: number; height: number },
  on: { shell: number; look: CartridgeLook; place: JobPlace; t: number },
): void {
  const { x, y, width, height } = at;
  if (shells) {
    const w = shells.naturalWidth / SHELLS;
    ctx.drawImage(
      shells,
      on.shell * w,
      0,
      w,
      shells.naturalHeight,
      x - width / 2,
      y - height / 2,
      width,
      height,
    );
  }
  const labelX = x + (SHELL_LABEL.x - 0.5) * width;
  const labelY = y + (SHELL_LABEL.y - 0.5) * height;
  const labelW = SHELL_LABEL.width * width;
  const labelH = SHELL_LABEL.height * height;
  ctx.fillStyle = "#241019";
  ctx.fillRect(labelX, labelY, labelW, labelH);
  // One dot of dark is kept round the film.
  const dotW = labelW / (LABEL.columns + 2);
  const dotH = labelH / (LABEL.rows + 3);
  drawLabel(dotsOn(ctx, labelX + dotW, labelY + dotH, dotW, dotH), on.look, on.place, on.t);
}
