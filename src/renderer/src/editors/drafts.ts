import type { EditorEdit } from "@shared/editors/data";
import { useSyncExternalStore } from "react";

/**
 * What the person changed on an editor and has not saved yet (docs/game-editors.md,
 * "Saving"). It waits here, on this computer, so leaving the editor or closing
 * the window loses nothing.
 */

const PREFIX = "heygm.editorDraft.";
const heard = new Set<() => void>();
const held = new Map<string, EditorEdit[]>();
/** The editors with something unsaved, as one text, so a reader sees when it changes. */
let names = "";

function storage(): Storage | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

const isEdit = (one: unknown): one is EditorEdit =>
  typeof one === "object" && one !== null && Array.isArray((one as Partial<EditorEdit>).at);

/** Reads what the last window left, once. */
function start(): void {
  const kept = storage();
  if (!kept || held.size > 0) return;
  for (const name of Object.keys(kept).filter((one) => one.startsWith(PREFIX)))
    try {
      const edits: unknown = JSON.parse(kept.getItem(name) ?? "");
      if (Array.isArray(edits) && edits.length > 0 && edits.every(isEdit))
        held.set(name.slice(PREFIX.length), edits);
    } catch {
      kept.removeItem(name);
    }
  names = [...held.keys()].join("\n");
}
start();

export const draftOf = (key: string): EditorEdit[] => held.get(key) ?? [];

export function keepDraft(key: string, edits: EditorEdit[]): void {
  if (edits.length === 0 && !held.has(key)) return;
  if (edits.length > 0) held.set(key, edits);
  else held.delete(key);
  try {
    if (edits.length > 0) storage()?.setItem(PREFIX + key, JSON.stringify(edits));
    else storage()?.removeItem(PREFIX + key);
  } catch {
    // A full store: the draft still waits while this window is open.
  }
  names = [...held.keys()].join("\n");
  for (const tell of heard) tell();
}

/** The keys of the editors that hold something unsaved. */
export function useDrafts(): ReadonlySet<string> {
  const now = useSyncExternalStore(
    (tell) => {
      heard.add(tell);
      return () => heard.delete(tell);
    },
    () => names,
  );
  return new Set(now.split("\n").filter(Boolean));
}
