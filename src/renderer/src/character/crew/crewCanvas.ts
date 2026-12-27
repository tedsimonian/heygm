// The crew's two canvases (./CrewStage.tsx), one behind the GM and one in
// front: their size and their backing pixels.

export type Layer = { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D };
/** A crew canvas's size, CSS px, around the scene's middle. */
export type CanvasBox = { width: number; height: number };

export function layerOf(canvas: HTMLCanvasElement | null, box: CanvasBox): Layer | null {
  if (!canvas) return null;
  const dpr = window.devicePixelRatio || 1;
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
