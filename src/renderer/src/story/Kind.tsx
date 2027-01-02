import type { StoryPageKind, StoryPartId } from "@shared/story/types";
import type { AskType } from "./Ask";

/**
 * What a piece of the story is, for the color and the small mark it wears
 * everywhere on the screen (docs/story.md, "Colors"). `data-story-kind`
 * carries it to the style sheet; the words beside it always say it too.
 */
export type StoryKind = "happens" | "people" | "places" | "lore" | "items";

export const KIND_OF_PART: Record<StoryPartId, StoryKind> = {
  chapters: "happens",
  quests: "happens",
  lore: "lore",
  lines: "people",
  items: "items",
  people: "people",
  places: "places",
};

export const KIND_OF_ASK: Record<AskType, StoryKind> = {
  person: "people",
  line: "people",
  place: "places",
  event: "happens",
  lore: "lore",
  item: "items",
};

const PAGES: Partial<Record<StoryPageKind, StoryKind>> = {
  scene: "happens",
  character: "people",
  group: "people",
  cast: "people",
  place: "places",
  lore: "lore",
  secret: "lore",
  item: "items",
};
/** Rules, words and notes are none of the five, and stay plain. */
export const kindOfPage = (kind: StoryPageKind | undefined): StoryKind | undefined =>
  kind && PAGES[kind];

const SHAPES: Record<StoryKind, string> = {
  happens: "M6 0h3v2H8v2h3v2h-1v1H9v1H8v1H7v1H6v1H5v1H3v-2h1V8H1V6h1V5h1V3h1V2h1V1h1z",
  people: "M4 0h4v1h1v4H8v1H4V5H3V1h1zM3 7h6v1h1v1h1v3H1V9h1V8h1z",
  places: "M5 0h2v1h1v1h1v1h1v1h1v1h1v2h-1v5H7V8H5v4H1V7H0V5h1V4h1V3h1V2h1V1h1z",
  lore: "M1 0h8v1h1v1h1v10H1zM3 3v1h4V3zm0 2v1h6V5zm0 2v1h6V7zm0 2v1h4V9z",
  items: "M3 1h6v1h1v1h1v2h-1v1H9v2H8v1H7v2H5V9H4V8H3V6H2V5H1V3h1V2h1z",
};

/** The small drawing of a kind, in its color. */
export const KindMark = ({ kind }: { kind: StoryKind }) => (
  <svg
    data-story-mark=""
    data-story-kind={kind}
    viewBox="0 0 12 12"
    width="14"
    height="14"
    aria-hidden="true"
  >
    <path fill="currentColor" fillRule="evenodd" d={SHAPES[kind]} />
  </svg>
);
