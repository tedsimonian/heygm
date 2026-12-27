/**
 * The design system's token scale, as data.
 *
 * The tokens themselves have one home: `src/renderer/src/design/tokens/*.css`
 * (the design skill owns the rules; the CSS is the implementation). Code that
 * has to REASON about a token - the personal-panel lint naming the nearest
 * token for a raw value - cannot read a stylesheet, so this table mirrors the
 * scale and `designTokens.test.ts` parses the CSS and fails the moment the two
 * drift. Nothing here is a second source of truth: it is the same numbers,
 * readable from Node.
 */

export type ColorToken = { readonly name: string; readonly dark: string; readonly light: string };
export type ScaleToken = { readonly name: string; readonly px: number };

/** Every color token that resolves to a literal color in both themes. */
export const COLOR_TOKENS: readonly ColorToken[] = [
  { name: "--bg-0", dark: "#1a171d", light: "#f3efee" },
  { name: "--material-tint", dark: "rgba(26, 23, 29, 1)", light: "rgba(243, 239, 238, 1)" },
  { name: "--bg-1", dark: "#232026", light: "#faf6f2" },
  { name: "--bg-2", dark: "#2c2830", light: "#fffdf8" },
  { name: "--bg-3", dark: "#3a3540", light: "#ebe4e0" },
  { name: "--line-1", dark: "rgba(246, 240, 234, 0.16)", light: "rgba(47, 38, 48, 0.18)" },
  { name: "--line-2", dark: "rgba(246, 240, 234, 0.28)", light: "rgba(47, 38, 48, 0.34)" },
  { name: "--fg-1", dark: "#f6f0ea", light: "#2a212c" },
  { name: "--fg-2", dark: "#c8bfc9", light: "#5e525f" },
  { name: "--fg-3", dark: "#a297a6", light: "#6e6270" },
  { name: "--accent", dark: "#7fd8b5", light: "#0f6b4c" },
  { name: "--accent-strong", dark: "#5cc49c", light: "#0a5139" },
  { name: "--accent-hover", dark: "#9be3c7", light: "#0a5139" },
  { name: "--accent-dim", dark: "rgba(127, 216, 181, 0.14)", light: "rgba(15, 107, 76, 0.1)" },
  { name: "--accent-glow", dark: "rgba(127, 216, 181, 0.35)", light: "rgba(15, 107, 76, 0.25)" },
  { name: "--on-accent", dark: "#1a171d", light: "#ffffff" },
  { name: "--button-main", dark: "#ffc83d", light: "#ffc83d" },
  { name: "--button-main-hover", dark: "#ffd566", light: "#f5b92a" },
  { name: "--on-button-main", dark: "#2a212c", light: "#2a212c" },
  { name: "--ok", dark: "#7fd8b5", light: "#0f6b4c" },
  { name: "--ok-dim", dark: "rgba(127, 216, 181, 0.14)", light: "rgba(15, 107, 76, 0.1)" },
  { name: "--hot", dark: "#a3c2ff", light: "#2557a8" },
  { name: "--hot-dim", dark: "rgba(163, 194, 255, 0.14)", light: "rgba(37, 87, 168, 0.1)" },
  { name: "--hot-glow", dark: "rgba(163, 194, 255, 0.35)", light: "rgba(37, 87, 168, 0.25)" },
  { name: "--warn", dark: "#ffc83d", light: "#8a5a00" },
  { name: "--warn-dim", dark: "rgba(255, 200, 61, 0.14)", light: "rgba(138, 90, 0, 0.12)" },
  { name: "--danger", dark: "#ffb0a3", light: "#b3261a" },
  { name: "--danger-dim", dark: "rgba(255, 176, 163, 0.14)", light: "rgba(179, 38, 26, 0.1)" },
  { name: "--captain", dark: "#e0b8f0", light: "#7a3f96" },
  { name: "--captain-dim", dark: "rgba(224, 184, 240, 0.14)", light: "rgba(122, 63, 150, 0.1)" },
  { name: "--idle", dark: "#8d8494", light: "#8f8492" },
  { name: "--slot-premium", dark: "#ff9dab", light: "#b83a56" },
  { name: "--slot-high", dark: "#ffc83d", light: "#9a6500" },
  { name: "--slot-medium", dark: "#a3c2ff", light: "#2557a8" },
  { name: "--slot-low", dark: "#a297a6", light: "#776a78" },
  { name: "--wire-accent", dark: "#7fd8b5", light: "#0f6b4c" },
  { name: "--wire-hot", dark: "#a3c2ff", light: "#2557a8" },
  { name: "--wire-dim", dark: "#5f5668", light: "#c4b9c2" },
];

export const TEXT_SIZE_TOKENS: readonly ScaleToken[] = [
  { name: "--text-xs", px: 14 },
  { name: "--text-sm", px: 14 },
  { name: "--text-base", px: 15 },
  { name: "--text-md", px: 16 },
  { name: "--text-lg", px: 19 },
  { name: "--text-xl", px: 26 },
  { name: "--text-display", px: 40 },
];

export const SPACE_TOKENS: readonly ScaleToken[] = [
  { name: "--space-1", px: 4 },
  { name: "--space-2", px: 8 },
  { name: "--space-3", px: 12 },
  { name: "--space-4", px: 16 },
  { name: "--space-5", px: 24 },
  { name: "--space-6", px: 32 },
  { name: "--space-7", px: 48 },
  { name: "--space-8", px: 64 },
  { name: "--space-9", px: 96 },
];

export const RADIUS_TOKENS: readonly ScaleToken[] = [
  { name: "--radius-xs", px: 3 },
  { name: "--radius-s", px: 6 },
  { name: "--radius-m", px: 10 },
  { name: "--radius-l", px: 16 },
  { name: "--radius-pill", px: 999 },
];

/** The shadow scale, by the blur radius that separates its rungs. */
export const SHADOW_TOKENS: readonly ScaleToken[] = [
  { name: "--shadow-1", px: 2 },
  { name: "--shadow-2", px: 30 },
  { name: "--shadow-card", px: 40 },
];

/**
 * The accent family. "One accent per panel" counts these: a panel that lights
 * two different families is lighting two things at once (design skill, VISUAL
 * FOUNDATIONS). `--ok` is the same ice cyan as `--accent` but says state, so
 * it is counted with the state colors, not here.
 */
export const ACCENT_TOKENS: readonly string[] = [
  "--accent",
  "--accent-strong",
  "--accent-hover",
  "--accent-dim",
  "--accent-glow",
  "--hot",
  "--hot-dim",
  "--hot-glow",
  "--captain",
  "--captain-dim",
];

/** The accent family a token belongs to, for the one-accent count. */
export function accentFamilyOf(token: string): string | undefined {
  if (token.startsWith("--accent")) return "accent";
  if (token.startsWith("--hot")) return "hot";
  if (token.startsWith("--captain")) return "captain";
  return undefined;
}

type Rgb = { r: number; g: number; b: number };

/** `#abc`, `#aabbcc`, `#aabbccdd`, `rgb(...)`, `rgba(...)` - else undefined. */
export function parseColor(value: string): Rgb | undefined {
  const text = value.trim();
  const hex = /^#([0-9a-f]{3,8})$/i.exec(text);
  if (hex?.[1]) {
    const digits = hex[1];
    const expand = (part: string) => Number.parseInt(part.repeat(2 / part.length), 16);
    if (digits.length === 3 || digits.length === 4) {
      return {
        r: expand(digits[0] as string),
        g: expand(digits[1] as string),
        b: expand(digits[2] as string),
      };
    }
    if (digits.length === 6 || digits.length === 8) {
      return {
        r: Number.parseInt(digits.slice(0, 2), 16),
        g: Number.parseInt(digits.slice(2, 4), 16),
        b: Number.parseInt(digits.slice(4, 6), 16),
      };
    }
    return undefined;
  }
  const rgb = /^rgba?\(([^)]+)\)$/i.exec(text);
  if (!rgb?.[1]) return undefined;
  const parts = rgb[1]
    .split(/[\s,/]+/)
    .filter(Boolean)
    .map(Number);
  const [r, g, b] = parts;
  if (r === undefined || g === undefined || b === undefined) return undefined;
  if ([r, g, b].some(Number.isNaN)) return undefined;
  return { r, g, b };
}

/**
 * The token whose color sits closest to a raw one, in either theme. Plain
 * RGB distance: the lint only has to name a candidate the author recognises,
 * never to prove a perceptual match.
 */
export function nearestColorToken(value: string): string | undefined {
  const target = parseColor(value);
  if (!target) return undefined;
  let best: { name: string; distance: number } | undefined;
  for (const token of COLOR_TOKENS) {
    for (const themed of [token.dark, token.light]) {
      const candidate = parseColor(themed);
      if (!candidate) continue;
      const distance =
        (candidate.r - target.r) ** 2 +
        (candidate.g - target.g) ** 2 +
        (candidate.b - target.b) ** 2;
      if (!best || distance < best.distance) best = { name: token.name, distance };
    }
  }
  return best?.name;
}

function nearestOnScale(scale: readonly ScaleToken[], px: number): string {
  let best = scale[0] as ScaleToken;
  for (const token of scale) {
    if (Math.abs(token.px - px) < Math.abs(best.px - px)) best = token;
  }
  return best.name;
}

export function nearestTextSizeToken(px: number): string {
  // Micro labels are drawn at the size of metadata, and the name that says
  // metadata is the one to suggest for that size.
  const nearest = nearestOnScale(TEXT_SIZE_TOKENS, px);
  const size = TEXT_SIZE_TOKENS.find(({ name }) => name === nearest)?.px;
  return TEXT_SIZE_TOKENS.findLast((token) => token.px === size)?.name ?? nearest;
}

export function nearestRadiusToken(px: number): string {
  return nearestOnScale(RADIUS_TOKENS, px);
}

export function nearestSpaceToken(px: number): string {
  return nearestOnScale(SPACE_TOKENS, px);
}

/** A raw box-shadow's nearest rung, keyed on its largest blur radius. */
export function nearestShadowToken(value: string): string {
  const blurs = [...value.matchAll(/(-?\d+(?:\.\d+)?)px/g)].map((match) => Number(match[1]));
  const blur = blurs.length > 0 ? Math.max(...blurs.map(Math.abs)) : 0;
  return nearestOnScale(SHADOW_TOKENS, blur);
}

export function isRadiusOnScale(px: number): boolean {
  return RADIUS_TOKENS.some((token) => token.px === px);
}
