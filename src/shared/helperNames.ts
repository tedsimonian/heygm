import { MESSAGES, type MessageName } from "./i18n/messages.generated";
import { type SaidPart, saidPart } from "./i18n/said";
import type { WorkArea } from "./workAreas";

/**
 * What each helper is called: its kind of work and "guy", the one name for
 * each area of a game's work. This list is their one owner: the home
 * stage, the cards and what the GM is told all read it. A helper on work of
 * no named kind is the random guy.
 */
const HELPER_NAMES = {
  design: "helperNameDesign",
  story: "helperNameStory",
  levels: "helperNameLevels",
  ui: "helperNameUi",
  sound: "helperNameSound",
  art: "helperNameArt",
  animation: "helperNameAnimation",
  code: "helperNameCode",
  tests: "helperNameTests",
  release: "helperNameRelease",
  random: "helperNameRandom",
} as const satisfies Record<WorkArea | "random", MessageName>;
export type HelperKind = keyof typeof HELPER_NAMES;
export const HELPER_KINDS = Object.keys(HELPER_NAMES) as HelperKind[];

/** A helper's name in the reader's language, such as "art guy". */
export function helperName(kind: HelperKind): string {
  return MESSAGES[HELPER_NAMES[kind]]();
}

/** The same name as a saved fact's fill, worded where the fact is shown (`said`). */
export function helperNamePart(kind: HelperKind): SaidPart {
  return saidPart(HELPER_NAMES[kind]);
}

/** Who wrote a card line, in the words the agents read: the stored names are older than the product's. */
export function writerWord(who: "captain" | "crewmate" | "firstmate" | "host"): string {
  switch (who) {
    case "captain":
      return "user";
    case "crewmate":
      return "helper";
    case "firstmate":
      return "GM";
    case "host":
      return "host";
  }
}
