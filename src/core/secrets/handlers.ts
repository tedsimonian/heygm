import type { CoreInvokeChannel, InvokeRequest, InvokeResponse } from "@shared/ipc";
import { recoveryAnswerSchema, recoveryOperation } from "@shared/recoveryWindow";
import type { CoreServices } from "../coreServices";
import type { ViewWindows } from "../viewWindows";
import { fromAnotherWindow, SIGNED_SECRET_UPKEEP } from "./fromAWindow";

type SecretHandlers = {
  [C in Extract<CoreInvokeChannel, `gm:secrets:${string}`>]: (
    ...args: InvokeRequest<C>
  ) => Promise<InvokeResponse<C>> | InvokeResponse<C>;
};

/** The core dispatcher validates requests and authority before these controller calls. */
export function secretsHandlers(
  services: Pick<CoreServices, "secrets" | "secretBrings">,
  windows: Pick<ViewWindows, "ask">,
): SecretHandlers {
  return {
    "gm:secrets:shown": async () =>
      services.secrets.shown()
        ? { shown: true, ...(await services.secrets.windowStatus()) }
        : { shown: false },
    "gm:secrets:view": () => services.secrets.view(),
    "gm:secrets:entry": (input) => services.secrets.put(input),
    "gm:secrets:paired-copy": (input) => services.secrets.pairedCopy(input),
    "gm:secrets:action": (input) => {
      if (!fromAnotherWindow() || !recoveryOperation(input.kind))
        return services.secrets.action(input);
      return services.secrets.action(input, async (deviceId, ask) => {
        const { result } = await windows.ask(
          { deviceId, name: deviceId },
          "gm:devices:secret-recovery",
          [ask],
          undefined,
          { change: SIGNED_SECRET_UPKEEP },
        );
        return recoveryAnswerSchema.parse(result);
      });
    },
    "gm:secrets:rehearse": (input) => services.secrets.rehearse(input),
    "gm:secrets:history": async () => (await services.secrets.exportHistory()) ?? null,
    "gm:secrets:approvals": ({ device }) => services.secrets.approvals(device),
    "gm:secrets:enroll": (input) => services.secrets.enroll(input),
    "gm:secrets:enroll-confirm": (input) => services.secrets.confirmEnrollment(input),
    "gm:secrets:decide": (input) => services.secrets.decideRemotely(input),
    "gm:secrets:keep": (input) => services.secrets.keep(input),
    "gm:secrets:bring": (input) => services.secretBrings.bringInto(input),
  };
}
