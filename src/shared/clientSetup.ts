import { z } from "zod";
import * as m from "./i18n/messages.generated.ts";

export const setupClient = z.enum(["claude", "codex"]);
export type SetupClient = z.infer<typeof setupClient>;
export const missingClientsSchema = z.array(setupClient).max(2);

/** Where an install stands; a work computer reports no steps, so there it is only `working`. */
export const clientSetupStep = z.enum(["working", "downloading", "installing", "ready", "failed"]);
export type ClientSetupStep = z.infer<typeof clientSetupStep>;
/** What stopped it: the download, the time limit, or an installer that left no client behind. */
export const clientSetupFailure = z.enum(["download", "time", "install"]);
export type ClientSetupFailure = z.infer<typeof clientSetupFailure>;
export const clientSetupStateSchema = z.object({
  client: setupClient,
  step: clientSetupStep,
  /** Set with `failed`. */
  why: clientSetupFailure.optional(),
  /** Milliseconds since the click. */
  running: z.number().nonnegative(),
});
export type ClientSetupState = z.infer<typeof clientSetupStateSchema>;
export const clientSetupStatesSchema = z.array(clientSetupStateSchema).max(2);

export const CLIENT_SETUP_NAMES: Record<SetupClient, string> = {
  claude: "Claude Code", // i18n-exempt: a product name.
  codex: "Codex CLI", // i18n-exempt: a product name.
};

/** Whether the installer still runs. */
export function setupRuns(state: ClientSetupState | undefined): boolean {
  return state !== undefined && state.step !== "ready" && state.step !== "failed";
}

/** The one sentence every surface shows for where an install stands. */
export function clientSetupWords(state: ClientSetupState): string {
  const client = CLIENT_SETUP_NAMES[state.client];
  switch (state.step) {
    case "working":
      return m.accountsSetupWorking({ client });
    case "downloading":
      return m.accountsSetupDownloading({ client });
    case "installing":
      return m.accountsSetupInstalling({ client });
    case "ready":
      return state.client === "claude"
        ? m.accountsSetupReadyClaude({ client })
        : m.accountsSetupReady({ client });
    case "failed":
      if (state.why === "download") return m.accountsSetupFailedDownload({ client });
      if (state.why === "time") return m.accountsSetupFailedTime({ client });
      return m.accountsSetupFailed({ client });
  }
}
