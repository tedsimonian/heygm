import { nowGroupOf } from "@shared/nowPanel";
import { notJoined, type TaskBoard, type TaskView } from "@shared/tasks";
import { useEffect, useMemo, useState } from "react";
import { appReadExecutor } from "../plugins/reads/appExecutor";

/** How a piece of the game's work stands for the person. */
export type WorkState = "you" | "working" | "finished" | "next";
export type GameWork = {
  task: TaskView;
  state: WorkState;
  /** Finished work that is not in the game: not added yet, or left out by the person. */
  apart?: "yet" | "left";
};

const STATES = {
  waiting: "you",
  working: "working",
  queued: "working",
  landed: "finished",
} as const;

/** The project that holds the game's folder, as tasks name it. */
const projectOf = (board: TaskBoard, repoId: string) =>
  board.projects.find(({ repo, repos }) => (repos ?? [repo]).some((one) => one?.id === repoId))?.id;

/** Work under a helper still at it is that helper's own; a finished plan's parts stand for themselves. */
const isHelpersOwn = (board: TaskBoard, { parentId }: TaskView) =>
  parentId !== null &&
  board.tasks.some(
    ({ id, status }) => id === parentId && (status === "open" || status === "active"),
  );

/** A part of an approved plan that waits for the person's yes (docs/game-path.md, "Rounds"). */
const isNextRound = (task: TaskView) =>
  task.parentId !== null && task.status === "open" && nowGroupOf(task) === "backlog";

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
          (task) =>
            task.projectId === projectOf(board, repoId) &&
            !isHelpersOwn(board, task) &&
            !task.reviewOf,
        )
        .toSorted((a, b) => a.createdAt - b.createdAt)
        .flatMap((task): GameWork[] => {
          if (isNextRound(task)) return [{ task, state: "next" }];
          const group = nowGroupOf(task);
          if (!group || group === "backlog") return [];
          const apart = notJoined(task, "left") ? "left" : notJoined(task) ? "yet" : undefined;
          return [{ task, state: STATES[group], ...(apart ? { apart } : {}) }];
        }) ?? null,
    [board, repoId],
  );
}
