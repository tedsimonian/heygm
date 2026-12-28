// How a computer that is off looks: gray and dim, in its place. A canvas
// filter costs a whole layer for every single shape drawn through it, so a
// picture is dimmed once and kept, and a plain color is worked out instead.

/** Dimming goes in four steps, so few pictures are kept. */
export const quarter = (on: number) => Math.round(on * 4) / 4;

const GRAY = 0.9;
const DARKER = 0.35;

type Source = HTMLImageElement | HTMLCanvasElement;
const kept = new WeakMap<Source, Map<number, HTMLCanvasElement>>();

const sizeOf = (source: Source) =>
  source instanceof HTMLImageElement
    ? { width: source.naturalWidth, height: source.naturalHeight }
    : { width: source.width, height: source.height };

/** A picture that has arrived, as it looks this dark, 0 to 1. */
export function dimmed(source: Source, darkness: number): Source {
  const dark = quarter(darkness);
  if (dark === 0) return source;
  const steps = kept.get(source) ?? new Map<number, HTMLCanvasElement>();
  kept.set(source, steps);
  const known = steps.get(dark);
  if (known) return known;
  const made = document.createElement("canvas");
  Object.assign(made, sizeOf(source));
  const ctx = made.getContext("2d");
  if (!ctx) return source;
  ctx.filter = `grayscale(${GRAY * dark}) brightness(${1 - DARKER * dark})`;
  ctx.drawImage(source, 0, 0);
  steps.set(dark, made);
  return made;
}

/** The same for a color written as #rrggbb. */
export function dimmedColor(color: string, darkness: number): string {
  const dark = quarter(darkness);
  if (dark === 0) return color;
  const parts = [1, 3, 5].map((from) => Number.parseInt(color.slice(from, from + 2), 16));
  const [red = 0, green = 0, blue = 0] = parts;
  const gray = 0.2126 * red + 0.7152 * green + 0.0722 * blue;
  return `#${parts
    .map((part) => (part + (gray - part) * GRAY * dark) * (1 - DARKER * dark))
    .map((part) => Math.round(part).toString(16).padStart(2, "0"))
    .join("")}`;
}
