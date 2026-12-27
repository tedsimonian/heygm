import type { StageFrame } from "./stageFrame";

/**
 * Framing the crew scene to the room the rails' reservations leave
 * (INF-8767's approved plan). docs/crew-stage.md, "The room the panels leave", says
 * what each rail reserves. `sceneHeightFit` gives the fit to the window's
 * height; the width comes from the room.
 */

/** How far the scene reaches each side of the first mate's center, scene px, clear air included. */
export type SceneReach = { left: number; right: number };

/**
 * Where the first mate goes when the panels are uneven: `slide` moves it
 * the least distance that keeps the scene in the room (the captain's
 * answer); `keep` leaves it at the window's center and shrinks further.
 */
export type FirstMatePlace = "slide" | "keep";

export type SceneFrameInput = {
  /** The window's width, px. */
  width: number;
  /** Px each rail reserves from the window's side. */
  rails: { left: number; right: number };
  reach: SceneReach;
  /** The fit to the window's height, already at or over its floor where it has one. */
  heightFit: number;
  firstMate?: FirstMatePlace;
};

/** The scene's scale, and how far the first mate sits right of the window's center, px. */
export type SceneFrame = { scale: number; offset: number };

/** The scene never shrinks below this share of its size. */
export const MIN_FIT = 0.18;

/**
 * The scene's scale and the first mate's place in the room. The scale is the
 * smallest of the height fit and the room's width over the scene's,
 * never under the floor from the width; then `slide` moves the first mate
 * from the window's center only as far as keeps the whole scene inside the
 * room, and centers the scene in the room when even the floor cannot fit it.
 */
export function frameScene(input: SceneFrameInput): SceneFrame {
  const { width, rails, reach, heightFit } = input;
  const firstMate = input.firstMate ?? "slide";
  const left = Math.max(0, reach.left);
  const right = Math.max(0, reach.right);
  const mid = width / 2;
  const roomLeft = rails.left;
  const roomRight = width - rails.right;
  const room = Math.max(0, roomRight - roomLeft);
  let widthFit = Number.POSITIVE_INFINITY;
  if (firstMate === "slide") {
    if (left + right > 0) widthFit = room / (left + right);
  } else {
    if (left > 0) widthFit = Math.min(widthFit, Math.max(0, mid - roomLeft) / left);
    if (right > 0) widthFit = Math.min(widthFit, Math.max(0, roomRight - mid) / right);
  }
  const scale = Math.min(heightFit, Math.max(MIN_FIT, widthFit));
  if (firstMate === "keep") return { scale, offset: 0 };
  const lo = roomLeft + left * scale - mid;
  const hi = roomRight - right * scale - mid;
  const offset = lo <= hi ? Math.min(Math.max(0, lo), hi) : (lo + hi) / 2;
  return { scale, offset };
}

/**
 * The same framing for the stylesheet, under the scene's own custom
 * properties (CrewStage.tsx, ./scene.css): `--crew-room-left` and
 * `--crew-room-right`, which glide as a rail opens or folds, and
 * `--crew-reach-left` and `--crew-reach-right`, which the loop writes. A
 * still frame under reduced motion keeps fitting as the window or a panel
 * changes. Only the app's own place for the first mate, slide, has a stylesheet form.
 */
export function frameSceneScaleCss(heightFit: string): string {
  const room = "(100vw - var(--crew-room-left) - var(--crew-room-right))";
  // The added hair keeps an empty scene's division finite.
  const across = "(var(--crew-reach-left) + var(--crew-reach-right) + 0.001px)";
  return `min(${heightFit}, max(${MIN_FIT}, ${room} / ${across}))`;
}

/** `frameScene`'s slide for the stylesheet, px right of the window's center, from `--crew-rest-scale`. */
export const FRAME_SCENE_OFFSET_CSS = (() => {
  const lo = "(var(--crew-room-left) + var(--crew-reach-left) * var(--crew-rest-scale) - 50vw)";
  const hi = "(50vw - var(--crew-room-right) - var(--crew-reach-right) * var(--crew-rest-scale))";
  const middle = `((${lo} + ${hi}) / 2)`;
  // CSS clamp lets its lower bound win when the bounds cross; widening both
  // to the middle makes the crossed case the room's middle, as frameScene does.
  return `clamp(min(${lo}, ${middle}), 0px, max(${hi}, ${middle}))`;
})();

/** The stage's square round the GM. */
export const CREW_FIT = { extentPx: 560 } as const;

/**
 * The window height the scene leaves to the top bar, the facts, the row that goes
 * on with the game and the message box, px. The smallest window sets the message box lower (design/styles.css),
 * so it needs less; from there the need grows until the box stands where it
 * stands in every taller window.
 */
const RESERVE = { least: 248, most: 308, from: 640, grows: 0.28 } as const;
/** What the pager of a crew with more computers than one page takes from the scene, px: as much over it as under it, so the GM stays in the middle. */
const PAGER = 60;
export const reservedIn = (height: number, paged = false): number =>
  (paged ? PAGER : 0) +
  Math.min(
    RESERVE.most,
    Math.max(RESERVE.least, RESERVE.least + (height - RESERVE.from) * RESERVE.grows),
  );
/** The pager's top edge, px under the scene's middle: between the front computers' names and the facts, which stand higher in a taller window. */
export const pagerUnder = (height: number): number =>
  (height - reservedIn(height, true) + PAGER) / 2 - 14 - 0.3 * (reservedIn(height) - RESERVE.least);
const RESERVED_CSS = `clamp(${RESERVE.least}px, ${RESERVE.least}px + (100vh - ${RESERVE.from}px) * ${RESERVE.grows}, ${RESERVE.most}px)`;

/**
 * What the last messages and a growing message take from the scene, for the
 * stylesheet: the board makes room for them, from below. The facts' own share
 * of `--prompt-rise` is in `reservedIn` already.
 */
export const LANE_CSS = "max(0px, var(--prompt-rise, 0px) - 14px)";

/** How far the scene shrinks for the window's height less `lane` (`LANE_CSS`), never under the floor. */
export function sceneHeightFit(
  scene: StageFrame["scene"],
  height: number,
  paged = false,
  lane = 0,
): number {
  const room = height - reservedIn(height, paged) - lane;
  return Math.max(MIN_FIT, Math.min(1, room / (2 * scene.halfHeight)));
}

/** `sceneHeightFit` for the stylesheet, so a still frame keeps fitting as the window changes. */
export function sceneHeightFitCss(scene: StageFrame["scene"], paged = false): string {
  const height = Math.round(2 * scene.halfHeight);
  return `max(${MIN_FIT}, min(1, (100vh - ${RESERVED_CSS} - ${paged ? PAGER : 0}px - var(--crew-lane, 0px)) / ${height}px))`;
}

/**
 * The room and the reach as the scene's own glide has reached them
 * (./scene.css): the px each rail holding an expanded panel takes, how
 * far the scene reaches each side, and what the last messages take. The stylesheet fits and slides the scene
 * from the same values, so the hit tests read what is drawn.
 */
export function sceneGlide(wrap: HTMLElement | null): {
  rails: SceneReach;
  reach: SceneReach;
  lane: number;
} {
  if (!wrap) return { rails: { left: 0, right: 0 }, reach: { left: 0, right: 0 }, lane: 0 };
  const styles = getComputedStyle(wrap);
  const read = (name: string) => {
    const value = Number.parseFloat(styles.getPropertyValue(name));
    return Number.isFinite(value) ? value : 0;
  };
  return {
    rails: { left: read("--crew-room-left"), right: read("--crew-room-right") },
    reach: { left: read("--crew-reach-left"), right: read("--crew-reach-right") },
    lane: read("--crew-lane"),
  };
}

/** The rails' room as the stylesheet sets it, before the scene's glide. */
export function roomKeyOf(wrap: HTMLElement | null): string {
  if (!wrap) return "";
  const styles = getComputedStyle(wrap);
  return `${styles.getPropertyValue("--crew-stage-rail-left")}:${styles.getPropertyValue("--crew-stage-rail-right")}`;
}
