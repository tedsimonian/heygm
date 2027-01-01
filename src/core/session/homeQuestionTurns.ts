import { mkdir } from "node:fs/promises";
import type { AppPaths } from "../paths";
import type { AccountVault } from "../pi/accountVault";
import type { ModelRuntime } from "../pi/types";
import type { SettingsStore } from "../storage/settingsStore";
import { QuestionTurns, type QuestionTurnsOptions } from "./questionTurns";

/** What a bounded question to the person's own models needs of the home. */
export type HomeQuestionOptions = {
  paths: Pick<AppPaths, "firstmateHomeDir">;
  settings: Pick<SettingsStore, "getFirstmateAccount">;
  vault: Pick<AccountVault, "runtimeFor">;
  baseRuntime: ModelRuntime;
  models: Pick<
    QuestionTurnsOptions,
    "availableModels" | "namedModels" | "capabilityFor" | "quotaModels" | "sessions" | "noteCutOff"
  >;
  selectAccount: QuestionTurnsOptions["selectAccount"];
};

/** Bounded questions from the home, on the same pool and accounts as every other one. */
export function homeQuestionTurns(options: HomeQuestionOptions): QuestionTurns {
  const { paths, settings, vault } = options;
  return new QuestionTurns({
    homeDir: paths.firstmateHomeDir,
    ...options.models,
    selectAccount: options.selectAccount,
    flagshipAccountId: () => settings.getFirstmateAccount(),
    runtimeFor: (accountId) => vault.runtimeFor(accountId),
    baseRuntime: options.baseRuntime,
    prepareHome: async () => {
      await mkdir(paths.firstmateHomeDir, { recursive: true });
    },
  });
}
