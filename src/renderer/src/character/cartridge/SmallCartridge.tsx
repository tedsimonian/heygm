import { useEffect, useRef } from "react";
import { picture, ready, usePictures } from "./art";
import { type CartridgeFace, drawShell } from "./figures";
import { FILM_STILL } from "./pixels";
import type { CartridgeLook } from "./table";

/** A helper's cartridge as the table shows it, held still, `width` px wide with the room round it. */
export function SmallCartridge({
  place,
  look,
  model,
  think,
  width = 28,
}: CartridgeFace & { look: CartridgeLook; width?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const pictures = usePictures();
  const height = width * 1.5;
  // biome-ignore lint/correctness/useExhaustiveDependencies: a picture that arrives is drawn
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const sharp = Math.min(3, Math.max(1, window.devicePixelRatio || 1));
    canvas.width = width * sharp;
    canvas.height = height * sharp;
    ctx.scale(sharp, sharp);
    const { image } = picture("shells");
    drawShell(
      ctx,
      ready(image) ? image : null,
      { x: width / 2, y: height / 2, width: (width * 6) / 7 },
      { place, model, think, look, t: FILM_STILL },
    );
  }, [place, look, model, think, width, height, pictures]);
  return (
    <span aria-hidden="true">
      <canvas ref={ref} style={{ width, height }} />
    </span>
  );
}
