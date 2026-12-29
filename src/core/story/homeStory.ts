import type { StoryModelRef } from "@shared/story/types";
import type { CoreEventSink } from "../events";
import { type HomeQuestionOptions, homeQuestionTurns } from "../session/homeQuestionTurns";
import type { AppDatabase } from "../storage/db";
import type { SettingsStore } from "../storage/settingsStore";
import type { TaskService } from "../tasks/taskService";
import type { RepoRegistry } from "../workspace/repoRegistry";
import { StoryService } from "./storyService";
import { StoryStore } from "./storyStore";
import { StoryWriter } from "./storyWriter";

/** The home's stories (docs/story.md), their writing model on the same pool as every bounded question. */
export function startHomeStory(
  options: Omit<HomeQuestionOptions, "settings" | "models"> & {
    db: AppDatabase;
    settings: Pick<SettingsStore, "getFirstmateAccount" | "getStoryWriter">;
    repos: Pick<RepoRegistry, "list">;
    tasks: Pick<TaskService, "get">;
    models: HomeQuestionOptions["models"] & { namedModels: () => StoryModelRef[] };
    nameOf: (model: StoryModelRef) => string;
    recordUsage: ConstructorParameters<typeof StoryWriter>[0]["recordUsage"];
    emit: CoreEventSink;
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
  return new StoryService({
    store: new StoryStore(options.db),
    writer,
    projects: () =>
      options.repos
        .list()
        .filter((repo) => repo.kind !== "personal")
        .map(({ id, name }) => ({ id, name })),
    taskTitle: (taskId) => tasks.get(taskId)?.title,
    changed: () => options.emit("inf:story:changed", {}),
    now: options.now,
  });
}
