import type { CoreInvokeChannel, InvokeRequest, InvokeResponse } from "@shared/ipc";
import type { CoreServices } from "../coreServices";

type LocalYesHandlers = {
  [C in Extract<
    CoreInvokeChannel,
    "gm:local-yes:get" | "gm:local-yes:answer" | "gm:local-yes:end"
  >]: (...args: InvokeRequest<C>) => InvokeResponse<C>;
};

/**
 * The yes at this computer (docs/managed-policy.md, "A yes on this
 * computer"), read by this computer's window and answered by the person
 * here alone: the connection refuses an answer or an end from a program the
 * studio started (`PERSON_HERE_CHANNELS`).
 */
export function localYesHandlers(services: Pick<CoreServices, "localYes">): LocalYesHandlers {
  const { localYes } = services;
  return {
    "gm:local-yes:get": () => localYes.state(),
    "gm:local-yes:answer": (ask, answer) => {
      localYes.answer({ ask }, answer);
      return localYes.state();
    },
    "gm:local-yes:end": (device) => {
      localYes.end(device);
      return localYes.state();
    },
  };
}
