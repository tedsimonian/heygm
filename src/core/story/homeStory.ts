import type { StoryModelRef } from "@shared/story/types";
import type { CoreEventSink } from "../events";
import { type HomeQuestionOptions, homeQuestionTurns } from "../session/homeQuestionTurns";
import type { AppDatabase } from "../storage/db";
import type { SettingsStore } from "../storage/settingsStore";
import { closedIn } from "../tasks/taskCloses";
import type { TaskService } from "../tasks/taskService";
import type { RepoRegistry } from "../workspace/repoRegistry";
import { StoryService } from "./storyService";
import { StoryStore } from "./storyStore";
import type { StoryChangedFacts } from "./storyWakes";
import { StoryWriter } from "./storyWriter";

/** The home's stories (docs/story.md), their writing model on the same pool as every bounded question. */
export function startHomeStory(
  options: Omit<HomeQuestionOptions, "settings" | "models"> & {
    db: AppDatabase;
    settings: Pick<SettingsStore, "getGmAccount" | "getStoryWriter">;
    repos: Pick<RepoRegistry, "list">;
    tasks: Pick<TaskService, "get" | "list" | "onChange">;
    models: HomeQuestionOptions["models"] & { namedModels: () => StoryModelRef[] };
    nameOf: (model: StoryModelRef) => string;
    recordUsage: ConstructorParameters<typeof StoryWriter>[0]["recordUsage"];
    emit: CoreEventSink;
    tell: (taskId: string, facts: StoryChangedFacts) => void;
    now: () => number;
  },
): StoryService {
  const { settings, models, tasks } = options;
  const writer = new StoryWriter({
    turns: homeQuestionTurns(options),
    picked: () => settings.getStoryWriter(),
    named: models.namedModels,
    slotted: models.availableModels,
    nameOf: options.nameOf,
    recordUsage: options.recordUsage,
  });
  const changed = () => options.emit("gm:story:changed", {});
  // Work that lands or is dropped moves its pages, so an open Story screen reads them again.
  tasks.onChange((change) => {
    if (closedIn(change).length > 0) changed();
  });
  return new StoryService({
    store: new StoryStore(options.db),
    writer,
    projects: () =>
      options.repos
        .list()
        .filter((repo) => repo.kind !== "personal")
        .map(({ id, name }) => ({ id, name })),
    task: (taskId) => tasks.get(taskId),
    madeSince: (projectId, at) =>
      tasks
        .list()
        .flatMap((one) => (one.repoId === projectId && one.createdAt >= at ? one.id : [])),
    changed,
    atWork: (taskId) => {
      const task = tasks.get(taskId);
      return task?.status === "active" && task.backlogSince == null;
    },
    tell: options.tell,
    now: options.now,
  });
}
