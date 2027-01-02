import { noteEnd } from "@shared/game/players";
import { saidLine } from "@shared/i18n/said";
import type { CoreEventSink } from "../events";
import { homeJudgeAsker } from "../factory/gameJudge";
import type { HostCapabilities } from "../host";
import type { StudioSupervisor } from "../orchestrator/studioSupervisor";
import type { AppPaths } from "../paths";
import type { Playtests } from "../playtest/playtests";
import type { HomeQuestionOptions } from "../session/homeQuestionTurns";
import { CostLimitStore } from "../storage/costLimitStore";
import type { TaskService } from "../tasks/taskService";
import type { RepoRegistry } from "../workspace/repoRegistry";
import { FreshChoices } from "./freshChoices";
import { gameBills } from "./gameBills";
import { GameDiaries } from "./gameDiary";
import { GameMemories } from "./gameMemories";
import { GamePaths } from "./gamePaths";
import { GamePlay } from "./gamePlay";
import { type GameTurns, startGameTurns } from "./gameTurns";
import { GameWindows } from "./gameWindow/gameWindow";
import { homeGameNotebook } from "./homeGameNotebook";
import { KeepBuilding } from "./keepBuilding";
import { RoundsKept } from "./roundsKept";

/**
 * What this home keeps and does for its games: their paths and notebooks, playing them, their
 * pictures while they are built, and the questions about them that go to the person's own models.
 */
export function startHomeGames({
  host,
  tasks,
  repos,
  emit,
  questions,
  studio,
  note,
  paths,
  playtests,
  ...notebook
}: {
  host: Pick<HostCapabilities, "openExternal" | "playtestPages" | "gameDesktop" | "screenPictures">;
  tasks: TaskService;
  repos: RepoRegistry;
  emit: CoreEventSink;
  questions: HomeQuestionOptions & Pick<GameTurns, "recordUsage">;
  /** Late-bound: the supervisor is built after this. */
  studio: () => StudioSupervisor;
  /** One line in the GM's chat. */
  note: (line: ReturnType<typeof saidLine>) => void;
  /** Whether the person lets a judge read each version, and the engines they let the app look for. */
  playtests: Pick<Playtests, "judges" | "ready" | "view">;
  paths: Pick<
    AppPaths,
    "gameMemoryFile" | "keepBuildingFile" | "gameRoundsFile" | "gamePicturesDir"
  >;
} & Pick<Parameters<typeof homeGameNotebook>[0], "db" | "tell" | "now">) {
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
  const gameMemories = new GameMemories(paths.gameMemoryFile, (memory, before) => {
    emit("gm:game:memory-changed", memory);
    if (memory.pictures !== before.pictures) gameDiaries.wantedChanged();
  });
  void gameMemories.read().catch(() => {});
  const gameDiaries: GameDiaries = new GameDiaries({
    tasks,
    repoPath: (repoId) => repos.get(repoId)?.path,
    pages: host.playtestPages,
    windows: new GameWindows({
      folder: paths.gamePicturesDir,
      engines: async () => {
        await playtests.ready();
        return playtests.view().engines;
      },
      desktop: host.gameDesktop,
      screen: host.screenPictures,
    }),
    wanted: () => gameMemories.last.pictures,
    changed: (diaries) => emit("gm:game:diaries-changed", diaries),
  });
  const gameNotebook = homeGameNotebook({ ...notebook, repos, tasks });
  const keepBuilding = new KeepBuilding({
    file: paths.keepBuildingFile,
    tasks,
    byDefault: () => gameMemories.last.keepBuilding === true,
    cards: () => studio().cards.values(),
    sweep: () => studio().intake.graphChanged(),
    say: (line) => note(saidLine(line)),
    changed: (repoId) => emit("gm:game:building-changed", repoId),
  });
  tasks.landsByItself = (record) => keepBuilding.lands(record);
  const costs = new CostLimitStore(notebook.db);
  const gamePaths = new GamePaths({
    keepBuilding,
    rounds: new RoundsKept({
      file: paths.gameRoundsFile,
      tasks: () => tasks.list(),
      spend: (taskId) => costs.familySpend(taskId),
      now: notebook.now,
    }),
    bills: () => gameBills(tasks.list(), (taskId) => costs.familySpend(taskId)),
    repos,
    playable: async (repo) => (await gamePlay.find(repo)) !== null,
    written: (id) => gameNotebook.look([id]),
    ended: (id) => noteEnd(tasks.get(id)),
  });
  const gameTurns = startGameTurns(questions);
  return {
    gamePlay,
    gameDiaries,
    gameNotebook,
    gamePaths,
    gameMemories,
    keepBuilding,
    gameTurns,
    freshChoices: new FreshChoices(gameTurns),
    judgeAsker: homeJudgeAsker(questions, () => playtests.judges()),
  };
}
