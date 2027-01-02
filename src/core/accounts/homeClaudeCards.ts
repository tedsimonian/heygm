import type { GmEvent } from "@shared/events";
import { said, saidLine } from "@shared/i18n/said";
import type { StudioSupervisor } from "../orchestrator/studioSupervisor";
import type { Router } from "../routing/router";
import type { TaskService } from "../tasks/taskService";
import { startClaudeAccountCards } from "./claudeAccountCardsHost";

type Deps = Parameters<typeof startClaudeAccountCards>[0];

/**
 * The Claude accounts' own cards (docs/claude-client.md), one per computer
 * over the computer port: the one sign-in an account connected before the
 * update is asked for, the move by itself of work on a Claude account that
 * ran out, and the offer to move waiting work, each onto an account its
 * project allows.
 */
export function startHomeClaudeCards({
  computerIds,
  computers,
  selectors,
  tasks,
  boundAccount,
  waitsToRun,
  router,
  supervisor,
  ticker,
  broadcastEvent,
  offerAnswers,
}: {
  computerIds: Deps["computerIds"];
  computers: Deps["computers"];
  selectors: Deps["selectors"];
  tasks: TaskService;
  boundAccount: Deps["boundAccount"];
  waitsToRun: Deps["waitsToRun"];
  router: Pick<Router, "servedChoice">;
  supervisor: Pick<StudioSupervisor, "moves" | "cards">;
  ticker: Deps["ticker"];
  broadcastEvent: (event: GmEvent) => void;
  offerAnswers?: Deps["offerAnswers"];
}) {
  const cards = startClaudeAccountCards({
    computerIds,
    computers,
    selectors,
    tasks,
    boundAccount,
    waitsToRun,
    servedModel: (taskId) => router.servedChoice(taskId)?.model,
    switchAccount: (taskId, accountId, ranOut) =>
      supervisor.moves.switchAccount(taskId, accountId, ranOut),
    couldNotMove: (taskId, from, error) =>
      broadcastEvent({
        type: "gm_note",
        ...saidLine(
          said("helperClaudeRunOutMoveFailed", {
            from,
            detail: error instanceof Error ? error.message : String(error),
          }),
        ),
        taskId,
      }),
    cards: supervisor.cards.hostCards,
    offerAnswers,
    ticker,
    readFacts: (read) => tasks.readProjection(read),
  });
  tasks.onChange(cards.tasksChanged);
  return cards;
}
