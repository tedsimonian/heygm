import type { StudioWord } from "@shared/firstRun";
import * as m from "@shared/i18n/messages.generated";
import type { StudioMember } from "./roster";

/**
 * The helper's state words (person's call of 2026-10-01, task earlier task;
 * docs/first-launch.md "The helper's state words"): for someone new, a word
 * directly under a helper says what its color means - "Working" while ember,
 * "Idle" once cyan - and each word is taught once per profile.
 *
 * A word counts as taught only when it was shown in full: `shownMs` at full
 * strength with the stage visible. Anything that cuts a showing short (the
 * helper closes or leaves, its color changes, a card covers the stage, its
 * summary opens, the window is hidden, nobody is at the computer) cancels it
 * and writes nothing, and the word is offered again on the next helper that
 * qualifies.
 *
 * DOM-free and time-injected, like the character machine. The caller feeds
 * it the painted frames on a clock and reads the one word to draw.
 */
export const STUDIO_STATE_WORD = {
  words: {
    get working() {
      return m.studioStateWorking();
    },
    get idle() {
      return m.studioStateIdle();
    },
  } satisfies Record<StudioWord, string>,
  /** A helper must have held its settled state this long before a word appears. */
  holdMs: 1000,
  /** A showing counts after this long at full strength. */
  shownMs: 6000,
  /** The fade in is the design system's --dur-med; the fade out its --dur-slow. */
  fadeInMs: 360,
  fadeOutMs: 700,
  /** Its top edge sits this far under the solid's edge, px. */
  gapPx: 4,
  /** A gap between two reads longer than this is a stall (a hidden window), not time seen. */
  stallMs: 1500,
} as const;

/** What the rule reads of a helper. */
export type StateWordStudio = Pick<
  StudioMember,
  "id" | "status" | "phase" | "activityUnknown" | "asks"
>;

export type StateWordInput = {
  now: number;
  studio: readonly StateWordStudio[];
  /** Words already taught on this profile. */
  taught: Readonly<Record<StudioWord, boolean>>;
  /** The home stage is uncovered, the window is showing and someone is at the computer. */
  visible: boolean;
  /** The helper whose summary is open, if any. */
  summaryOf: string | null;
};

export type StateWordState = {
  /** When each helper began holding its settled state. */
  held: Readonly<Record<string, { word: StudioWord; since: number }>>;
  showing: { id: string; word: StudioWord; since: number } | null;
  /** A showing that just ended, still fading out. */
  leaving: { id: string; word: StudioWord; since: number } | null;
  lastAt: number | null;
};

export const NO_STATE_WORD: StateWordState = {
  held: {},
  showing: null,
  leaving: null,
  lastAt: null,
};

/** What to draw: the helper carrying a word, which word, and whether it is fading in. */
export type StateWordView = { id: string; word: StudioWord; on: boolean };

export type StateWordStep = {
  state: StateWordState;
  view: StateWordView | null;
  /** Set once, on the read that completes a showing. */
  taught: StudioWord | null;
};

/** The word a helper could carry now: in its place, in a state that is known, and with no question of its own to show. */
const settledWord = (studio: StateWordStudio): StudioWord | null =>
  studio.phase === "landed" && !studio.activityUnknown && !studio.asks ? studio.status : null;

export function stepStateWord(state: StateWordState, input: StateWordInput): StateWordStep {
  const { now } = input;
  const stalled = state.lastAt !== null && now - state.lastAt > STUDIO_STATE_WORD.stallMs;
  const eligible = new Map<string, StudioWord>();
  for (const studio of input.studio) {
    const word = settledWord(studio);
    if (word !== null && !input.taught[word]) eligible.set(studio.id, word);
  }
  const held: Record<string, { word: StudioWord; since: number }> = {};
  for (const [id, word] of eligible) {
    const before = state.held[id];
    held[id] = before && before.word === word && !stalled ? before : { word, since: now };
  }

  let showing = state.showing;
  let leaving = state.leaving;
  let taught: StudioWord | null = null;
  if (leaving && now >= leaving.since + STUDIO_STATE_WORD.fadeOutMs) leaving = null;
  if (showing) {
    const cut =
      stalled ||
      !input.visible ||
      input.summaryOf === showing.id ||
      eligible.get(showing.id) !== showing.word;
    if (cut) {
      leaving = { ...showing, since: now };
      showing = null;
    } else if (now - showing.since >= STUDIO_STATE_WORD.shownMs) {
      leaving = { ...showing, since: now };
      taught = showing.word;
      showing = null;
    }
  }
  if (!showing && taught === null && input.visible) {
    // The earliest helper in the state carries the word; the roster's order is its age.
    for (const studio of input.studio) {
      const mine = held[studio.id];
      if (mine && input.summaryOf !== studio.id && now - mine.since >= STUDIO_STATE_WORD.holdMs) {
        showing = { id: studio.id, word: mine.word, since: now };
        leaving = leaving?.id === studio.id ? null : leaving;
        break;
      }
    }
  }
  const view = showing
    ? { id: showing.id, word: showing.word, on: true }
    : leaving
      ? { id: leaving.id, word: leaving.word, on: false }
      : null;
  return { state: { held, showing, leaving, lastAt: now }, view, taught };
}

/**
 * Where the word's anchor sits, in the formation's own pixels: the top
 * of the cartridge, clear of the area's name under it.
 */
export function studioStateWordPlacement(
  frame: { x: number; y: number; size: number },
  extent: number,
) {
  return { x: extent / 2 + frame.x, y: extent / 2 + frame.y - frame.size * 0.56 };
}
