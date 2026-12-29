import { useRef, useState } from "react";

/**
 * Words typed in a box that nothing else saves yet, by the box (docs/composer.md,
 * "Kept across a close"). They wait in this window's own storage on this
 * computer, so leaving the box, closing the window, a quit or an update loses
 * none of them; the box lets them go once they are sent, saved or taken back.
 */

const PREFIX = "heygm.typed.";
/** The same words for this run, where the window keeps no storage or it is full. */
const held = new Map<string, string>();

function storage(): Storage | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

export function typedIn(box: string): string {
  const now = held.get(box);
  if (now !== undefined) return now;
  try {
    return storage()?.getItem(PREFIX + box) ?? "";
  } catch {
    return "";
  }
}

export function keepTyped(box: string, words: string): void {
  try {
    if (words === "") storage()?.removeItem(PREFIX + box);
    else storage()?.setItem(PREFIX + box, words);
    held.delete(box);
    if (words !== "" && !storage()) held.set(box, words);
  } catch {
    held.set(box, words);
  }
}

/** The boxes under `prefix` that hold words. */
export function typedBoxes(prefix: string): string[] {
  const boxes = new Set([...held].filter(([, words]) => words !== "").map(([box]) => box));
  try {
    for (const name of Object.keys(storage() ?? {}))
      if (name.startsWith(PREFIX)) boxes.add(name.slice(PREFIX.length));
  } catch {
    // Storage refused: only this run's words are known.
  }
  return [...boxes].filter((box) => box.startsWith(prefix));
}

/**
 * A box's words, there again when the person comes back to it. `first` is what
 * the box holds before they type, such as the answer already saved: words back
 * at it are nothing to keep.
 */
export function useTyped(
  box: string,
  first = "",
): [string, (words: string | ((now: string) => string)) => void] {
  const [typed, setTyped] = useState(() => ({ box, words: typedIn(box) || first }));
  // Another box drawn in the same place starts from its own words.
  const now = typed.box === box ? typed : { box, words: typedIn(box) || first };
  if (now !== typed) setTyped(now);
  // Words added once a file is copied go after what was typed meanwhile.
  const latest = useRef(now.words);
  latest.current = now.words;
  return [
    now.words,
    (next) => {
      const words = typeof next === "string" ? next : next(latest.current);
      latest.current = words;
      keepTyped(box, words === first ? "" : words);
      setTyped({ box, words });
    },
  ];
}
