import type { CoreEventSink } from "../events";
import type { HostCapabilities } from "../host";
import type { TaskService } from "../tasks/taskService";
import type { RepoRegistry } from "../workspace/repoRegistry";
import { GameDiaries } from "./gameDiary";
import { GamePlay } from "./gamePlay";

/** What opens a game to play and what takes its pictures while it is built, for the home's own jobs. */
export function startHomeGames({
  host,
  tasks,
  repos,
  emit,
}: {
  host: Pick<HostCapabilities, "openExternal" | "playtestPages">;
  tasks: TaskService;
  repos: Pick<RepoRegistry, "get">;
  emit: CoreEventSink;
}): { gamePlay: GamePlay; gameDiaries: GameDiaries } {
  const gamePlay = new GamePlay({
    // A copy someone is still writing in is not ready to play.
    copies: (repoId) =>
      tasks
        .listActive()
        .filter(
          (task) =>
            task.repoId === repoId &&
            !task.deviceId &&
            task.activity !== "running" &&
            task.activity !== "starting",
        )
        .sort((a, b) => b.createdAt - a.createdAt)
        .flatMap((task) => task.worktreeDir ?? []),
    copyOf: (taskId) => {
      const task = tasks.listActive().find(({ id }) => id === taskId);
      return task && !task.deviceId ? (task.worktreeDir ?? null) : null;
    },
    openExternal: (url) => host.openExternal(url),
  });
  const gameDiaries = new GameDiaries({
    tasks,
    repoPath: (repoId) => repos.get(repoId)?.path,
    pages: host.playtestPages,
    changed: (diaries) => emit("inf:game:diaries-changed", diaries),
  });
  return { gamePlay, gameDiaries };
}
