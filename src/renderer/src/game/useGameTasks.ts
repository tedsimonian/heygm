import { nowGroupOf } from "@shared/nowPanel";
import type { TaskBoard, TaskView } from "@shared/tasks";
import { useEffect, useMemo, useState } from "react";
import { appReadExecutor } from "../plugins/reads/appExecutor";

/** How a piece of the game's work stands for the person. */
export type WorkState = "you" | "working" | "finished";
export type GameWork = { task: TaskView; state: WorkState };

const STATES = {
  waiting: "you",
  working: "working",
  queued: "working",
  landed: "finished",
} as const;

/** The project that holds the game's folder, as tasks name it. */
const projectOf = (board: TaskBoard, repoId: string) =>
  board.projects.find(({ repo, repos }) => (repos ?? [repo]).some((one) => one?.id === repoId))?.id;

/** The work of one game from the task board, oldest first; null until the board is read. */
export function useGameWork(repoId: string): readonly GameWork[] | null {
  const [board, setBoard] = useState<TaskBoard | null>(null);
  useEffect(
    () =>
      appReadExecutor().subscribe(
        "tasks.board",
        {},
        {
          onValue: (value) => setBoard(value as TaskBoard),
          onError: () => {},
        },
      ),
    [],
  );
  return useMemo(
    () =>
      board?.tasks
        .filter(
          (task) => task.projectId === projectOf(board, repoId) && !task.parentId && !task.reviewOf,
        )
        .toSorted((a, b) => a.createdAt - b.createdAt)
        .flatMap((task) => {
          const group = nowGroupOf(task);
          return group && group !== "backlog" ? [{ task, state: STATES[group] }] : [];
        }) ?? null,
    [board, repoId],
  );
}
