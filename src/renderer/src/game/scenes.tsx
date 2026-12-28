/** A block of a small pixel scene: its color, column, row, columns wide and rows high. */
export type SceneBlock = readonly [ink: string, x: number, y: number, w: number, h: number];

/** A pixel scene, 48 dots wide and 28 high, drawn for HeyGM. */
export function Scene({ blocks }: { blocks: readonly SceneBlock[] }) {
  return (
    <svg
      viewBox="0 0 48 28"
      className="fm-game-swatch"
      shapeRendering="crispEdges"
      aria-hidden="true"
    >
      {blocks.map(([ink, x, y, w, h]) => (
        <path key={`${x} ${y} ${w} ${h}`} fill={ink} d={`M${x} ${y}h${w}v${h}h-${w}z`} />
      ))}
    </svg>
  );
}

// i18n-exempt: colors, not words
const C = {
  night: "#1b2140",
  dusk: "#26314f",
  ground: "#2b4a45",
  wall: "#6d3b34",
  roof: "#8f5148",
  lamp: "#ffb454",
  light: "#ffe2a0",
  pale: "#e9dfd2",
  paper: "#f6f0ea",
  dark: "#2a212c",
  blue: "#a3c2ff",
  green: "#7fd8b5",
  pink: "#ffb0a3",
  yellow: "#ffc83d",
  gray: "#857c8e",
  sand: "#d8b98a",
} as const;
const sky = (ink: string): SceneBlock => [ink, 0, 0, 48, 28];

/** One picture for each of `IDEAS`, in its order. */
export const IDEA_PICTURES: readonly (readonly SceneBlock[])[] = [
  // The moth and the lamps.
  [
    sky(C.night),
    [C.ground, 0, 23, 48, 5],
    ["#8a5a2a", 34, 14, 1, 9],
    [C.lamp, 33, 9, 3, 5],
    ["#8a5a2a", 8, 16, 1, 7],
    [C.lamp, 7, 12, 3, 4],
    [C.pale, 18, 9, 4, 4],
    [C.pale, 24, 9, 4, 4],
    ["#c9a98a", 22, 9, 2, 5],
    [C.paper, 21, 15, 4, 3],
  ],
  // Crooked furniture and the flood.
  [
    sky(C.dusk),
    ["#3b6ea8", 0, 20, 48, 8],
    [C.blue, 0, 20, 48, 1],
    [C.wall, 19, 15, 10, 6],
    [C.roof, 16, 11, 9, 4],
    [C.sand, 21, 7, 8, 4],
    [C.pink, 23, 2, 3, 5],
    [C.gray, 40, 0, 8, 6],
  ],
  // The snowball on the mountain.
  [
    sky("#274a63"),
    [C.paper, 0, 10, 12, 18],
    [C.paper, 12, 15, 12, 13],
    [C.paper, 24, 20, 24, 8],
    [C.pale, 14, 6, 9, 9],
    [C.blue, 14, 13, 9, 2],
    [C.green, 38, 14, 4, 6],
    [C.dark, 39, 18, 2, 2],
  ],
  // The phone at the lost and found office.
  [
    sky("#4a2f33"),
    [C.wall, 0, 20, 48, 8],
    [C.dark, 16, 12, 16, 8],
    [C.pink, 14, 8, 20, 3],
    [C.pink, 14, 11, 4, 2],
    [C.pink, 30, 11, 4, 2],
    [C.light, 21, 14, 6, 4],
    [C.sand, 38, 14, 6, 6],
  ],
  // One candle in the cave.
  [
    sky("#0e1122"),
    ["#2b3358", 14, 4, 20, 20],
    ["#3f3a4a", 18, 8, 12, 16],
    [C.pale, 23, 15, 3, 7],
    [C.lamp, 23, 11, 3, 4],
    [C.light, 24, 12, 1, 2],
    ["#2b3358", 0, 24, 48, 4],
  ],
  // The night market.
  [
    sky(C.night),
    [C.ground, 0, 23, 48, 5],
    [C.pink, 4, 11, 11, 3],
    [C.wall, 5, 14, 9, 9],
    [C.green, 19, 11, 11, 3],
    [C.wall, 20, 14, 9, 9],
    [C.yellow, 34, 11, 11, 3],
    [C.wall, 35, 14, 9, 9],
    [C.light, 8, 17, 3, 3],
    [C.light, 23, 17, 3, 3],
    [C.light, 38, 17, 3, 3],
  ],
  // The ghost moving things.
  [
    sky(C.dusk),
    [C.wall, 0, 22, 48, 6],
    [C.paper, 12, 7, 9, 12],
    [C.dark, 14, 10, 2, 2],
    [C.dark, 18, 10, 2, 2],
    [C.sand, 29, 9, 8, 6],
    [C.green, 24, 11, 3, 1],
    [C.green, 40, 11, 3, 1],
  ],
  // Retired heroes.
  [
    sky("#38434f"),
    [C.ground, 0, 23, 48, 5],
    [C.pale, 11, 9, 5, 4],
    [C.blue, 10, 13, 7, 10],
    [C.gray, 19, 8, 1, 15],
    [C.pale, 29, 9, 5, 4],
    [C.pink, 28, 13, 7, 10],
    [C.gray, 37, 10, 1, 13],
  ],
  // The walking house in the desert.
  [
    sky("#5b4a4d"),
    [C.sand, 0, 22, 48, 6],
    [C.yellow, 38, 3, 5, 5],
    [C.wall, 14, 7, 16, 9],
    [C.roof, 12, 5, 20, 2],
    [C.light, 18, 10, 3, 3],
    [C.dark, 16, 16, 2, 6],
    [C.dark, 26, 16, 2, 6],
  ],
];

/** How playing the game was, as three pictures. */
export const FUN_PICTURES: Readonly<Record<"yes" | "change" | "no", readonly SceneBlock[]>> = {
  yes: [
    sky("#2c2830"),
    [C.yellow, 22, 5, 4, 4],
    [C.yellow, 16, 9, 16, 4],
    [C.yellow, 18, 13, 12, 4],
    [C.yellow, 17, 17, 4, 4],
    [C.yellow, 27, 17, 4, 4],
  ],
  change: [
    sky("#2c2830"),
    [C.gray, 22, 5, 4, 4],
    [C.yellow, 16, 9, 8, 4],
    [C.gray, 24, 9, 8, 4],
    [C.yellow, 18, 13, 6, 4],
    [C.gray, 24, 13, 6, 4],
    [C.yellow, 17, 17, 4, 4],
    [C.gray, 27, 17, 4, 4],
  ],
  no: [
    sky("#2c2830"),
    [C.gray, 14, 4, 20, 18],
    [C.dark, 18, 11, 4, 1],
    [C.dark, 26, 11, 4, 1],
    [C.dark, 20, 17, 8, 1],
    [C.pale, 37, 4, 4, 1],
    [C.pale, 39, 5, 1, 1],
    [C.pale, 37, 6, 4, 1],
  ],
};
