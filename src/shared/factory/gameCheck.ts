import type { GameCheckKind } from "./gameMap";

/**
 * What one check found. Only `passed` is proof: a check that did not run is
 * `not-tested`, and one whose answer cannot be trusted is `could-not-tell`.
 */
export const GAME_CHECK_RESULTS = ["passed", "failed", "could-not-tell", "not-tested"] as const;
export type GameCheckResult = (typeof GAME_CHECK_RESULTS)[number];

export type GameCheckRow = {
  id: string;
  kind: GameCheckKind;
  what: string;
  result: GameCheckResult;
  /** Why it is not a pass, for the crewmate. */
  why?: string;
  /** The end of what the command printed, kept when it did not pass. */
  output?: string;
};

/** The row HeyGM adds itself when a map has no check that plays the game. */
export const NOT_PLAYED_ROW = "nobody-played";

/**
 * What the basic check looks for in a game with no map (docs/game-map.md,
 * "A game with no map"). Each is a row's id, and the card words it.
 */
export const BASIC_CHECKS = ["opens", "answers", "shows", "clean-log", "own-files"] as const;
export type BasicCheckId = (typeof BASIC_CHECKS)[number];

/** Whether the basic check opened the game, or why it did not. */
export type BasicOutcome = "ran" | "no-page" | "elsewhere" | "not-opened";

/** The checks HeyGM itself ran on one committed version of a game (docs/game-map.md). */
export type GameCheck = {
  /** The commit it is about; it says nothing about any other. */
  head: string;
  at: number;
  rows: GameCheckRow[];
  /** Set on a game with no map: these rows are HeyGM's own basic check. */
  basic?: BasicOutcome;
};

/** The weakest answer among the rows, so one untested part is never hidden by the passes around it. */
export function gameCheckVerdict(check: Pick<GameCheck, "rows">): GameCheckResult {
  const found = new Set(check.rows.map((row) => row.result));
  if (found.has("failed")) return "failed";
  if (found.has("could-not-tell")) return "could-not-tell";
  return found.has("not-tested") || check.rows.length === 0 ? "not-tested" : "passed";
}

/** Whether nothing played the game: no check that plays it passed or failed. */
export function gameNotPlayed(check: Pick<GameCheck, "rows">): boolean {
  return !check.rows.some(
    (row) => row.kind === "play" && (row.result === "passed" || row.result === "failed"),
  );
}
