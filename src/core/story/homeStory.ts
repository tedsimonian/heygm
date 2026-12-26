import { mkdir } from "node:fs/promises";
import type { StoryModelRef } from "@shared/story/types";
import type { CoreEventSink } from "../events";
import type { AppPaths } from "../paths";
import type { AccountVault } from "../pi/accountVault";
import type { ModelRuntime } from "../pi/types";
import { QuestionTurns, type QuestionTurnsOptions } from "../session/questionTurns";
import type { AppDatabase } from "../storage/db";
import type { SettingsStore } from "../storage/settingsStore";
import type { TaskService } from "../tasks/taskService";
import type { RepoRegistry } from "../workspace/repoRegistry";
import { StoryService } from "./storyService";
import { StoryStore } from "./storyStore";
import { StoryWriter } from "./storyWriter";

/** The home's stories (docs/story.md), their writing model on the same pool as every bounded question. */
export function startHomeStory(options: {
  db: AppDatabase;
  paths: Pick<AppPaths, "firstmateHomeDir">;
  settings: Pick<SettingsStore, "getFirstmateAccount" | "getStoryWriter">;
  repos: Pick<RepoRegistry, "list">;
  tasks: Pick<TaskService, "get">;
  vault: Pick<AccountVault, "runtimeFor">;
  baseRuntime: ModelRuntime;
  models: Pick<
    QuestionTurnsOptions,
    "availableModels" | "capabilityFor" | "quotaModels" | "sessions" | "noteCutOff"
  > & { namedModels: () => StoryModelRef[] };
  nameOf: (model: StoryModelRef) => string;
  selectAccount: QuestionTurnsOptions["selectAccount"];
  recordUsage: ConstructorParameters<typeof StoryWriter>[0]["recordUsage"];
  emit: CoreEventSink;
  now: () => number;
}): StoryService {
  const { paths, settings, models, tasks } = options;
  const writer = new StoryWriter({
    turns: new QuestionTurns({
      homeDir: paths.firstmateHomeDir,
      ...models,
      selectAccount: options.selectAccount,
      flagshipAccountId: () => settings.getFirstmateAccount(),
      runtimeFor: (accountId) => options.vault.runtimeFor(accountId),
      baseRuntime: options.baseRuntime,
      prepareHome: async () => {
        await mkdir(paths.firstmateHomeDir, { recursive: true });
      },
    }),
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
