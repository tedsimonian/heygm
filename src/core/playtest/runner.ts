import type { PlaytestPlan } from "@shared/playtest";
import { CouldNotTell, now, pause, type RunningGame, type StartGame, within } from "./game";
import type { Measured } from "./judge";
import { findColor, isBlank, type Picture } from "./picture";

/**
 * Plays one plan against one started game and measures it (docs/playtest.md,
 * "The runner"). It says what was seen, never what it means: `judge` does.
 */

const LOOK_EVERY_MS = 30;
const SAMPLE_EVERY_MS = 100;
/** A game that does not answer for this long is frozen: a page's own questions wait on its game loop. */
const ANSWER_MS = 5_000;
const QUIT_MS = 5_000;

export type Played = Measured & { drawnBy: string };

// i18n-exempt: the report, served to the studio (docs/playtest.md)
export async function play(
  start: StartGame,
  input: { plan: PlaytestPlan; gameDir: string; signal: AbortSignal; withoutInput: boolean },
): Promise<Played> {
  const { plan, signal, withoutInput } = input;
  const asked = now();
  const game = await start({ plan, gameDir: input.gameDir, signal });
  const startedAt = game.startedAt ?? asked;
  const pictures = new Map<string, Picture>();
  const memory: Measured["memory"] = [];
  const waits: Measured["waits"] = [];
  let firstPictureAt: number | null = null;
  let stepsDone = 0;
  let doubt: string | null = null;
  let unanswered = false;
  let quit: Measured["quit"];
  let drawn: { name: string; graphicsCard: boolean | null } = { name: "", graphicsCard: null };

  const open = (): boolean => game.ended() === null && !signal.aborted;
  const sample = async (): Promise<void> => {
    // i18n-exempt: the report, served to the studio (docs/playtest.md)
    const mb = await within(game.memoryMb(), ANSWER_MS, "The game");
    if (mb !== null) memory.push({ at: now(), mb });
  };

  try {
    // A game may close between any two questions, so a miss here only means "look again".
    const deadline = startedAt + plan.limits.firstPictureMs;
    while (firstPictureAt === null && open() && now() < deadline) {
      const picture = await look(game).catch(() => null);
      if (picture && !isBlank(picture)) firstPictureAt = now();
      else await pause(LOOK_EVERY_MS);
    }
    if (firstPictureAt === null && open()) doubt = game.doubt?.() ?? null;
    if (firstPictureAt !== null) {
      // i18n-exempt: the report, served to the studio (docs/playtest.md)
      drawn = await within(game.drawnBy(), ANSWER_MS, "The game").catch(() => drawn);
      for (const step of plan.steps) {
        if (!open()) break;
        await playStep(game, step, { withoutInput, open, sample });
        if (!open()) break;
        if (step.waitFor) {
          const { waitFor } = step;
          const from = now();
          let found = false;
          while (!found && open() && now() < from + waitFor.withinMs) {
            // A game may answer nothing while it loads; its limit decides, not one silence.
            await sample().catch((error: unknown) => {
              if (error instanceof CouldNotTell) throw error;
            });
            const picture = await look(game).catch(() => null);
            found = picture !== null && findColor(picture, waitFor) !== null;
            if (!found) await pause(LOOK_EVERY_MS);
          }
          waits.push({ id: waitFor.id, from, to: now(), found });
          if (!found) break;
        }
        if (step.picture)
          // i18n-exempt: the report, served to the studio (docs/playtest.md)
          pictures.set(step.picture, await within(game.picture(), ANSWER_MS, "The game"));
        stepsDone++;
      }
    }
  } catch (error) {
    // Let the way the game ended arrive before blaming anything else.
    await pause(200);
    if (game.ended() === null) {
      if (error instanceof CouldNotTell) doubt = error.message;
      else if (/did not answer/.test(String(error))) unanswered = true;
      else {
        // i18n-exempt: the report, served to the studio (docs/playtest.md)
        doubt = `The test could not go on: ${error instanceof Error ? error.message : String(error)}.`;
      }
    }
  }
  // i18n-exempt: the report, served to the studio (docs/playtest.md)
  if (signal.aborted && game.ended() === null) doubt = "The test was stopped before its end.";
  const endedAt = now();
  await game.settle?.().catch(() => {});
  const end = game.ended();
  const frames = game.frames();
  const looksPerSecond = game.looksPerSecond?.() ?? null;
  try {
    if (plan.quitKey && !withoutInput && !end && !doubt && !unanswered && firstPictureAt !== null) {
      await game.key(plan.quitKey, true).catch(() => {});
      await pause(80);
      await game.key(plan.quitKey, false).catch(() => {});
      const until = now() + QUIT_MS;
      while (game.ended() === null && now() < until) await pause(LOOK_EVERY_MS);
      const closed = game.ended();
      const unsure = game.doubt?.() ?? null;
      quit = closed ? { code: closed.code } : unsure === null ? null : { doubt: unsure };
    }
  } finally {
    await game.stop();
  }
  return {
    startedAt,
    firstPictureAt,
    endedAt,
    end,
    doubt,
    unanswered,
    stepsDone,
    waits,
    frames: frames === null ? null : [...frames],
    looksPerSecond,
    memory,
    pictures,
    log: game.log(),
    outside: game.outside?.() ?? [],
    graphicsCard: drawn.graphicsCard,
    drawnBy: drawn.name,
    quit,
  };
}

async function look(game: RunningGame): Promise<Picture | null> {
  return within(
    game.ready().then((ready) => (ready ? game.picture() : null)),
    ANSWER_MS,
    // i18n-exempt: the report, served to the studio (docs/playtest.md)
    "The game",
  );
}

async function playStep(
  game: RunningGame,
  step: PlaytestPlan["steps"][number],
  how: { withoutInput: boolean; open: () => boolean; sample: () => Promise<void> },
): Promise<void> {
  const until = now() + step.forMs;
  const { key, press } = how.withoutInput ? {} : step;
  if (key) await game.key(key, true);
  if (press) await game.press(press, true);
  try {
    while (how.open() && now() < until) {
      const next = now() + SAMPLE_EVERY_MS;
      await how.sample();
      await pause(Math.min(next, until) - now());
    }
  } finally {
    // Always let go, whatever happened while it was held.
    if (press) await game.press(press, false).catch(() => {});
    if (key) await game.key(key, false).catch(() => {});
  }
}
