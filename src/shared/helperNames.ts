import * as m from "./i18n/messages.generated";
import type { WorkArea } from "./workAreas";

/**
 * What each helper is called: its kind of work and "guy", the one name for
 * each area of a game's work. This list is their one owner: the home
 * stage, the cards and what the GM is told all read it. A helper on work of
 * no named kind is just a helper.
 */
const HELPER_NAMES = {
  design: m.helperNameDesign,
  story: m.helperNameStory,
  levels: m.helperNameLevels,
  ui: m.helperNameUi,
  sound: m.helperNameSound,
  art: m.helperNameArt,
  animation: m.helperNameAnimation,
  code: m.helperNameCode,
  tests: m.helperNameTests,
  release: m.helperNameRelease,
} as const satisfies Record<WorkArea, () => string>;
export type HelperKind = keyof typeof HELPER_NAMES;
export const HELPER_KINDS = Object.keys(HELPER_NAMES) as HelperKind[];

/** A helper's name in the reader's language, such as "art guy". */
export function helperName(kind: HelperKind): string {
  return HELPER_NAMES[kind]();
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
