import { useState } from "react";

/** Words typed in a box that no page saves, kept while the window runs. */
const held = new Map<string, string>();

export const typedIn = (box: string): string => held.get(box) ?? "";

export function keepTyped(box: string, words: string): void {
  if (words === "") held.delete(box);
  else held.set(box, words);
}

/** A box's words, there again when the person comes back to it (docs/story.md, "The writing model"). */
export function useTyped(box: string, first = ""): [string, (words: string) => void] {
  const [words, setWords] = useState(() => held.get(box) ?? first);
  return [
    words,
    (next) => {
      keepTyped(box, next);
      setWords(next);
    },
  ];
}

export const wishBox = (pageId: string) => `wish:${pageId}`;
/** The blind test keeps a moment for each page it is opened from, and one for each project. */
export const momentBox = (from: string) => `moment:${from}`;

/** Starts the blind test with a page's wish, once: a moment changed since then stays. */
export function wishToMoment(pageId: string): void {
  const wish = typedIn(wishBox(pageId));
  if (wish.trim() === "" || wish === typedIn(`taken:${pageId}`)) return;
  keepTyped(`taken:${pageId}`, wish);
  keepTyped(momentBox(pageId), wish);
}
