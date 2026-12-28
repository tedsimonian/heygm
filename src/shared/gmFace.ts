// The GM's console: its face as dots, and where the screen lies in the
// console's picture. The home stage draws it on a canvas
// (`src/renderer/src/character/cartridge/figures.ts`); a page that holds one
// still picture, or runs no script, draws the same dots as SVG (`gmFaceDots`).

export const INK = {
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
/** Fills a block of dots: column, row, columns wide, rows high. */
export type Dots = (x: number, y: number, w: number, h: number, ink: Ink) => void;

/** The console's picture, wide by high. */
export const CONSOLE_SHAPE = 4.8 / 3;
/** The screen's place in the console's picture. */
export const GLASS = { x: 0.2733, y: 0.2397, width: 0.4534, height: 0.5039 } as const;
/** The screen's color behind the face: warmer while it works. */
export const glassColor = (face: GmFace): string => (face === "work" ? "#3a1420" : "#241019");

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

export type FaceDot = { x: number; y: number; width: number; height: number; fill: string };

/** One still face, glass first, as blocks on a `SCREEN`; `lit` of its 20 working dots shine. */
export function gmFaceDots(face: GmFace, lit = 0): FaceDot[] {
  const drawn: FaceDot[] = [
    { x: 0, y: 0, width: SCREEN.columns, height: SCREEN.rows, fill: glassColor(face) },
  ];
  const put: Dots = (x, y, width, height, ink) =>
    drawn.push({ x, y, width, height, fill: INK[ink] });
  // The working mouth lights one more dot each 1/7 second.
  drawFace(put, face, (Math.max(0, lit - 1) + 0.5) / 7, 0, false);
  return drawn;
}
