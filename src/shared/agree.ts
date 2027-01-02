import * as m from "./i18n/messages.generated";

/** Curled and straight apostrophes, letter case and extra spaces never decide whether someone agreed. */
const plain = (words: string) =>
  words.normalize("NFKC").replaceAll("’", "'").trim().replace(/\s+/g, " ").toLocaleLowerCase();

/** Whether the person typed the words an act nobody can undo waits for (`AgreeDialog`). */
export const agreed = (typed: string): boolean => plain(typed) === plain(m.uiAgreePhrase());
