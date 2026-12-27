import { useSyncExternalStore } from "react";
import consoleFar from "./console-far.webp";
import consoleGm from "./console-gm.webp";
import shells from "./shells.webp";
import slotsRest from "./slots-rest.webp";
import slotsWork from "./slots-work.webp";
import socketRest from "./socket-rest.webp";
import socketWork from "./socket-work.webp";
import trayRest from "./tray-rest.webp";
import trayWork from "./tray-work.webp";

// The table's pictures, all drawn for HeyGM in Blender (./README.md).

const FILES = {
  shells,
  "console-gm": consoleGm,
  "console-far": consoleFar,
  "slots-rest": slotsRest,
  "slots-work": slotsWork,
  "tray-rest": trayRest,
  "tray-work": trayWork,
  "socket-rest": socketRest,
  "socket-work": socketWork,
} as const;
export type PictureName = keyof typeof FILES;
export type Picture = { image: HTMLImageElement };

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
  const made = { image };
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
