import type { CoreInvokeChannel, InvokeRequest, InvokeResponse } from "@shared/ipc";
import type { CoreServices } from "../coreServices";
import type { AuthInteractionBridge } from "../pi/piAuth";

type SignInActionChannel = Extract<
  CoreInvokeChannel,
  | "gm:accounts:custom:profiles"
  | "gm:accounts:custom:review"
  | "gm:accounts:custom:address"
  | "gm:accounts:custom:connect"
  | "gm:accounts:custom:check"
  | "gm:accounts:custom:discover"
  | "gm:accounts:custom:cancel"
  | "gm:accounts:custom:save"
  | "gm:accounts:custom:recheck"
  | "gm:accounts:add"
  | "gm:accounts:sign-in"
  | "gm:accounts:use-saved-reset"
  | "gm:accounts:use-saved-resets"
  | "gm:forges:sign-in"
  | "gm:forges:sign-in-browser"
  | "gm:forges:sign-in-key"
  | "gm:forges:sign-in-cli"
  | "gm:forges:cancel"
  | "gm:forges:commit-identity"
  | "gm:forges:sign-out"
>;

export type SignInActionHandlers = {
  [C in SignInActionChannel]: (
    ...args: InvokeRequest<C>
  ) => Promise<InvokeResponse<C>> | InvokeResponse<C>;
};

export type SignInActionHelpers = {
  stoppable: <T>(run: (bridge: AuthInteractionBridge) => Promise<T>) => Promise<T>;
  reapplyCustomFile: () => void;
};

/**
 * Unified sign-in, forge, and custom API handlers routed through the computer
 * port (`computerPort.at(deviceId ?? null)`). Each channel takes an optional
 * computer id; absent, it acts on the home adapter.
 */
export function signInActionHandlers(
  services: CoreServices,
  helpers: SignInActionHelpers,
): SignInActionHandlers {
  const at = (deviceId: string | undefined) => services.computerPort.at(deviceId ?? null).signIns;
  const bridge = {
    stoppable: helpers.stoppable,
    claudeSignInEnded: (accountId: string) => services.claudeSignInEnded(accountId),
  };

  return {
    "gm:accounts:custom:profiles": (deviceId) => at(deviceId).custom.profiles(),
    "gm:accounts:custom:review": (baseUrl, mode, pem, deviceId) =>
      at(deviceId).custom.review(baseUrl, mode, pem ?? undefined),
    "gm:accounts:custom:address": (baseUrl, deviceId) => at(deviceId).custom.address(baseUrl),
    "gm:accounts:custom:connect": (input, deviceId) => at(deviceId).custom.connect(input),
    "gm:accounts:custom:check": (draftId, modelId, deviceId) =>
      at(deviceId).custom.check(draftId, modelId),
    "gm:accounts:custom:discover": (draftId, deviceId) => at(deviceId).custom.discover(draftId),
    "gm:accounts:custom:cancel": (draftId, deviceId) => at(deviceId).custom.cancel(draftId),
    "gm:accounts:custom:save": (draftId, paused, deviceId) =>
      at(deviceId).custom.save(draftId, paused, { reapplyCustomFile: helpers.reapplyCustomFile }),
    "gm:accounts:custom:recheck": (accountId, deviceId) => at(deviceId).custom.recheck(accountId),

    "gm:accounts:add": async (providerId, type, options) =>
      at(options?.deviceId).add(
        providerId,
        type,
        {
          enterpriseHost: options?.enterpriseHost,
          ...(options?.deviceId
            ? {
                connectedAtHome: (await services.vault.views()).some(
                  (account) => account.connected,
                ),
              }
            : {}),
        },
        bridge,
      ),
    "gm:accounts:sign-in": (accountId, options) =>
      at(options?.deviceId).signIn(accountId, { another: options?.another }, bridge),

    "gm:accounts:use-saved-reset": (accountId, options) => {
      const where = { deviceId: options?.deviceId };
      return options?.signIn
        ? helpers.stoppable((authBridge) =>
            services.redeemSavedReset(accountId, { ...where, bridge: authBridge }),
          )
        : services.redeemSavedReset(accountId, where);
    },
    "gm:accounts:use-saved-resets": async (accountId, on, options) => {
      const where = { deviceId: options?.deviceId };
      if (on && options?.signIn)
        await helpers.stoppable((authBridge) =>
          services.setUseSavedResets(accountId, on, { ...where, bridge: authBridge }),
        );
      else await services.setUseSavedResets(accountId, on, where);
      return { ok: true as const };
    },

    "gm:forges:sign-in": (host, deviceId) => at(deviceId).forges.signIn(host),
    "gm:forges:sign-in-browser": (input, deviceId) => at(deviceId).forges.signInBrowser(input),
    "gm:forges:sign-in-key": (input, deviceId) => at(deviceId).forges.signInKey(input),
    "gm:forges:sign-in-cli": (address, deviceId) => at(deviceId).forges.signInCli(address),
    "gm:forges:cancel": async (deviceId) => {
      await at(deviceId).forges.cancel();
      return services.forges.view();
    },
    "gm:forges:commit-identity": async (host, identity, revision, deviceId) => {
      await at(deviceId).forges.setCommitIdentity(host, identity, revision);
      return services.forges.view();
    },
    "gm:forges:sign-out": async (host, deviceId) => {
      await at(deviceId).forges.signOut(host);
      return services.forges.view();
    },
  };
}
