import { type ClientSetupState, type SetupClient, setupRuns } from "@shared/clientSetup";
import { CLAUDE_PROVIDER_ID, CODEX_PROVIDER_ID, type ProviderView } from "@shared/providers";
import { useCallback, useEffect, useRef, useState } from "react";

/** The provider whose accounts each client this app installs runs. */
export const SETUP_PROVIDERS: Record<SetupClient, string> = {
  claude: CLAUDE_PROVIDER_ID,
  codex: CODEX_PROVIDER_ID,
};

export function installerFor(provider: ProviderView): SetupClient | undefined {
  if (provider.unavailable?.comingSoon) return undefined;
  if (provider.id === CLAUDE_PROVIDER_ID) return "claude";
  if (provider.id === CODEX_PROVIDER_ID) return "codex";
  return undefined;
}

export type ClientSetups = {
  /** The clients that can be installed here and are not there yet. */
  missing: readonly SetupClient[];
  /** Whether Claude Code is missing on a PC that also has WSL (docs/claude-client.md). */
  wsl: boolean;
  /** The install under way, if any. */
  installing: SetupClient | undefined;
  /** The install that ran while this page was open, so its end is said here too. */
  watched: SetupClient | undefined;
  /** Whether what is missing has been read, or cannot be. */
  read: boolean;
  /** Where each install the home remembers stands. */
  states: readonly ClientSetupState[];
  install: (client: SetupClient) => void;
};

/**
 * Installing a provider's client from the places that connect one: what is
 * missing, the press, and where each install stands. The home keeps the
 * steps, so an install goes on, and says how it ended, after its page closes
 * (`src/core/accounts/clientSetup.ts`).
 */
export function useClientSetups({
  providers,
  off,
  deviceId,
  onInstalled,
}: {
  providers: readonly ProviderView[];
  /** Nothing can be installed from here. */
  off: boolean;
  deviceId?: string | undefined;
  onInstalled?: () => void;
}): ClientSetups {
  const [missing, setMissing] = useState<SetupClient[]>([]);
  const [states, setStates] = useState<ClientSetupState[]>([]);
  const [unheard, setUnheard] = useState<SetupClient>();
  const [pressed, setPressed] = useState<SetupClient>();
  const [watched, setWatched] = useState<SetupClient>();
  const [wsl, setWsl] = useState(false);
  const [read, setRead] = useState(false);
  const canInstall = !off && providers.some(installerFor);
  useEffect(() => {
    let live = true;
    setMissing([]);
    setRead(false);
    if (canInstall)
      void window.heygm.auth
        .missingClients?.(deviceId)
        .then((answer) => {
          if (live) setMissing(answer);
        })
        .catch(() => undefined)
        .finally(() => {
          if (live) setRead(true);
        });
    return () => {
      live = false;
    };
  }, [canInstall, deviceId]);
  const claudeMissing =
    missing.includes("claude") && providers.some((p) => installerFor(p) === "claude");
  useEffect(() => {
    if (!claudeMissing) return;
    let live = true;
    void window.heygm.auth
      .hasWsl?.(deviceId)
      .then((answer) => {
        if (live) setWsl(answer);
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [claudeMissing, deviceId]);
  const installing = pressed ?? states.find(setupRuns)?.client;
  const readStates = useCallback(
    () =>
      window.heygm.auth
        .clientSetups?.(deviceId)
        .then(setStates)
        .catch(() => undefined),
    [deviceId],
  );
  const installed = useRef(onInstalled);
  installed.current = onInstalled;
  useEffect(() => {
    setStates([]);
    if (canInstall) void readStates();
  }, [canInstall, readStates]);
  useEffect(() => {
    if (!installing || !canInstall) return;
    setWatched(installing);
    const timer = window.setInterval(() => void readStates(), 1000);
    return () => {
      window.clearInterval(timer);
      // It ended, here or while another window watched: read what is there now.
      void window.heygm.auth
        .missingClients?.(deviceId)
        .then(setMissing)
        .catch(() => undefined);
      installed.current?.();
    };
  }, [installing, canInstall, deviceId, readStates]);
  const install = (client: SetupClient) => {
    setPressed(client);
    setUnheard(undefined);
    void window.heygm.auth
      .installClient(client, deviceId)
      .catch(() => setUnheard(client))
      .then(readStates)
      .finally(() => setPressed(undefined));
  };
  // An install nobody could report on ended without a word: it reads as failed.
  const said: readonly ClientSetupState[] =
    unheard && !states.some((state) => state.client === unheard)
      ? [...states, { client: unheard, step: "failed", running: 0 }]
      : states;
  return {
    missing,
    wsl: claudeMissing && wsl,
    installing,
    watched,
    read: !canInstall || read,
    states: said,
    install,
  };
}
