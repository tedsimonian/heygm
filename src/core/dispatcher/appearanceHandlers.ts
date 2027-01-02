import type { CoreInvokeChannel, InvokeRequest, InvokeResponse } from "@shared/ipc";
import { ownThemesRead } from "@shared/ownColorThemes";
import type { CoreServices } from "../coreServices";

type AppearanceHandlers = {
  [C in Extract<
    CoreInvokeChannel,
    | "gm:settings:appearance:get"
    | "gm:settings:own-themes:get"
    | "gm:settings:appearance:set"
    | "gm:settings:own-list:get"
    | "gm:settings:own-list:set"
    | "gm:settings:own-list:remove"
    | "gm:settings:own-list:join"
  >]: (...args: InvokeRequest<C>) => Promise<InvokeResponse<C>> | InvokeResponse<C>;
};

/**
 * The look, the own themes worked out from it (docs/themes.md), and the
 * person's own styles and themes as one list every window shows. Every
 * preference write goes through the one writer, which pushes the whole value
 * back as `gm:shell:preferences` (talk-to-personalize Step 1).
 */
export function appearanceHandlers(services: CoreServices): AppearanceHandlers {
  return {
    "gm:settings:appearance:get": () => services.settings.getAppearance(),
    "gm:settings:own-themes:get": () => ownThemesRead(services.settings.getAppearance()),
    "gm:settings:appearance:set": (appearance) => services.preferences.setAppearance(appearance),
    "gm:settings:own-list:get": () => services.preferences.ownList(),
    "gm:settings:own-list:set": (change) => services.preferences.setOwnList(change),
    "gm:settings:own-list:remove": (removal) => services.preferences.removeOwn(removal),
    "gm:settings:own-list:join": (joining) => services.preferences.joinOwnList(joining),
  };
}
