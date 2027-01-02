import { formatNumber } from "@shared/i18n/format";
import { textDirection } from "@shared/i18n/languages";
import * as m from "@shared/i18n/messages.generated";
import type { UsageWrapped } from "@shared/usageWrapped";
import {
  drawnDays,
  type WrappedColors,
  type WrappedLook,
  type WrappedNumber,
} from "@shared/wrappedPicture";
import { CONSOLE_EYES, CONSOLE_GRID, CONSOLE_SHELL } from "../design/core/consoleMark";
import {
  monthName,
  type WrappedFigure,
  wrappedStamp,
  wrappedTitle,
  wrappedWhen,
} from "./wrappedWords";

/**
 * Draws the Wrapped picture (docs/usage.md, "Wrapped"; the design skill's
 * `components/usage/Wrapped.prompt.md`) onto a 1080 x 1350 canvas: the
 * shape phone feeds show whole. The view shows this same canvas and saves
 * it as the PNG, so what a person sees is what they post. Every word is
 * measured and shrinks to fit its place, whatever the language.
 */

export const PICTURE_WIDTH = 1080;
export const PICTURE_HEIGHT = 1350;

/** A number's place on the picture, in picture pixels, which the view lays its control over. */
export type WrappedPlace = {
  place: number;
  number: WrappedNumber;
  x: number;
  y: number;
  w: number;
  h: number;
};

export type WrappedScene = {
  look: WrappedLook;
  colors: WrappedColors;
  read: UsageWrapped;
  /** The numbers shown, in their places, lead first. */
  figures: readonly WrappedFigure[];
  /** The name the person typed, or empty for none. */
  name: string;
  /** Font stacks: the brand faces first, then this computer's faces for other scripts. */
  fonts: { ui: string; mono: string; title: string };
  /** The document's language, for upper-casing labels. */
  lang: string;
};

type Palette = {
  deep: string;
  glow: string;
  tile: string;
  line: string;
  fg: string;
  muted: string;
  accent: string;
  hot: string;
  cool: string;
  ink: string;
  /** The hard edge under a tile. */
  edge: string;
};

const TILE_RADIUS = 20;

/** The three color sets: Night, Ember and Daylight, in the app's own colors. */
const PALETTES: Readonly<Record<WrappedColors, Palette>> = {
  // Its saved name is older than its colors.
  space: {
    deep: "#1a171d",
    glow: "#332b38",
    tile: "#2c2830",
    line: "rgba(246, 240, 234, 0.24)",
    fg: "#f6f0ea",
    muted: "#b3a8b6",
    accent: "#7fd8b5",
    hot: "#ffc83d",
    cool: "#a3c2ff",
    ink: "#1a171d",
    edge: "#0d0b0f",
  },
  ember: {
    deep: "#24100f",
    glow: "#4a1c1a",
    tile: "#3a1917",
    line: "rgba(255, 200, 180, 0.28)",
    fg: "#fff1e8",
    muted: "#d3a9a0",
    accent: "#ffc83d",
    hot: "#ff8f80",
    cool: "#7fd8b5",
    ink: "#24100f",
    edge: "#120706",
  },
  day: {
    deep: "#ebe4e0",
    glow: "#faf6f2",
    tile: "#fffdf8",
    line: "rgba(47, 38, 48, 0.2)",
    fg: "#2a212c",
    muted: "#5e525f",
    accent: "#0f6b4c",
    hot: "#b4402f",
    cool: "#3c5fae",
    ink: "#ffffff",
    edge: "#2a212c",
  },
};

/** The domain every picture names in its corner; a web address, never translated. */
const SITE = "heygm.dev";

type TextStyle = {
  size: number;
  /** The widest the words may draw; they shrink to fit. */
  fit?: number;
  weight?: number;
  color: string;
  mono?: boolean;
  /** The studio's pixel letters, for titles and the big numbers. */
  title?: boolean;
  align?: CanvasTextAlign;
};

class Painter {
  readonly p: Palette;
  readonly places: WrappedPlace[] = [];
  constructor(
    readonly c: CanvasRenderingContext2D,
    readonly scene: WrappedScene,
  ) {
    this.p = PALETTES[scene.colors];
  }

  private font(size: number, style: TextStyle): void {
    const { mono, title, ui } = this.scene.fonts;
    const family = style.mono ? mono : style.title ? title : ui;
    this.c.font = `${style.weight ?? 500} ${size}px ${family}`;
    // Mono labels are tracked open and display words a little tight. The pixel
    // letters never sit at zero: any tracking keeps their "fi" two letters.
    this.c.letterSpacing = `${(style.mono ? 0.06 : style.title ? 0.01 : -0.02) * size}px`;
  }

  /** The size `words` take to fit `style.fit` at most, never above `style.size`. */
  fitted(words: string, style: TextStyle): number {
    this.font(style.size, style);
    const width = this.c.measureText(words).width;
    if (!style.fit || width <= style.fit) return style.size;
    return Math.max(1, Math.floor((style.size * style.fit) / width));
  }

  /** Draws `words` and answers how wide they drew. */
  text(words: string, x: number, y: number, style: TextStyle): number {
    const size = this.fitted(words, style);
    this.font(size, style);
    this.c.fillStyle = style.color;
    this.c.textAlign = style.align ?? "left";
    this.c.textBaseline = "alphabetic";
    this.c.fillText(words, x, y);
    return this.c.measureText(words).width;
  }

  /** A mono micro label, upper-cased in the language. */
  label(words: string, x: number, y: number, color: string, fit: number, align?: CanvasTextAlign) {
    return this.text(words.toLocaleUpperCase(this.scene.lang), x, y, {
      size: 34,
      fit,
      color,
      mono: true,
      align,
    });
  }

  /**
   * A figure's value with its unit drawn smaller after it, the two fitting
   * `fit` together, starting at `x` or centered on it; answers the width.
   * In a right-to-left language the unit sits on the value's left, so the
   * pair reads value first, as "35 days" does.
   */
  value(
    figure: WrappedFigure,
    x: number,
    y: number,
    fit: number,
    max: number,
    color: string,
    center = false,
  ): number {
    const style = { size: max, weight: 600, color, title: true };
    const unit = figure.unit ?? "";
    const measure = (size: number) => {
      this.font(size, style);
      const value = this.c.measureText(figure.value).width;
      const unitSize = Math.max(26, Math.round(size * 0.38));
      this.font(unitSize, { ...style, weight: 500, title: false });
      const gap = unit ? size * 0.12 : 0;
      return {
        value,
        unitSize,
        gap,
        total: value + gap + (unit ? this.c.measureText(unit).width : 0),
      };
    };
    let size = max;
    let sized = measure(size);
    if (sized.total > fit) {
      size = Math.max(1, Math.floor((size * fit) / sized.total));
      sized = measure(size);
    }
    const left = center ? x - sized.total / 2 : x;
    const unitWidth = sized.total - sized.value - sized.gap;
    const rtl = unit !== "" && textDirection(this.scene.lang) === "rtl";
    this.text(figure.value, rtl ? left + unitWidth + sized.gap : left, y, { ...style, size });
    if (unit)
      this.text(unit, rtl ? left : left + sized.value + sized.gap, y, {
        size: sized.unitSize,
        weight: 500,
        color,
      });
    return sized.total;
  }

  /** A tile with the hard edge below it that the app's own buttons stand on. */
  box(x: number, y: number, w: number, h: number, fill: string, stroke?: string) {
    this.c.beginPath();
    this.c.roundRect(x, y + 12, w, h, TILE_RADIUS);
    this.c.fillStyle = this.p.edge;
    this.c.fill();
    this.c.beginPath();
    this.c.roundRect(x, y, w, h, TILE_RADIUS);
    this.c.fillStyle = fill;
    this.c.fill();
    if (stroke) {
      this.c.strokeStyle = stroke;
      this.c.lineWidth = 4;
      this.c.stroke();
    }
  }

  place(place: number, number: WrappedNumber, x: number, y: number, w: number, h: number) {
    this.places.push({ place, number, x, y, w, h });
  }

  /** HeyGM's mark: the GM's console, `r` from its middle to its side. */
  mark(cx: number, cy: number, r: number, color = this.p.accent) {
    const block = (2 * r) / CONSOLE_GRID;
    this.c.save();
    this.c.translate(cx - r, cy - r);
    this.c.scale(block, block);
    this.c.fillStyle = color;
    this.c.fill(new Path2D(CONSOLE_SHELL));
    this.c.fill(new Path2D(CONSOLE_EYES));
    this.c.restore();
  }

  ground() {
    this.c.fillStyle = this.p.deep;
    this.c.fillRect(0, 0, PICTURE_WIDTH, PICTURE_HEIGHT);
    // The studio's floor: a quiet grid of pixels, never a glow.
    this.c.fillStyle = this.p.glow;
    for (let y = 30; y < PICTURE_HEIGHT; y += 60)
      for (let x = 30; x < PICTURE_WIDTH; x += 60) this.c.fillRect(x - 3, y - 3, 6, 6);
  }

  foot() {
    this.mark(84, 1288, 22, this.p.muted);
    this.text(SITE, 124, 1300, { size: 34, fit: 440, color: this.p.fg, mono: true });
    this.label(wrappedStamp(this.scene.read), 1020, 1300, this.p.muted, 420, "right");
  }

  /** A header of the mark, a title and the name on the right. */
  top(title: string) {
    this.mark(96, 104, 38);
    const name = this.scene.name;
    const nameWidth = name
      ? this.text(ownDirection(name), 1020, 118, {
          size: 34,
          fit: 360,
          color: this.p.muted,
          mono: true,
          align: "right",
        })
      : 0;
    this.text(title, 156, 120, {
      size: 50,
      fit: 864 - nameWidth - 40,
      color: this.p.fg,
      title: true,
    });
  }

  /** Three numbers side by side, each a place of its own. */
  three(figures: readonly WrappedFigure[], first: number, y: number, colored: boolean) {
    const colors = [this.p.accent, this.p.hot, this.p.cool];
    figures.forEach((figure, i) => {
      const x = 60 + i * 320;
      this.value(figure, x, y, 290, 92, colored ? (colors[i] ?? this.p.fg) : this.p.fg);
      this.label(figure.label, x, y + 56, this.p.muted, 290);
      this.place(first + i, figure.number, x - 14, y - 96, 312, 170);
    });
  }
}

/**
 * A name the person typed, kept in its own direction: in Arabic an unisolated
 * `@studio` draws as `studio@`, the neutral `@` taking the line's direction.
 */
function ownDirection(name: string): string {
  return `\u2068${name}\u2069`;
}

/** Sums of `counts` in `buckets` runs of equal length, the last run shorter. */
function buckets(counts: readonly number[], count: number): number[] {
  const size = Math.max(1, Math.ceil(counts.length / count));
  const sums: number[] = [];
  for (let i = 0; i < counts.length; i += size)
    sums.push(counts.slice(i, i + size).reduce((sum, value) => sum + value, 0));
  return sums;
}

function tiles(paint: Painter) {
  const { p, scene } = paint;
  const [lead, side, ...rest] = scene.figures;
  const days = drawnDays(scene.read).map((day) => day.finished);
  paint.mark(122, 150, 62);
  paint.text(wrappedTitle(scene.read), 214, 158, {
    size: 96,
    fit: 806,
    weight: 500,
    color: p.fg,
    title: true,
  });
  const brand = m.wrappedBrand();
  paint.text(
    scene.name ? m.wrappedNameAndBrand({ name: ownDirection(scene.name), brand }) : brand,
    216,
    216,
    {
      size: 34,
      fit: 804,
      color: p.muted,
      mono: true,
    },
  );
  if (lead) {
    paint.box(60, 270, 600, 320, p.accent);
    paint.label(lead.label, 100, 338, p.ink, 520);
    paint.value(lead, 96, 492, 520, 196, p.ink);
    const sums = buckets(days, Math.min(12, Math.max(1, Math.ceil(days.length / 7))));
    const most = Math.max(...sums, 1);
    const step = 520 / Math.max(sums.length, 1);
    sums.forEach((sum, i) => {
      const height = 8 + (sum / most) * 46;
      paint.c.globalAlpha = sum === most ? 1 : 0.28;
      paint.c.fillStyle = p.ink;
      paint.c.beginPath();
      paint.c.rect(100 + i * step, 562 - height, step * 0.77, height);
      paint.c.fill();
    });
    paint.c.globalAlpha = 1;
    paint.place(0, lead.number, 50, 260, 620, 340);
  }
  if (side) {
    paint.box(680, 270, 340, 320, p.fg);
    paint.label(side.label, 714, 338, p.ink, 276);
    paint.value(side, 712, 470, 276, 124, p.ink);
    paint.text(side.note, 714, 534, { size: 36, fit: 276, color: p.ink });
    paint.place(1, side.number, 672, 260, 358, 340);
  }
  const looks: [string, string, string | undefined][] = [
    [p.cool, p.ink, undefined],
    [p.hot, p.ink, undefined],
    [p.tile, p.fg, p.line],
  ];
  rest.forEach((figure, i) => {
    const [fill, ink, stroke] = looks[i] ?? looks[2] ?? [p.tile, p.fg, p.line];
    const x = 60 + i * 326.7;
    paint.box(x, 610, 306.6, 240, fill, stroke);
    paint.label(figure.label, x + 30, 674, stroke ? p.muted : ink, 250);
    paint.value(figure, x + 28, 808, 250, 112, ink);
    paint.place(2 + i, figure.number, x - 8, 602, 322.6, 256);
  });
  models(paint);
  // With no model recorded, the day bars take the models' room so the picture keeps no empty band.
  dayGrid(paint, days, scene.read.models.length === 0 ? 300 : 110);
  paint.foot();
}

/** The models' shares as one bar with a legend, the top model named on the right. */
function models(paint: Painter) {
  const { p, scene } = paint;
  const list = scene.read.models;
  const top = list[0];
  if (!top) return;
  paint.label(m.wrappedLabelModels(), 60, 918, p.muted, 300);
  paint.text(top.name, 1020, 920, {
    size: 48,
    fit: 620,
    weight: 600,
    color: p.fg,
    align: "right",
  });
  // Four models by name, the rest as one share.
  const named = list.slice(0, 4).map((model) => ({ name: model.name, share: model.share }));
  const others = list.slice(4).reduce((sum, model) => sum + model.share, 0);
  if (others > 0) named.push({ name: m.wrappedOtherModels(), share: others });
  const colors = [p.accent, p.fg, p.cool, p.hot, p.muted];
  paint.c.save();
  paint.c.beginPath();
  paint.c.roundRect(60, 944, 960, 36, 6);
  paint.c.clip();
  let x = 60;
  named.forEach((model, i) => {
    const width = (960 * model.share) / 100;
    paint.c.fillStyle = colors[i] ?? p.muted;
    paint.c.fillRect(x, 944, Math.max(0, width - 4), 36);
    x += width;
  });
  paint.c.restore();
  let lx = 60;
  let ly = 1036;
  for (const [i, model] of named.entries()) {
    const words = m.wrappedModelShare({ name: model.name, share: formatShare(model.share) });
    const size = paint.fitted(words, { size: 30, fit: 860, color: p.fg, mono: true });
    paint.c.letterSpacing = `${0.06 * size}px`;
    const width = paint.c.measureText(words).width + 60;
    if (lx + width > 1040) {
      lx = 60;
      ly += 46;
      // Two lines of legend at most: the bar above still shows every share.
      if (ly > 1082) break;
    }
    paint.c.fillStyle = colors[i] ?? p.muted;
    paint.c.beginPath();
    paint.c.rect(lx, ly - 24, 24, 24);
    paint.c.fill();
    paint.text(words, lx + 36, ly, { size, color: p.fg, mono: true });
    lx += width;
  }
}

function formatShare(share: number): string {
  return formatNumber(share / 100, { style: "percent" });
}

/** Every drawn day: a bar each for a short record, otherwise a week per column. */
function dayGrid(paint: Painter, days: readonly number[], tallest = 110) {
  const { p } = paint;
  const most = Math.max(...days, 1);
  const short = days.length < 100;
  const columns = Math.ceil(days.length / 7);
  const step = short ? 960 / Math.max(days.length, 1) : Math.min(18.4, 960 / Math.max(columns, 1));
  days.forEach((count, i) => {
    const level = count / most;
    paint.c.fillStyle = count === most && count > 0 ? p.hot : count > 0 ? p.accent : p.fg;
    paint.c.globalAlpha =
      count === most && count > 0
        ? 1
        : count > 0
          ? (short ? 0.4 : 0.3) + (short ? 0.6 : 0.7) * level
          : short
            ? 0.12
            : 0.1;
    paint.c.beginPath();
    if (short) {
      const height = 10 + level * tallest;
      paint.c.roundRect(
        60 + i * step,
        1244 - height,
        Math.max(1, step - Math.min(6, step * 0.3)),
        height,
        0,
      );
    } else {
      const size = step * 0.7;
      paint.c.roundRect(
        63 + Math.floor(i / 7) * step,
        1124 + (i % 7) * 18,
        size,
        Math.min(13, size),
        0,
      );
    }
    paint.c.fill();
  });
  paint.c.globalAlpha = 1;
}

function ring(paint: Painter) {
  const { p, scene } = paint;
  const [lead, ...rest] = scene.figures;
  const drawn = drawnDays(scene.read);
  const days = drawn.map((day) => day.finished);
  const most = Math.max(...days, 1);
  const cx = 540;
  const cy = 596;
  const r0 = 236;
  paint.top(wrappedTitle(scene.read));
  paint.c.lineCap = "butt";
  paint.c.lineWidth = Math.min(16, 1240 / Math.max(days.length, 1));
  days.forEach((count, i) => {
    const a = (i / days.length) * 2 * Math.PI;
    const length = count ? 14 + (count / most) * 172 : 4;
    const s = Math.sin(a);
    const c = -Math.cos(a);
    paint.c.strokeStyle = count === most && count > 0 ? p.hot : p.accent;
    paint.c.globalAlpha =
      count === most && count > 0 ? 1 : count ? 0.3 + (0.7 * count) / most : 0.2;
    paint.c.beginPath();
    paint.c.moveTo(cx + s * r0, cy + c * r0);
    paint.c.lineTo(cx + s * (r0 + length), cy + c * (r0 + length));
    paint.c.stroke();
  });
  paint.c.globalAlpha = 1;
  const first = drawn[0];
  const middle = drawn[Math.floor(drawn.length / 2)];
  if (first) paint.label(monthName(first.date), cx, cy - r0 + 54, p.muted, 300, "center");
  if (middle && drawn.length >= 60 && monthName(middle.date) !== (first && monthName(first.date)))
    paint.label(monthName(middle.date), cx, cy + r0 - 28, p.muted, 300, "center");
  if (lead) {
    paint.value(lead, cx, cy + 44, 380, 170, p.fg, true);
    paint.text(lead.label, cx, cy + 100, { size: 40, fit: 380, color: p.muted, align: "center" });
    paint.place(0, lead.number, cx - 200, cy - 116, 400, 244);
  }
  paint.text(m.wrappedOneLinePerDay().toLocaleUpperCase(scene.lang), cx, 1062, {
    size: 28,
    fit: 900,
    color: p.muted,
    mono: true,
    align: "center",
  });
  paint.three(rest, 1, 1176, true);
  paint.foot();
}

/** The studio at its busiest moment, as cartridges laid out under the console. */
function studioTable(paint: Painter) {
  const { p, scene } = paint;
  const [lead, ...rest] = scene.figures;
  paint.top(m.wrappedOrbitTitle({ brand: m.wrappedBrand(), when: wrappedWhen(scene.read) }));
  paint.mark(540, 306, 104);
  // One cartridge per helper, at most forty so each keeps its shape.
  const studio = Math.max(1, Math.min(40, scene.read.peakStudio ?? 6));
  const columns = Math.min(studio, Math.max(4, Math.ceil(Math.sqrt(studio * 2.6))));
  const rows = Math.ceil(studio / columns);
  const cell = Math.min(150, 940 / columns, 330 / rows / 1.12);
  const width = cell * 0.74;
  const height = cell * 0.96;
  const colors = [p.accent, p.hot, p.accent, p.muted, p.accent];
  for (let i = 0; i < studio; i++) {
    const row = Math.floor(i / columns);
    const inRow = Math.min(columns, studio - row * columns);
    const x = 540 + ((i % columns) - (inRow - 1) / 2) * cell - width / 2;
    const y = 598 + (row - (rows - 1) / 2) * cell * 1.12 - height / 2;
    const color = colors[i % colors.length] ?? p.accent;
    paint.c.fillStyle = color;
    paint.c.beginPath();
    paint.c.roundRect(x, y, width, height, cell * 0.07);
    paint.c.fill();
    // Its label, and the teeth it clicks into a slot with.
    paint.c.fillStyle = p.deep;
    paint.c.fillRect(x + width * 0.16, y + height * 0.2, width * 0.68, height * 0.42);
    for (let tooth = 0; tooth < 4; tooth++)
      paint.c.fillRect(
        x + width * (0.2 + tooth * 0.17),
        y + height * 0.84,
        width * 0.09,
        height * 0.16,
      );
    paint.c.fillStyle = color;
    paint.c.fillRect(
      x + width * 0.28,
      y + height * 0.3,
      width * (0.2 + (i % 3) * 0.1),
      height * 0.06,
    );
    paint.c.fillRect(
      x + width * 0.28,
      y + height * 0.44,
      width * (0.4 - (i % 3) * 0.1),
      height * 0.06,
    );
  }
  if (lead) {
    const width = paint.value(lead, 52, 950, 420, 240, p.accent);
    const [one, two] =
      lead.number === "peak"
        ? [m.wrappedOrbitLineOne(), m.wrappedOrbitLineTwo()]
        : [lead.label, lead.note];
    const room = 1020 - (84 + width);
    paint.text(one, 84 + width, 872, { size: 62, fit: room, color: p.fg, title: true });
    paint.text(two, 84 + width, 946, { size: 62, fit: room, color: p.fg, title: true });
    // Peak studio always leads Studio table, so only a stand-in lead is a place to change.
    if (lead.number !== "peak") paint.place(0, lead.number, 36, 760, 1008, 220);
  }
  paint.c.strokeStyle = p.line;
  paint.c.lineWidth = 2;
  paint.c.beginPath();
  paint.c.moveTo(60, 1010);
  paint.c.lineTo(1020, 1010);
  paint.c.stroke();
  paint.three(rest, 1, 1120, false);
  paint.foot();
}

const LOOKS: Readonly<Record<WrappedLook, (paint: Painter) => void>> = {
  tiles,
  ring,
  // Its saved name is older than its picture.
  orbit: studioTable,
};

/** Draws `scene` on `canvas` at full size and answers where each number's place is. */
export function drawWrapped(canvas: HTMLCanvasElement, scene: WrappedScene): WrappedPlace[] {
  canvas.width = PICTURE_WIDTH;
  canvas.height = PICTURE_HEIGHT;
  const context = canvas.getContext("2d");
  if (!context) return [];
  const paint = new Painter(context, scene);
  paint.ground();
  LOOKS[scene.look](paint);
  return paint.places;
}
