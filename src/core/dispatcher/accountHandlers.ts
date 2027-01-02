import type { CoreInvokeChannel, InvokeRequest, InvokeResponse } from "@shared/ipc";
import { isOneActiveProvider } from "@shared/providers";
import { clientSetup } from "../accounts/clientSetup";
import { activateOneActiveAndMoveTasks } from "../accounts/oneActiveSwitch";
import type { CoreServices } from "../coreServices";
import { accountKeyOn } from "../placed/placedAccounts";

type AccountHandlers = {
  [C in Extract<
    CoreInvokeChannel,
    | "gm:auth:client-setups"
    | "gm:auth:has-wsl"
    | "gm:auth:missing-clients"
    | "gm:auth:install-client"
    | "gm:accounts:remove"
    | "gm:accounts:rename"
    | "gm:accounts:set-enabled"
    | "gm:accounts:keep-going"
    | "gm:accounts:use-on"
    | "gm:accounts:pin"
    | "gm:accounts:allowance-reader"
    | "gm:accounts:allowance-reader-check"
    | "gm:accounts:budget"
    | "gm:accounts:allowance-reader-offers"
    | "gm:accounts:allowance-reader-offer"
    | "gm:spent-starts"
    | "gm:spent-starts:answer"
  >]: (...args: InvokeRequest<C>) => Promise<InvokeResponse<C>> | InvokeResponse<C>;
};

/**
 * Where each account or project sign-in change names the computer that runs
 * work it is for (`computer-account-settings`), by its request's index:
 * the dispatcher reads that computer's own accounts or sign-ins for its trail.
 */
export const CHANGES_THERE: Partial<Record<string, number>> = {
  "gm:accounts:keep-going": 2,
  "gm:accounts:allowance-reader": 2,
  "gm:accounts:use-on": 2,
  "gm:accounts:use-saved-resets": 2,
  "gm:accounts:rename": 2,
  "gm:accounts:set-enabled": 2,
  "gm:accounts:pin": 2,
  "gm:accounts:remove": 1,
  "gm:models:check": 1,
  "gm:forges:commit-identity": 3,
  "gm:forges:sign-out": 1,
};

/**
 * An account's own settings and its disconnect, on the computer that holds
 * it: this Mac's own, or a computer that runs work's own (docs/work-mode.md,
 * "Its own sign-ins"), each through the computer port. The core dispatcher
 * validates requests and authority before these calls.
 */
export function accountHandlers(services: CoreServices): AccountHandlers {
  const at = (deviceId: string | undefined) => services.computerPort.at(deviceId ?? null).signIns;
  const setupClients = clientSetup(services);
  return {
    "gm:auth:client-setups": setupClients.states,
    "gm:auth:has-wsl": setupClients.wsl,
    "gm:auth:missing-clients": setupClients.missing,
    "gm:auth:install-client": setupClients.install,
    "gm:accounts:remove": async (accountId, deviceId) => {
      const change = await services.moveBeforeDisconnect(accountKeyOn(deviceId ?? null, accountId));
      await at(deviceId).set({ kind: "remove", accountId });
      if (change)
        services.gm.notifyOp({ facts: { kind: "claude-disconnected", ...change } }, "agent");
      return { ok: true as const };
    },
    "gm:accounts:rename": async (accountId, label, deviceId) => {
      await at(deviceId).set({ kind: "rename", accountId, label });
      return { ok: true as const };
    },
    "gm:accounts:set-enabled": async (accountId, enabled, deviceId) => {
      await at(deviceId).set({ kind: "set-enabled", accountId, enabled });
      return { ok: true as const };
    },
    "gm:accounts:keep-going": async (accountId, on, deviceId) => {
      await services.setKeepGoingOnCredits(accountId, on, deviceId);
      return { ok: true as const };
    },
    "gm:accounts:allowance-reader": async (accountId, command, deviceId) => {
      await at(deviceId).set({ kind: "allowance-reader", accountId, command });
      return { ok: true as const };
    },
    "gm:accounts:allowance-reader-check": (command, deviceId) => at(deviceId).checkReader(command),
    "gm:accounts:budget": async (accountId, budget) => {
      await services.setBudget(accountId, budget);
      return { ok: true as const };
    },
    "gm:accounts:use-on": async (accountId, projects, deviceId) => {
      await at(deviceId).set({ kind: "use-on", accountId, projects });
      return { ok: true as const };
    },
    "gm:accounts:allowance-reader-offers": () => services.settings.allowanceReaderOffers(),
    "gm:spent-starts": () => services.supervisor.starts.spent.cardsUp(),
    "gm:spent-starts:answer": (deviceId, level, choice) => {
      services.supervisor.starts.spent.answerFromWords(deviceId, level, choice);
      return { ok: true as const };
    },
    "gm:accounts:allowance-reader-offer": (accountId, state) => {
      services.settings.setAllowanceReaderOffer(accountId, state, Date.now());
      return { ok: true as const };
    },
    "gm:accounts:pin": async (providerId, accountId, deviceId) => {
      if (accountId !== null && isOneActiveProvider(providerId)) {
        const computer = deviceId ?? null;
        await activateOneActiveAndMoveTasks({
          toAccountKey: accountKeyOn(computer, accountId),
          providerId,
          port: services.computerPort,
          settings: services.settings,
          gm: services.gm,
          tasks: services.tasks,
          boundAccount: (taskId) => services.supervisor.boundAccount(taskId),
          switchAccount: (taskId, toKey, opts) =>
            services.supervisor.moves.switchAccount(taskId, toKey, opts),
          broadcastEvent: services.broadcastEvent,
        });
        return { ok: true as const };
      }
      await at(deviceId).set({ kind: "pin", providerId, accountId });
      return { ok: true as const };
    },
  };
}
