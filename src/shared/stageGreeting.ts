import { inLanguage } from "./i18n/current";
import { SOURCE_LANGUAGE } from "./i18n/languages";
import * as m from "./i18n/messages.generated";

const english = <T>(word: () => T): T => inLanguage(SOURCE_LANGUAGE, word);

/**
 * What a new person sees on the empty stage after sign-in: the start of their
 * first game (docs/first-launch.md, "The first game"), in English words, as
 * the Firstmate's context carries it. App copy, never a model's.
 */
export const STAGE_GREETING_TITLE = english(() => m.gameNewTitle());

export const STAGE_GREETING_ANSWER = english(() => {
  // i18n-exempt: served to the first mate in English
  const buttons = [
    `${m.gameWayIdea()} (starts a game from the words and files in the box: the app makes its project and a helper builds the first small version)`,
    `${m.gameWayExisting()} (opens the system's folder picker, reads the chosen game and opens it at the step it is in)`,
    `${m.gameWayHelp()} (shows three ideas; one goes into the box)`,
  ];
  return `<p>${m.gameStartWhy()}</p>
<p>${buttons.join(", ")}.</p>
<p>Sent words are asked about first: “${m.gameSureTitle()}” With “${m.gameSureTalk()}” they come to you as a message.</p>`;
});
