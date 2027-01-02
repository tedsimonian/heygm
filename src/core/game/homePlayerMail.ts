import type { GameView } from "@shared/game/path";
import type { PlayerMailView } from "@shared/game/playerPlaces";
import * as m from "@shared/i18n/messages.generated";
import type { CoreEventSink } from "../events";
import type { IntegrationsService } from "../integrations/service";
import { localTimeZone } from "../orchestrator/calendar";
import type { Scheduler } from "../orchestrator/scheduler";
import type { StudioSupervisor } from "../orchestrator/studioSupervisor";
import type { AppPaths } from "../paths";
import { jsonIn } from "../story/storyWriter";
import type { RepoRegistry } from "../workspace/repoRegistry";
import type { GamePaths } from "./gamePaths";
import { type GameTurns, middleModel } from "./gameTurns";
import { PlayerMail } from "./playerMail";
import { readNoteArg } from "./playerMailCard";
import { PlayerMailStore } from "./playerMailStore";
import { gatheredNoteTask, playerNoteTask, roundCheckTask } from "./smallChange";
import { steamReviewsSince } from "./steamReviews";

/** A full batch of messages from a slow model still ends. */
const SORT_TIMEOUT_MS = 4 * 60_000;
const PURPOSE = "player-messages";

/** Starts the work on one of a game's notes, from its page or from the GM's card. */
export function fixPlayerNote(
  { gamePaths, supervisor }: { gamePaths: GamePaths; supervisor: Pick<StudioSupervisor, "intake"> },
  repoId: string,
  noteId: string,
): Promise<GameView> {
  return gamePaths.fixNote(repoId, noteId, async (text, gathered) => {
    const { taskId } = await supervisor.intake.commission({
      ...(gathered ? gatheredNoteTask(gathered) : playerNoteTask(text)),
      repoId,
    });
    return { taskId };
  });
}

/** The person's answer to the card about their last round: a check for its one thing to fix, or none. */
export function answerRound(
  { gamePaths, supervisor }: { gamePaths: GamePaths; supervisor: Pick<StudioSupervisor, "intake"> },
  repoId: string,
  round: number,
  addCheck: boolean,
): Promise<GameView> {
  return gamePaths.answerRound(
    repoId,
    round,
    addCheck
      ? async (fix) => {
          const { taskId } = await supervisor.intake.commission({ ...roundCheckTask(fix), repoId });
          return { taskId };
        }
      : undefined,
  );
}

/** Home wiring for a game's player messages (docs/game-path.md, "Player messages"). */
export function startHomePlayerMail(options: {
  paths: Pick<AppPaths, "playerMailFile">;
  gamePaths: GamePaths;
  integrations: IntegrationsService;
  supervisor: Pick<StudioSupervisor, "cards" | "hostOps" | "intake">;
  gameTurns: GameTurns;
  /** Late-bound: Automation is built after this. */
  scheduler: () => Scheduler | undefined;
  repos: Pick<RepoRegistry, "projectOf">;
  /** Where Steam's reviews are read, beside a journey's stand-in. */
  steam?: string;
  emit: CoreEventSink;
  note: (text: string) => void;
  now: () => number;
}): PlayerMail {
  const { gamePaths, integrations, supervisor, gameTurns } = options;
  const { turns, recordUsage } = gameTurns;
  supervisor.hostOps.setPlayerNote((arg) => {
    const named = readNoteArg(arg);
    if (!named) return;
    fixPlayerNote({ gamePaths, supervisor }, named.repoId, named.noteId).catch((error: unknown) =>
      options.note(
        `${m.gameStartFailed()} ${error instanceof Error ? error.message : String(error)}`,
      ),
    );
  });
  return new PlayerMail({
    store: new PlayerMailStore(options.paths.playerMailFile),
    paths: gamePaths,
    integrations,
    steam: (app, since) =>
      steamReviewsSince(app, since, options.steam ? { base: options.steam } : {}),
    ask: async (instruction, text) => {
      const named = middleModel(gameTurns);
      if (!named) throw new Error(m.gameMailNoModel());
      const turn = await turns.turn({
        attribution: PURPOSE,
        instruction,
        text,
        signal: AbortSignal.timeout(SORT_TIMEOUT_MS),
        json: true,
        named,
        timeoutMs: SORT_TIMEOUT_MS,
      });
      for (const burned of [...(turn.usage ? [turn.usage] : []), ...(turn.observed ?? [])])
        recordUsage({ taskId: PURPOSE, ...burned });
      if ("failed" in turn) throw new Error(m.gameMailSortFailed());
      return jsonIn(turn.text);
    },
    rules: options.scheduler,
    projectOf: (repoId) => options.repos.projectOf(repoId)?.id,
    cards: supervisor.cards.hostCards,
    changed: (view: PlayerMailView) => options.emit("gm:game:mail-changed", view),
    now: options.now,
    timeZone: localTimeZone,
  });
}
