import { mkdir } from "node:fs/promises";
import type { AppPaths } from "../paths";
import type { AccountVault } from "../pi/accountVault";
import type { ModelRuntime } from "../pi/types";
import {
  QuestionTurns,
  type QuestionTurnsOptions,
  type QuestionUsage,
} from "../session/questionTurns";
import type { SettingsStore } from "../storage/settingsStore";

/** One turn without tools about a game, on the person's own model: new answers, and what players wrote. */
export type GameTurns = {
  turns: Pick<QuestionTurns, "turn" | "pinState">;
  /** The models in use, each with its slot. */
  slotted: () => { provider: string; id: string; slot?: string }[];
  recordUsage: (input: { taskId: string } & QuestionUsage) => void;
};

/** A middle model does these well enough; the costliest kind is never taken for them. */
export function middleModel({
  turns,
  slotted,
}: Pick<GameTurns, "turns" | "slotted">): { provider: string; id: string } | undefined {
  const ready = slotted().filter((model) => turns.pinState(model) === "ready");
  const named = ["medium", "high", "low"]
    .map((slot) => ready.find((model) => model.slot === slot))
    .find((model) => model !== undefined);
  return named && { provider: named.provider, id: named.id };
}

export function startGameTurns(options: {
  paths: Pick<AppPaths, "firstmateHomeDir">;
  settings: Pick<SettingsStore, "getFirstmateAccount">;
  vault: Pick<AccountVault, "runtimeFor">;
  baseRuntime: ModelRuntime;
  models: Pick<
    QuestionTurnsOptions,
    "availableModels" | "capabilityFor" | "quotaModels" | "sessions" | "noteCutOff"
  >;
  selectAccount: QuestionTurnsOptions["selectAccount"];
  recordUsage: GameTurns["recordUsage"];
}): GameTurns {
  const { paths, settings, vault, models } = options;
  return {
    turns: new QuestionTurns({
      homeDir: paths.firstmateHomeDir,
      ...models,
      selectAccount: options.selectAccount,
      flagshipAccountId: () => settings.getFirstmateAccount(),
      runtimeFor: (accountId) => vault.runtimeFor(accountId),
      baseRuntime: options.baseRuntime,
      prepareHome: async () => {
        await mkdir(paths.firstmateHomeDir, { recursive: true });
      },
    }),
    slotted: models.availableModels,
    recordUsage: options.recordUsage,
  };
}
