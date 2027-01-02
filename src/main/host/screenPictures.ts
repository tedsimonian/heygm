import type { HostScreenPictures } from "@core/host";
import { powerMonitor, shell, systemPreferences } from "electron";
import koffi from "koffi";

/**
 * A Mac lets an app picture another program's window only once the person
 * turned the app on under Screen Recording (docs/game-path.md, "The game's
 * own window"). macOS lists the app there after it asked once.
 */
// i18n-exempt: macOS' own addresses
const LIST = "x-apple.systempreferences:com.apple.preference.security?Privacy_ScreenCapture";
const GRAPHICS = "/System/Library/Frameworks/CoreGraphics.framework/CoreGraphics";

export function createScreenPictures(): HostScreenPictures {
  return {
    allowed: () => systemPreferences.getMediaAccessStatus("screen") === "granted",
    ask: async () => {
      // i18n-exempt: a macOS function's signature
      koffi.load(GRAPHICS).func("bool CGRequestScreenCaptureAccess()")();
      await shell.openExternal(LIST);
    },
    idleMs: () => powerMonitor.getSystemIdleTime() * 1_000,
  };
}
