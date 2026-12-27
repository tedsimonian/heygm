import * as m from "@shared/i18n/messages.generated";
import type { JobPlace } from "../../character/cartridge/places";

const WORDS: Readonly<Record<JobPlace, () => string>> = {
  art: m.crewPlaceArt,
  story: m.crewPlaceStory,
  levels: m.crewPlaceLevels,
  sound: m.crewPlaceSound,
  code: m.crewPlaceCode,
  tests: m.crewPlaceTests,
};
export const areaWord = (area: JobPlace): string => WORDS[area]();
