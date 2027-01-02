import { COMPLETION_CARD_HEADINGS } from "@shared/cardHeadings";
import { currentLanguage } from "@shared/i18n/current";
import { SOURCE_LANGUAGE, servedLanguageName, writtenLanguage } from "@shared/i18n/languages";
import * as m from "@shared/i18n/messages.generated";

/**
 * The person's language, as the GM's context block and a
 * helper's prompt name it (the person's answer: "Your language
 * for anything written to you; the project's own language for commits and
 * pull requests"; docs/i18n.md, "The studio's language").
 *
 * The rule itself is one sentence of `CARD_AUTHORING`, which every persona
 * reads once; this is only the fact it needs, read where the host builds the
 * words. It is the language the app speaks on the computer where the
 * GM lives, so the studio writes in the language the window shows.
 */

/** The person's language named for served text, such as `Simplified Chinese (zh-Hans)`. */
export function personLanguageFact(): string {
  return servedLanguageName(writtenLanguage(currentLanguage()));
}

/**
 * A merge card's four headings in the language the app speaks, from the
 * catalog, in the order `COMPLETION_CARD_HEADINGS` names them in English.
 * Every message is a function, so a heading is worded when it is read and
 * follows the process's language.
 */
export function languageCompletionHeadings(): readonly string[] {
  return [
    m.cardHeadingWhy(),
    m.cardHeadingWhatChanged(),
    m.cardHeadingBefore(),
    m.cardHeadingAfter(),
  ];
}

/**
 * The headings a helper is told it may write in the person's language,
 * or undefined when they are the English ones: the person writes English,
 * or the catalog has no translation of them yet.
 */
export function personCompletionHeadings(): readonly string[] | undefined {
  if (writtenLanguage(currentLanguage()) === SOURCE_LANGUAGE) return undefined;
  const headings = languageCompletionHeadings();
  return headings.every((heading, index) => heading === COMPLETION_CARD_HEADINGS[index])
    ? undefined
    : headings;
}
