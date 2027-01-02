// The studio's two canvases (./StudioStage.tsx), one behind the GM and one in
// front: their size and their backing pixels.

/** How near the view comes: twice the size the board is drawn for. */
export const CLOSEST = 2;

export type Layer = { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D };
/** A studio canvas's size, CSS px, around the scene's middle. */
export type CanvasBox = { width: number; height: number };

/** The pictures hold this many pixels to a scene px, so more would add nothing. */
const FINEST = 2.5;
/** The most pixels one canvas may take. */
const MOST_PIXELS = 16_000_000;

/** Backing pixels to a scene px: the screen's own, and once the view is closer than full size, more. */
function sharpness({ width, height }: CanvasBox, scale: number): number {
  const dpr = window.devicePixelRatio || 1;
  if (scale <= 1) return dpr;
  const room = Math.sqrt(MOST_PIXELS / (width * height));
  return Math.max(dpr, Math.min(FINEST, dpr * CLOSEST, room));
}

export function layerOf(
  canvas: HTMLCanvasElement | null,
  box: CanvasBox,
  scale: number,
): Layer | null {
  if (!canvas) return null;
  const dpr = sharpness(box, scale);
  const w = Math.round(box.width * dpr);
  const h = Math.round(box.height * dpr);
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { canvas, ctx };
}
