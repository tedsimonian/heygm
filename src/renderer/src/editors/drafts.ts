import type { EditorEdit } from "@shared/editors/data";
import { useSyncExternalStore } from "react";

/**
 * What the person changed on an editor and has not saved yet (docs/game-editors.md,
 * "Saving"). It waits here, on this computer, so leaving the editor or closing
 * the window loses nothing.
 */

const PREFIX = "heygm.editorDraft.";

/** The unsaved edits, and how many changes the person made them in. */
export type Draft = { edits: EditorEdit[]; count: number };
let held: ReadonlyMap<string, Draft> = new Map();
const heard = new Set<() => void>();

function storage(): Storage | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

const isEdit = (one: unknown): one is EditorEdit =>
  typeof one === "object" && one !== null && Array.isArray((one as Partial<EditorEdit>).at);

function draftFrom(text: string | null): Draft | null {
  try {
    const { edits, count } = JSON.parse(text ?? "") as Partial<Draft>;
    const whole = Array.isArray(edits) && edits.length > 0 && edits.every(isEdit);
    return whole ? { edits, count: Math.max(1, Number(count) || 1) } : null;
  } catch {
    return null;
  }
}

/** Reads what the last window left, once. */
function start(): void {
  const kept = storage();
  if (!kept) return;
  const found = new Map<string, Draft>();
  for (const name of Object.keys(kept).filter((one) => one.startsWith(PREFIX))) {
    const draft = draftFrom(kept.getItem(name));
    if (draft) found.set(name.slice(PREFIX.length), draft);
    else kept.removeItem(name);
  }
  held = found;
}
start();

export const draftOf = (key: string): Draft => held.get(key) ?? { edits: [], count: 0 };

export function keepDraft(key: string, draft: Draft): void {
  const any = draft.edits.length > 0;
  if (!any && !held.has(key)) return;
  const next = new Map(held);
  if (any) next.set(key, draft);
  else next.delete(key);
  held = next;
  try {
    if (any) storage()?.setItem(PREFIX + key, JSON.stringify(draft));
    else storage()?.removeItem(PREFIX + key);
  } catch {
    // A full store: the draft still waits while this window is open.
  }
  for (const tell of heard) tell();
}

/** The editors that hold something unsaved, by their keys. */
export const useDrafts = (): ReadonlyMap<string, Draft> =>
  useSyncExternalStore(
    (tell) => {
      heard.add(tell);
      return () => heard.delete(tell);
    },
    () => held,
  );
