import { notJoined } from "@shared/tasks";
import { currentReceipt } from "../storage/changeProjection";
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
    landed: (taskId) => {
      const task = tasks.get(taskId);
      if (!task?.repoId) return undefined;
      // The close moves the merge's versions off the delivery and onto its receipt.
      const { from, sha: to } = currentReceipt(task) ?? {};
      return { repoId: task.repoId, key: task.key || task.id, from, to };
    },
  });
  const open = new Set(tasks.listActive().map(({ id }) => id));
  tasks.onChange(({ taskIds }) => {
    void notebook.settle(
      taskIds.filter((taskId) => {
        const task = tasks.get(taskId);
        if (task?.status !== "done") {
          if (task) open.add(taskId);
          return true;
        }
        // Its close is heard once; a later change of a closed job brings nothing in.
        if (!open.delete(taskId) || !task.repoId) return true;
        void notebook.cameIn(task.repoId, taskId);
        return false;
      }),
    );
  });
  void notebook.settle(); // A job whose work came in just before the app stopped.
  return notebook;
}
