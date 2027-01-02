import { RUNS_ON_THIS_MAC } from "@shared/repos";
import type { AutomaticPlacement } from "../placed/automaticPlacement";
import type { LineReach } from "../placed/lineWait";
import { WaitingMoves } from "../placed/waitingMoves";
import type { TaskService } from "../tasks/taskService";
import { keptOn } from "./lineKeep";
import type { StudioSupervisor } from "./studioSupervisor";

/**
 * The reach of the app's own moves for a wait into the studio
 * (docs/heavy-runs.md, "Waiting work that moves"), over the reach the line's
 * card reads. It also hands the move path the rule each of the app's own
 * moves is read against again before it lands.
 */
export function waitingMovesOf(options: {
  tasks: TaskService;
  studio: Pick<StudioSupervisor, "placement" | "moves">;
  automatic: Pick<AutomaticPlacement, "moveTarget">;
}): (reach: LineReach) => WaitingMoves {
  const { tasks, studio, automatic } = options;
  const kept = keptOn(tasks);
  return (reach) => {
    const moves = new WaitingMoves({
      ...reach,
      now: Date.now,
      task: (taskId) => tasks.get(taskId),
      active: () => tasks.listActive(),
      automatic: (record) => studio.placement.followsAutomatic(record),
      kept: (record) => kept(record.id, record.deviceId ?? null),
      movable: (record) => !studio.moves.eligibility.moveBlocker(record),
      clear: (record) => studio.moves.eligibility.moveWouldWaitFor(record.id).length === 0,
      choose: (record, to) => automatic.moveTarget(record, to),
      asked: (taskId, demand) => tasks.placement.waitMoveAsked(taskId, demand),
      move: (taskId, to, waited) =>
        studio.moves.requestComputerMove(
          taskId,
          to ?? RUNS_ON_THIS_MAC,
          "gm",
          [],
          false,
          undefined,
          { waited },
        ),
    });
    studio.moves.checksAppMoves((record, move) => moves.landing(record, move));
    return moves;
  };
}
