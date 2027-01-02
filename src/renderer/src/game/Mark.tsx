import { type ReactNode, useState } from "react";

/** Small icons, 12 dots wide and high, drawn for HeyGM. One path each. */
const ICONS = {
  tick: "M1 6h2v2H1zM3 8h2v2H3zM5 6h2v2H5zM7 4h2v2H7zM9 2h2v2H9z",
  arrow: "M6 1h2v2h2v2h1v2h-1v2H8v2H6V8H1V4h5z",
  clock:
    "M3 1h6v1H3zM3 10h6v1H3zM1 3h1v6H1zM10 3h1v6h-1zM2 2h1v1H2zM9 2h1v1H9zM2 9h1v1H2zM9 9h1v1H9zM5 3h2v4H5zM7 6h2v1H7z",
  play: "M3 1h2v10H3zM5 2h2v8H5zM7 4h2v4H7zM9 5h1v2H9z",
  gear: "M5 0h2v2h2V1h2v2h-1v2h2v2h-2v2h1v2H9v-1H7v2H5v-2H3v1H1V9h1V7H0V5h2V3H1V1h2v1h2zM5 4v4h2V4z",
  brick: "M0 2h5v3H0zM6 2h6v3H6zM0 6h8v3H0zM9 6h3v3H9z",
  star: "M5 0h2v3h5v2h-2v2H9v2h1v3H8v-2H4v2H2V9h1V7H2V5H0V3h5z",
  list: "M1 1h2v2H1zM4 1h7v2H4zM1 5h2v2H1zM4 5h7v2H4zM1 9h2v2H1zM4 9h7v2H4z",
  box: "M1 1h10v3H1zM2 5h8v6H2zM5 6v1h2V6z",
  people: "M2 1h3v3H2zM1 5h5v5H1zM8 2h2v2H8zM7 5h4v5H7z",
  tag: "M1 1h6v1h1v1h1v1h1v1h1v2h-1v1H9v1H8v1H7v1H5v-1H4V9H3V8H2V7H1zM3 3v2h2V3z",
  pen: "M8 1h2v1h1v2h-1v1H9V4H8V3H7V2h1zM6 3h1v1h1v1h1v1H8v1H7v1H6v1H5V8H4V7H3V6h1V5h1V4h1zM2 7h1v1h1v1h1v1H1V8h1z",
  loop: "M3 1h6v1h1v4h1v1h-1v1H9V7H8V6h1V3H4v2H2V2h1zM2 5h1v1h1v1H3v3h6v1H3v-1H2V7H1V6h1z",
} as const;
export type IconName = keyof typeof ICONS;

export const PixelIcon = ({ name }: { name: IconName }) => (
  <svg viewBox="0 0 12 12" className="gm-pixel-icon" aria-hidden="true">
    <path d={ICONS[name]} fillRule="evenodd" />
  </svg>
);

/** How something stands: finished, needs the person, a helper is at it, or not yet. */
export type Tone = "done" | "need" | "work" | "off";
const TONE_ICONS: Record<Tone, IconName> = {
  done: "tick",
  need: "arrow",
  work: "clock",
  off: "clock",
};

/**
 * A flat label that only tells something: a color, a picture and a word, so it
 * never looks like a button and never leans on its color alone. It pops once
 * when it changes in front of the person, and stands still when it is new.
 */
export function Mark({ tone, children }: { tone: Tone; children: ReactNode }) {
  const [first] = useState(tone);
  return (
    <span className="gm-mark" data-tone={tone} data-news={tone !== first || undefined}>
      <PixelIcon name={TONE_ICONS[tone]} />
      {children}
    </span>
  );
}
