/// <reference types="electron-vite/node" />
import { readFile } from "node:fs/promises";
import { CONSOLE_SHAPE, GLASS, type GmFace, gmFaceDots, SCREEN } from "@shared/gmFace";
import gm from "../renderer/src/character/cartridge/art/console-gm.webp?asset";

/** The face's dots as the inside of `#face`. */
export const gmFaceSvg = (face: GmFace, lit?: number): string =>
  gmFaceDots(face, lit)
    .map(
      ({ x, y, width, height, fill }) =>
        `<rect x="${x}" y="${y}" width="${width}" height="${height}" fill="${fill}"/>`,
    )
    .join("");

/** The GM as the home stage draws it, for a window that opens before the app does; `#face` holds the dots. */
export async function gmPicture(width: number, face: GmFace, lit?: number): Promise<string> {
  const art = `data:image/webp;base64,${await readFile(gm, "base64")}`;
  const height = Math.round(width / CONSOLE_SHAPE);
  return `<div class="gm" aria-hidden="true"><img src="${art}" width="${width}" height="${height}" alt=""><svg id="face" viewBox="0 0 ${SCREEN.columns} ${SCREEN.rows}" preserveAspectRatio="none" shape-rendering="crispEdges" style="left:${GLASS.x * 100}%;top:${GLASS.y * 100}%;width:${GLASS.width * 100}%;height:${GLASS.height * 100}%">${gmFaceSvg(face, lit)}</svg></div>`;
}
