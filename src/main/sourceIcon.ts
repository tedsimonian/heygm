import { join } from "node:path";
import type { App, BrowserWindow } from "electron";

/**
 * HeyGM's own icon on a run from source. Its program is Electron's, so Windows'
 * taskbar, a Linux dock and the Mac's Dock would show Electron's icon. An
 * installed app needs none of this: its program, menu entry or bundle carries
 * the icon (docs/windows.md, "What is built").
 */
export function wearOwnIcon(
  app: Pick<App, "isPackaged" | "getAppPath" | "dock"> & {
    on(
      event: "browser-window-created",
      listener: (event: unknown, window: Pick<BrowserWindow, "setIcon">) => void,
    ): unknown;
  },
  platform: NodeJS.Platform,
): void {
  if (app.isPackaged) return;
  const build = join(app.getAppPath(), "packaging", "build");
  if (platform === "darwin") {
    app.dock?.setIcon(join(build, "icon.png"));
    return;
  }
  // The .ico holds a drawing for each size Windows asks for.
  const icon = platform === "win32" ? "icon.ico" : join("linux-icons", "256x256.png");
  app.on("browser-window-created", (_event, window) => window.setIcon(join(build, icon)));
}
