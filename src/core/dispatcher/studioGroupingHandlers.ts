import type { CoreInvokeChannel, InvokeRequest, InvokeResponse } from "@shared/ipc";
import type { Appearance } from "@shared/preferences";
import { studioGroupingValue } from "@shared/settingValues";
import type { CoreServices } from "../coreServices";

type StudioGroupingHandlers = {
  [C in Extract<
    CoreInvokeChannel,
    "gm:settings:studio-grouping:get" | "gm:settings:studio-grouping:set"
  >]: (...args: InvokeRequest<C>) => Promise<InvokeResponse<C>> | InvokeResponse<C>;
};

/**
 * The look's studio grouping alone (docs/studio-stage.md, "Grouping the studio"):
 * a phone reads it at each reach and keeps the first answer as its own choice
 * when it has none, and an older phone's Appearance reads and sets it. A set goes through `setLook`, the look's own
 * dispatched write, so every window hears the new look and the trail says the
 * change once, as a window's own switch does.
 */
export function studioGroupingHandlers(
  services: CoreServices,
  setLook: (look: Appearance) => Promise<Appearance>,
): StudioGroupingHandlers {
  return {
    "gm:settings:studio-grouping:get": () => studioGroupingValue(services.settings.getAppearance()),
    "gm:settings:studio-grouping:set": async ({ grouping }) =>
      studioGroupingValue(
        await setLook({ ...services.settings.getAppearance(), studioGrouping: grouping }),
      ),
  };
}
