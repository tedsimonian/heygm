import { useSyncExternalStore } from "react";
import { NAME_FACE } from "../figures";
import caseLid from "./case.webp";
import consoleFar from "./console-far.webp";
import consoleGm from "./console-gm.webp";
import shells from "./shells.webp";
import slotsRest from "./slots-rest.webp";
import slotsWork from "./slots-work.webp";
import trayRest from "./tray-rest.webp";
import trayWork from "./tray-work.webp";

// The table's pictures, all drawn for HeyGM in Blender (./README.md).

const FILES = {
  case: caseLid,
  shells,
  "console-gm": consoleGm,
  "console-far": consoleFar,
  "slots-rest": slotsRest,
  "slots-work": slotsWork,
  "tray-rest": trayRest,
  "tray-work": trayWork,
} as const;
export type PictureName = keyof typeof FILES;
export type Picture = { image: HTMLImageElement };

const loaded = new Map<PictureName, Picture>();
let arrived = 0;
const listeners = new Set<() => void>();

function came(): void {
  arrived += 1;
  for (const listener of listeners) listener();
}

export function picture(name: PictureName): Picture {
  const known = loaded.get(name);
  if (known) return known;
  const image = new Image();
  image.addEventListener("load", came);
  image.src = FILES[name];
  const made = { image };
  loaded.set(name, made);
  return made;
}

// The model's name is written on a cartridge in the app's own letters.
if (typeof document !== "undefined")
  void document.fonts?.load(NAME_FACE).then(came, () => undefined);

export const ready = (image: HTMLImageElement): boolean => image.complete && image.naturalWidth > 0;

/** How many pictures, and the letters with them, have arrived: a still frame has no next one to show a new one in, so it is drawn again. */
export function usePictures(): number {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => arrived,
  );
}
