import { useSyncExternalStore } from "react";
import consoleFar from "./console-far.webp";
import consoleGm from "./console-gm.webp";
import matFar from "./mat-far.webp";
import matNear from "./mat-near.webp";
import places from "./places.json";
import shells from "./shells.webp";
import tableRest from "./table-rest.webp";
import tableWork from "./table-work.webp";

// The table's pictures, all drawn for HeyGM in Blender (./README.md). A
// picture laid over the whole table carries where it was cut from, in the
// camera's 1440 px width (../camera.ts).

const FILES = {
  shells,
  "console-gm": consoleGm,
  "console-far": consoleFar,
  "table-rest": tableRest,
  "table-work": tableWork,
  "mat-far": matFar,
  "mat-near": matNear,
} as const;
export type PictureName = keyof typeof FILES;
export type Picture = {
  image: HTMLImageElement;
  x: number;
  y: number;
  width: number;
  height: number;
};

const PLACES: Partial<Record<PictureName, readonly number[]>> = places;
const loaded = new Map<PictureName, Picture>();
let arrived = 0;
const listeners = new Set<() => void>();

export function picture(name: PictureName): Picture {
  const known = loaded.get(name);
  if (known) return known;
  const image = new Image();
  image.addEventListener("load", () => {
    arrived += 1;
    for (const listener of listeners) listener();
  });
  image.src = FILES[name];
  const [x = 0, y = 0, width = 0, height = 0] = PLACES[name] ?? [];
  const made = { image, x, y, width, height };
  loaded.set(name, made);
  return made;
}

export const ready = (image: HTMLImageElement): boolean => image.complete && image.naturalWidth > 0;

/** How many pictures have arrived: a still frame has no next one to show a new one in, so it is drawn again. */
export function usePictures(): number {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => arrived,
  );
}
