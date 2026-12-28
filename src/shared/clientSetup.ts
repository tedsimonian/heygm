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
export function setupRuns(state: Pick<ClientSetupState, "step"> | undefined): boolean {
  return state !== undefined && state.step !== "ready" && state.step !== "failed";
}

/** The bar's blocks; the GM's mouth fills by the same count. */
export const SETUP_BLOCKS = 20;

/**
 * How full an install's bar is. An installer says only which step it is on,
 * so inside a step the time since the click fills the bar, ever slower: it
 * never goes back, and it is full only once the client is there.
 */
export function setupBlocks({ step, running }: Pick<ClientSetupState, "step" | "running">): number {
  const toward = (from: number, room: number, ms: number) =>
    from + Math.floor(room * (1 - Math.exp(-running / ms)));
  switch (step) {
    case "working":
      return toward(0, SETUP_BLOCKS - 1, 90_000);
    case "downloading":
      return toward(0, 9, 20_000);
    case "installing":
      return toward(10, 9, 60_000);
    case "ready":
      return SETUP_BLOCKS;
    case "failed":
      return 0;
  }
}

/** The headline for where an install stands. */
export function clientSetupTitle(state: ClientSetupState): string {
  const client = CLIENT_SETUP_NAMES[state.client];
  if (state.step === "ready") return m.accountsSetupReady({ client });
  if (state.step !== "failed") return m.accountsSetupTitle({ client });
  if (state.why === "download") return m.accountsSetupStoppedDownload();
  if (state.why === "time") return m.accountsSetupStoppedTime();
  return m.accountsSetupStopped();
}

/** One sentence that stands alone, for the notification when an install ends. */
export function clientSetupNotice(state: ClientSetupState): string {
  return state.step === "ready"
    ? m.accountsSetupNoticeReady({ client: CLIENT_SETUP_NAMES[state.client] })
    : clientSetupWords(state);
}

/** The line under it: the step it is on, or what to do now. */
export function clientSetupWords(state: ClientSetupState): string {
  const client = CLIENT_SETUP_NAMES[state.client];
  switch (state.step) {
    case "working":
      return m.accountsInstalling();
    case "downloading":
      return m.accountsSetupDownloading();
    case "installing":
      return m.accountsSetupInstalling();
    case "ready":
      return m.accountsSetupSignIn();
    case "failed":
      return state.why === "download"
        ? m.accountsSetupFailedDownload({ client })
        : m.accountsSetupFailed({ client });
  }
}
