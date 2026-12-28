import type { JobPlace } from "./places";
import type { CartridgeLook } from "./table";

// The little pixel pictures the table shows: a film on each cartridge's
// label, one for each kind of job, and the GM's face on the console's screen.

const INK = {
  yellow: "#ffc83d",
  red: "#ff7a6a",
  blue: "#7fb0ff",
  green: "#5fd6b0",
  pink: "#ff9dab",
  cream: "#fff1d6",
  brown: "#e08a4a",
  dark: "#241019",
  dim: "#6d5a78",
} as const;
type Ink = keyof typeof INK;
export type Inks = Readonly<Record<Ink, string>>;
/** Fills a block of dots: column, row, columns wide, rows high. */
export type Dots = (x: number, y: number, w: number, h: number, ink: Ink) => void;

export function dotsOn(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  dotWidth: number,
  dotHeight: number,
  inks: Inks = INK,
): Dots {
  return (dx, dy, w, h, ink) => {
    ctx.fillStyle = inks[ink];
    // The sliver over keeps neighbouring dots from showing a seam between them.
    ctx.fillRect(x + dx * dotWidth, y + dy * dotHeight, w * dotWidth + 0.4, h * dotHeight + 0.4);
  };
}

/** The inks of a cartridge's little screen: cream and its shell's own color, so no other color seems to say something. */
export const filmInks = (tint: string): Inks => ({
  ...INK,
  yellow: INK.cream,
  red: tint,
  blue: tint,
  green: tint,
  pink: tint,
  brown: tint,
});
/** A question keeps the yellow that says it needs the person, and a tick stands on cream. */
export const ASKS_INKS: Inks = INK;
export const TICK_INKS: Inks = { ...INK, green: "#0f6b4c" };

/** A label is 14 dots by 11. */
export const LABEL = { columns: 14, rows: 11 } as const;

const FILM: Readonly<Record<JobPlace, (dots: Dots, t: number) => void>> = {
  // A small hero walks.
  art(dots, t) {
    const step = Math.floor(t * 5) % 4;
    dots(0, 9, 14, 2, "green");
    dots(5, 1, 4, 3, "yellow");
    dots(6, 2, 1, 1, "dark");
    dots(8, 2, 1, 1, "dark");
    dots(5, 4, 4, 3, "red");
    dots(step % 2 ? 4 : 5, 7, 2, 2, "blue");
    dots(step % 2 ? 8 : 7, 7, 2, 2, "blue");
    dots(13 - (Math.floor(t * 5) % 14), 8, 1, 1, "cream");
  },
  // Lines of words are written.
  story(dots, t) {
    const written = Math.floor(t * 6) % 30;
    for (let line = 0; line < 4; line++) {
      const width = Math.max(0, Math.min(line % 2 ? 7 : 10, written - line * 8));
      if (width > 0) dots(2, 1 + line * 2.5, width, 1, "cream");
    }
  },
  // Steps are laid up to a flag.
  levels(dots, t) {
    const laid = Math.floor(t * 2) % 6;
    dots(0, 9, 14, 2, "green");
    [7, 5, 3, 5].forEach((top, i) => {
      if (i < laid) dots(1 + i * 3, top, 3, 9 - top, "brown");
    });
    if (laid > 4) {
      dots(11, 1, 1, 4, "cream");
      dots(12, 1, 2, 2, "red");
    }
  },
  // Sound bars.
  sound(dots, t) {
    for (let bar = 0; bar < 7; bar++) {
      const height = 2 + Math.round((Math.sin(t * 6 + bar * 1.3) * 0.5 + 0.5) * 7);
      dots(bar * 2, 10 - height, 1.4, height, bar % 2 ? "blue" : "yellow");
    }
  },
  // Lines of code go by.
  code(dots, t) {
    const at = Math.floor(t * 4);
    for (let line = 0; line < 5; line++) {
      const kind = (line * 7 + at) % 5;
      dots(1 + (line % 3), 1 + line * 2, 3 + ((line * 5) % 4), 1, "pink");
      if (kind) dots(6 + (line % 3), 1 + line * 2, 2 + ((line * 3) % 4), 1, "green");
    }
  },
  // Sliders are set.
  design(dots, t) {
    for (let slider = 0; slider < 3; slider++) {
      const x = 2 + slider * 4;
      const at = 2 + Math.round((Math.sin(t * 1.5 + slider * 1.6) * 0.5 + 0.5) * 6);
      dots(x + 0.6, 1, 0.8, 9, "dim");
      dots(x, at, 2, 1.6, slider === 1 ? "red" : "yellow");
    }
  },
  // A ball bounces along.
  animation(dots, t) {
    dots(0, 10, 14, 1, "green");
    for (let i = 0; i < 4; i++) {
      const u = (t * 0.7 + i * 0.13) % 1;
      const x = 1 + u * 10;
      const y = 8 - Math.abs(Math.sin(u * Math.PI * 2)) * 7;
      dots(x, y, i === 3 ? 2.4 : 1.4, i === 3 ? 2.4 : 1.4, i === 3 ? "yellow" : "dim");
    }
  },
  // A health bar, a coin and two buttons.
  ui(dots, t) {
    dots(1, 1, 8, 1.6, "dim");
    dots(1, 1, 3 + (Math.floor(t * 3) % 6), 1.6, "red");
    dots(11, 1, 2, 1.6, "yellow");
    dots(3, 4.4, 8, 2, "blue");
    dots(3, 7.6, 8, 2, "dim");
  },
  // A box with a bow.
  release(dots) {
    dots(2, 4, 10, 6, "brown");
    dots(6, 4, 2, 6, "yellow");
    dots(5, 1.6, 1.6, 2.4, "red");
    dots(7.4, 1.6, 1.6, 2.4, "red");
  },
  // A list is ticked off.
  tests(dots, t) {
    const ticked = Math.floor(t * 2) % 5;
    for (let line = 0; line < 4; line++) {
      dots(2, 1 + line * 2.5, 1.6, 1.6, line < ticked ? "green" : "dim");
      dots(5, 1.3 + line * 2.5, 7 - (line % 2) * 2, 1, line < ticked ? "cream" : "dim");
    }
  },
};

const TICK_DOTS = [
  [3, 5],
  [4, 6],
  [5, 7],
  [6, 6],
  [7, 5],
  [8, 4],
  [9, 3],
  [10, 2],
] as const;

/** The moment of its film a label holds while it stands still, in seconds. */
export const FILM_STILL = 2.4;

/** What a cartridge's label shows. A resting one holds one picture. */
export function drawLabel(dots: Dots, look: CartridgeLook, place: JobPlace, t: number): void {
  switch (look) {
    case "asking":
      dots(5, 1, 4, 1.5, "yellow");
      dots(8, 2, 1.6, 3, "yellow");
      dots(6.4, 4.5, 2, 1.5, "yellow");
      dots(6.4, 6, 1.6, 1.5, "yellow");
      dots(6.4, 8.4, 1.6, 1.6, "yellow");
      return;
    case "finished":
      for (const [x, y] of TICK_DOTS) dots(x, y, 1.4, 2.4, "green");
      return;
    case "checking":
      // A looking glass.
      dots(4, 1, 5, 1, "green");
      dots(4, 6, 5, 1, "green");
      dots(3, 2, 1, 4, "green");
      dots(9, 2, 1, 4, "green");
      dots(9, 7, 1.5, 1.5, "green");
      dots(10.4, 8.4, 1.6, 1.6, "green");
      return;
    case "waiting":
      // Three dots, one lit in turn.
      for (let i = 0; i < 3; i++)
        dots(2 + i * 4, 4.5, 2, 2, Math.floor(t * 2) % 3 === i ? "blue" : "dim");
      return;
    case "resting":
      FILM[place](dots, FILM_STILL);
      return;
    case "working":
      FILM[place](dots, t);
  }
}

/** What the GM's face shows. */
export type GmFace =
  | "rest"
  | "work"
  | "listen"
  | "ask"
  | "yes"
  | "star"
  | "hello"
  | "think"
  | "oops"
  | "wink";

/** The screen is 32 dots by 22. */
export const SCREEN = { columns: 32, rows: 22 } as const;

const eyes = (dots: Dots, look: number, open: number, top = 5) => {
  for (const x of [7, 19]) dots(x + look, top + (6 - open) / 2, 5, open, "cream");
};
const smile = (dots: Dots) => {
  dots(12, 14, 1, 1, "yellow");
  dots(19, 14, 1, 1, "yellow");
  dots(13, 15, 6, 1, "yellow");
};

/**
 * The face, `t` in seconds; `look` is where the eyes point, -3 to 3 dots.
 * `still` holds one picture and blinks nothing.
 */
export function drawFace(dots: Dots, face: GmFace, t: number, look: number, still: boolean): void {
  const blink = !still && t % 4.6 > 4.45;
  switch (face) {
    case "ask":
      dots(13, 3, 6, 2, "yellow");
      dots(18, 5, 2, 4, "yellow");
      dots(12, 4, 2, 2, "yellow");
      dots(15, 9, 3, 2, "yellow");
      dots(15, 11, 2, 3, "yellow");
      dots(15, 16, 2, 2, "yellow");
      return;
    case "yes":
      for (let i = 0; i < 14; i++) dots(8 + i, i < 5 ? 10 + i : 18 - i, 2, 3, "green");
      return;
    case "star":
      for (const x of [7, 20]) {
        dots(x + 2, 4, 1, 7, "yellow");
        dots(x - 1, 7, 7, 1, "yellow");
        dots(x + 1, 6, 3, 3, "yellow");
      }
      dots(12, 14, 8, 1, "cream");
      dots(12, 15, 8, 2, "pink");
      return;
    case "work":
      eyes(dots, look, blink ? 1 : 6);
      dots(6, 16, 20, 2, "dim");
      dots(6, 16, still ? 12 : (Math.floor(t * 7) % 20) + 1, 2, "yellow");
      return;
    case "listen":
      // Wide eyes that wait; nothing on the screen moves while the person types or talks.
      eyes(dots, look, 8);
      dots(14, 15, 4, 2, "yellow");
      return;
    case "think":
      eyes(dots, 2, blink ? 1 : 5, 3);
      for (let i = 0; i < 3; i++)
        dots(11 + i * 4, 15, 2, 2, still || Math.floor(t * 3) % 3 === i ? "yellow" : "dim");
      return;
    case "oops":
      // Two crossed eyes and a flat mouth.
      for (const x of [7, 19])
        for (let i = 0; i < 5; i++) {
          dots(x + i, 5 + i, 1, 1, "cream");
          dots(x + 4 - i, 5 + i, 1, 1, "cream");
        }
      dots(12, 15, 8, 1, "yellow");
      return;
    case "wink":
      dots(7, 5, 5, 6, "cream");
      dots(19, 8, 5, 1, "cream");
      smile(dots);
      return;
    case "hello":
      // Happy closed eyes.
      for (const x of [7, 19]) {
        dots(x, 8, 1, 2, "cream");
        dots(x + 1, 7, 3, 1, "cream");
        dots(x + 4, 8, 1, 2, "cream");
      }
      dots(12, 13, 8, 1, "yellow");
      dots(13, 14, 6, 2, "yellow");
      return;
    case "rest":
      eyes(dots, look, blink ? 1 : 6);
      smile(dots);
  }
}
