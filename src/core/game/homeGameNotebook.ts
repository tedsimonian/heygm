import { notJoined } from "@shared/tasks";
import type { AppDatabase } from "../storage/db";
import type { TaskService } from "../tasks/taskService";
import { GameNotebook } from "./gameNotebook";
import { GameNotebookReads } from "./gameNotebookReads";
import { GameNotebookWaiting } from "./gameNotebookWaiting";

type Deps = ConstructorParameters<typeof GameNotebook>[0];

/** This home's notebook of each game, which hears from the record when a job's work is in the game. */
export function homeGameNotebook({
  db,
  tasks,
  ...rest
}: Pick<Deps, "repos" | "tell" | "now"> & {
  db: AppDatabase;
  tasks: Pick<TaskService, "get" | "listActive" | "onChange">;
}): GameNotebook {
  const notebook = new GameNotebook({
    ...rest,
    reads: new GameNotebookReads(db),
    waiting: new GameNotebookWaiting(db),
    atWork: (repoId) =>
      tasks.listActive().filter((task) => task.repoId === repoId && task.backlogSince == null),
    inGame: (taskId) => {
      const task = tasks.get(taskId);
      return task?.status === "done" && !notJoined(task) && !notJoined(task, "left");
    },
  });
  tasks.onChange(({ taskIds }) => void notebook.settle(taskIds));
  void notebook.settle(); // A job whose work came in just before the app stopped.
  return notebook;
}
