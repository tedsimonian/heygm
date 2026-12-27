import type { PlaytestKey, PlaytestPlan } from "@shared/playtest";
import { playtestPlanSchema } from "@shared/playtest";
import type { HostPlaytestPages } from "../host";
import { pause, type RunningGame } from "../playtest/game";
import { changedPart, isBlank, type Picture } from "../playtest/picture";
import { webGames } from "../playtest/webGame";

const OPENS_WITHIN_MS = 15_000;
/** Long enough for a title to fade in, or for a game to break in its first second. */
const LOOK_AFTER_MS = 2_000;
/** Less than this much of the picture differs when a press changed nothing. */
const SAME = 0.05;

/**
 * One picture of a web game in play, or null when it does not run: it never
 * opens, breaks, or shows one color. No model looks at it. The game runs in
 * the playtester's hidden page, which reaches nothing but the game's own
 * files. A title screen is left the way a player tries first.
 */
export async function pictureOf(pages: HostPlaytestPages, folder: string): Promise<Picture | null> {
  const plan: PlaytestPlan = playtestPlanSchema.parse({
    name: "diary",
    target: "web",
    start: { folder: "." },
    seed: null,
    steps: [{ picture: "now" }],
  });
  const game = await webGames(pages)({
    plan,
    gameDir: folder,
    signal: new AbortController().signal,
  });
  try {
    const opens = Date.now() + OPENS_WITHIN_MS;
    while (!(await game.ready())) {
      if (broke(game) || Date.now() > opens) return null;
      await pause(100);
    }
    const first = await after(game);
    if (!first) return null;
    await tap(game, "Enter");
    await tap(game, "Space");
    await game.press({ x: 0.5, y: 0.5 }, true);
    await pause(80);
    await game.press({ x: 0.5, y: 0.5 }, false);
    let last = await after(game);
    if (last && changedPart(first, last) < SAME) {
      // The start is a button somewhere else: the first one Tab reaches.
      await tap(game, "Tab");
      await tap(game, "Space");
      last = await after(game);
    }
    if (!last) return null;
    // The way from a title into the game may pass through a dark moment.
    return [last, first].find((picture) => !isBlank(picture)) ?? null;
  } finally {
    await game.stop();
  }
}

// i18n-exempt: how the hidden page's log begins such a line, never shown
const BROKE = "Uncaught error";
const broke = (game: RunningGame): boolean =>
  game.ended() !== null || game.log().some((line) => line.startsWith(BROKE));

async function after(game: RunningGame): Promise<Picture | null> {
  await pause(LOOK_AFTER_MS);
  return broke(game) ? null : game.picture();
}

async function tap(game: RunningGame, key: PlaytestKey): Promise<void> {
  await game.key(key, true);
  await pause(80);
  await game.key(key, false);
}
