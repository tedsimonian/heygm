import { formatNumber } from "@shared/i18n/format";
import * as m from "@shared/i18n/messages.generated";
import type { StoryStage, StoryStop } from "@shared/story/parts";
import type { StoryPartId } from "@shared/story/types";

/** The words for the parts of a story, the stops on its line and how far a piece is. */

const PARTS: Record<StoryPartId, { name: () => string; about: () => string; on: () => string }> = {
  chapters: { name: m.storyChapters, about: m.storyPartChaptersAbout, on: m.storyAddHappens },
  quests: { name: m.storyPartQuests, about: m.storyPartQuestsAbout, on: m.storyAddQuest },
  lore: { name: m.storyPartLore, about: m.storyPartLoreAbout, on: m.storyAddLore },
  lines: { name: m.storyToolLines, about: m.storyPartLinesAbout, on: m.storyLineAdd },
  items: { name: m.storyPartItems, about: m.storyPartItemsAbout, on: m.storyAddItem },
  people: { name: m.storyPartPeople, about: m.storyPartPeopleAbout, on: m.storyAddPerson },
  places: { name: m.storyPartPlaces, about: m.storyPartPlacesAbout, on: m.storyAddPlace },
};
export const partWord = (part: StoryPartId): string => PARTS[part].name();
export const partAbout = (part: StoryPartId): string => PARTS[part].about();
/** What the button that adds to a part says. */
export const partAdd = (part: StoryPartId): string => PARTS[part].on();

const STAGES: Record<StoryStage, () => string> = {
  idea: m.storyStageIdea,
  ready: m.storyStageReady,
  asked: m.storyStageAsked,
  building: m.storyStageBuilding,
  in: m.storyInGame,
};
export const stageWord = (stage: StoryStage): string => STAGES[stage]();

const TONES: Record<StoryStage, string | undefined> = {
  idea: undefined,
  ready: "need",
  asked: "work",
  building: "work",
  in: "done",
};
export const stageTone = (stage: StoryStage): string | undefined => TONES[stage];

/** "Chapter 2", or "The end". */
export const stopWord = ({ number }: Pick<StoryStop, "number">): string =>
  number === null ? m.storyTheEnd() : m.storyChapterNumber({ number: formatNumber(number) });

/** What belongs at this stop, asked of whoever writes it. */
export const stopAsks = ({ at }: Pick<StoryStop, "at">): string =>
  at === "beginning"
    ? m.storySlotBegin()
    : at === "middle"
      ? m.storySlotMiddle()
      : m.storySlotEnd();

/** Several short choices kept in one message, a line between each. */
export const choicesIn = (words: string): string[] => words.split("|").map((one) => one.trim());

/** The first words of a text, cut between words, with no full stop. */
export function cut(text: string, most = 60): string {
  const words = text
    .trim()
    .replace(/\s+/g, " ")
    .replace(/[.。]+$/, "");
  if (words.length <= most) return words;
  const short = words.slice(0, most);
  const gap = short.lastIndexOf(" ");
  return `${gap > most / 2 ? short.slice(0, gap) : short}…`;
}
