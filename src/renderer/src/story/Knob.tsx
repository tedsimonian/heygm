import { formatNumber } from "@shared/i18n/format";
import type { StoryStop } from "@shared/story/parts";

export const Flag = () => (
  <svg viewBox="0 0 12 12" width="20" height="20" fill="currentColor" aria-hidden="true">
    <path d="M2 0h1v1h7v1H9v2h1v1H3v7H2z" />
  </svg>
);

/** A stop on the story line: its number, or a flag at the end. */
export const Knob = ({ stop, held }: { stop: StoryStop; held?: boolean }) => (
  <span data-story-knob={held ? "held" : ""} aria-hidden="true">
    {stop.number === null ? <Flag /> : formatNumber(stop.number)}
  </span>
);
