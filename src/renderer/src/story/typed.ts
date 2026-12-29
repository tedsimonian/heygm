import { keepTyped, typedIn } from "../app/typedWords";

export { keepTyped, typedIn, useTyped } from "../app/typedWords";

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
