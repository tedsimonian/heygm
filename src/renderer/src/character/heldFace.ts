import type { GmFace } from "@shared/gmFace";
import { characterRequested } from "./requests";

/**
 * A face the welcome page has the GM hold while it is up
 * (`src/renderer/src/app/FirstRunGate.tsx`), with how many dots of the
 * working mouth are lit: during an install the mouth is its bar.
 */
export type HeldFace = { face: GmFace; dots?: number };

let held: HeldFace | null = null;

export function holdFace(next: HeldFace | null): void {
  if (held?.face === next?.face && held?.dots === next?.dots) return;
  held = next;
  characterRequested();
}

export const heldFace = (): HeldFace | null => held;
