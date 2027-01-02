/**
 * A file's or folder's path as a served request names it. The request is
 * JSON text, where each backslash of a Windows path is written twice.
 * @journey-area src/core/axi/
 */

/** One file name or folder name in such text, which a quote or a line break ends. */
const TEXT = String.raw`(?:[^"\\\n]|\\\\)`;

/** A pattern for a whole path in such text, whose last characters are `end`. */
export const servedPathEnding = (end: string): string =>
  String.raw`((?:\/|[A-Za-z]:\\\\)${TEXT}*?${end})`;

/** The path as the computer knows it. */
export function pathFromServed(text: string): string {
  return text.includes("\\") ? (JSON.parse(`"${text}"`) as string) : text;
}

/** The path `text` starts with, up to the end of its words. */
export function pathAtStart(text: string): string {
  return pathFromServed((new RegExp(`^${TEXT}*`).exec(text)?.[0] ?? "").trim());
}
