/**
 * How a text is searched for words: one pattern whose groups are `ids` in
 * order. A page of its own cannot import this, so the bridge carries it
 * there as it is (`FRAME_WORDS_SCRIPT`).
 */
export type WordPattern = { source: string; ids: string[] };

/**
 * What is never read for words: code, fields, and what a press uses, whose
 * own words say what the press does.
 */
export const WORDS_SKIPPED =
  "script,style,noscript,template,textarea,input,select,svg,code,pre,kbd,.inf-mono,a,button,summary,label:has(input,select,textarea),[contenteditable],[inert],[aria-hidden=true],[role=button],[role=link],[role=tab],[role=option],[role=radio],[role=checkbox],[role=switch],[role=menuitem],[role=tooltip],[data-no-words]";

/** A word in a text: where it stands, and which it is. */
export type FoundWord = { id: string; start: number; end: number };

/** Every word of the pattern in a text, in order. */
export function findWords(text: string, pattern: RegExp, ids: readonly string[]): FoundWord[] {
  return [...text.matchAll(pattern)].flatMap((match) => {
    const id = ids[match.slice(1).findIndex((group) => group !== undefined)];
    return id ? [{ id, start: match.index, end: match.index + match[0].length }] : [];
  });
}
