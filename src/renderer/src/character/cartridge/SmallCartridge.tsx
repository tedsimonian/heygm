import { useEffect, useRef } from "react";
import { picture, ready, usePictures } from "./art";
import { drawShell } from "./figures";
import { FILM_STILL } from "./pixels";
import type { JobPlace } from "./places";
import type { CartridgeLook } from "./table";

/** A helper's cartridge as the table shows it, held still, `width` px wide. */
export function SmallCartridge({
  place,
  look,
  shell,
  width = 30,
}: {
  place: JobPlace;
  look: CartridgeLook;
  shell: number;
  width?: number;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const pictures = usePictures();
  // biome-ignore lint/correctness/useExhaustiveDependencies: a picture that arrives is drawn
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const sharp = Math.min(3, Math.max(1, window.devicePixelRatio || 1));
    const height = width * 1.2;
    canvas.width = width * sharp;
    canvas.height = height * sharp;
    ctx.scale(sharp, sharp);
    const { image } = picture("shells");
    // The picture keeps empty room round the shell, which the canvas leaves out.
    drawShell(
      ctx,
      ready(image) ? image : null,
      { x: width / 2, y: height / 2, width: width * 1.6, height: height * 1.6 },
      { shell, look, place, t: FILM_STILL },
    );
  }, [place, look, shell, width, pictures]);
  return (
    <span aria-hidden="true">
      <canvas ref={ref} style={{ width, height: width * 1.2 }} />
    </span>
  );
}
