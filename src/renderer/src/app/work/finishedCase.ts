import { useMemo } from "react";
import { jobPlaceOf, runsOf } from "../../character/cartridge/places";
import type { Finished } from "../../character/cartridge/table";
import { useModelNames } from "../useModelNames";
import { useFinishedSeen } from "./finishedSeen";
import { useStudioCards, useWholeBoard } from "./studio";
import { finishedFacts } from "./studioCount";

/**
 * What lies in the board's case: the same pieces the fact "finished" counts
 * and its list names, the newest first. News that tells of no piece of work
 * has a plain cartridge. News of a job that goes on lies here as a copy, so
 * only a closed job is told by its id: the table keeps that one out of the case
 * until its own cartridge has come over.
 */
export function useCase(): readonly Finished[] {
  const { news } = useStudioCards();
  const board = useWholeBoard();
  const seen = useFinishedSeen();
  const modelName = useModelNames();
  return useMemo(() => {
    const tasks = new Map((board ?? []).map((task) => [task.id, task]));
    return finishedFacts(news, board ?? [], seen).finished.map(({ card, task: own }) => {
      const task = own ?? (card?.taskId ? tasks.get(card.taskId) : undefined);
      return {
        id: task?.closedAt != null ? task.id : null,
        place: task ? jobPlaceOf(task) : null,
        ...runsOf(task, modelName),
      };
    });
  }, [news, board, seen, modelName]);
}
