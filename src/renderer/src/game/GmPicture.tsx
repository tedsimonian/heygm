import { useEffect, useRef } from "react";
import { picture, ready, usePictures } from "../character/cartridge/art";
import { CONSOLE_SHAPE, drawConsole } from "../character/cartridge/figures";
import type { GmFace } from "../character/cartridge/pixels";

/** The GM's console with one face, standing still. */
export function GmPicture({ face, small = false }: { face: GmFace; small?: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const arrived = usePictures();
  // biome-ignore lint/correctness/useExhaustiveDependencies: `arrived` says that the picture is here now.
  useEffect(() => {
    const el = canvas.current;
    const context = el?.getContext("2d");
    if (!el || !context) return;
    const draw = () => {
      const { image } = picture("console-gm");
      const width = el.clientWidth;
      if (!ready(image) || width === 0) return;
      const scale = window.devicePixelRatio || 1;
      el.width = Math.round(width * scale);
      el.height = Math.round((width / CONSOLE_SHAPE) * scale);
      context.setTransform(scale, 0, 0, scale, 0, 0);
      drawConsole(context, image, width, { face, t: 0, look: 0, stars: 0, still: true });
    };
    draw();
    const sizes = new ResizeObserver(draw);
    sizes.observe(el);
    return () => sizes.disconnect();
  }, [face, arrived]);
  return <canvas ref={canvas} className="fm-game-gm" data-small={small || undefined} />;
}
