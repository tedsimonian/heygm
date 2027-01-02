import { dirname, join } from "node:path";
import { APP_IDENTITY } from "@shared/codeNames";
import type { App, BrowserWindow, ShortcutDetails } from "electron";

type SourceApp = Pick<
  App,
  | "isPackaged"
  | "getAppPath"
  | "getPath"
  | "setName"
  | "dock"
  | "toastActivatorCLSID"
  | "commandLine"
> & {
  on(
    event: "browser-window-created",
    listener: (event: unknown, window: Pick<BrowserWindow, "setIcon">) => void,
  ): unknown;
};

/**
 * HeyGM's own icon on a run from source. Its program is Electron's, so Windows'
 * taskbar, a Linux dock and the Mac's Dock would show Electron's icon. An
 * installed app needs none of this: its program, menu entry or bundle carries
 * the icon (docs/windows.md, "What is built").
 */
export function wearOwnIcon(
  app: SourceApp,
  run: {
    platform: NodeJS.Platform;
    /** A test's run, which leaves the person's Start menu alone. */
    isolated: boolean;
    /** The identity the app gave Windows (./windowsStartup.ts). */
    appUserModelId: string;
    writeShortcut: (path: string, entry: ShortcutDetails) => unknown;
  },
): void {
  if (app.isPackaged) return;
  const build = join(app.getAppPath(), "packaging", "build");
  if (run.platform === "darwin") {
    app.dock?.setIcon(join(build, "icon.png"));
    return;
  }
  // The .ico holds a drawing for each size Windows asks for.
  const icon = join(
    build,
    run.platform === "win32" ? "icon.ico" : join("linux-icons", "256x256.png"),
  );
  app.on("browser-window-created", (_event, window) => window.setIcon(icon));
  if (run.platform === "win32" && !run.isolated)
    writeStartEntry(app, icon, run.appUserModelId, run.writeShortcut);
}

/**
 * Windows draws the taskbar button of an app from the Start menu entry that
 * carries its identity, and Electron writes one for its notifications, named
 * after the app, with its own program's icon. It keeps an entry that already
 * names the same program, folder and identity, so this writes that entry
 * first, with HeyGM's icon. Under its own name it never takes the place of the
 * installed app's.
 */
function writeStartEntry(
  app: SourceApp,
  icon: string,
  appUserModelId: string,
  writeShortcut: (path: string, entry: ShortcutDetails) => unknown,
): void {
  const name = APP_IDENTITY.app.dev;
  app.setName(name);
  const data = app.commandLine.getSwitchValue("user-data-dir");
  // i18n-exempt: Windows' own folder names on disk, never shown by HeyGM
  const programs = join(app.getPath("appData"), "Microsoft", "Windows", "Start Menu", "Programs");
  writeShortcut(join(programs, `${name}.lnk`), {
    target: process.execPath,
    cwd: dirname(process.execPath),
    args: [app.getAppPath(), ...(data ? [`--user-data-dir=${data}`] : [])]
      .map((word) => `"${word}"`)
      .join(" "),
    description: name,
    icon,
    iconIndex: 0,
    appUserModelId,
    toastActivatorClsid: app.toastActivatorCLSID,
  });
}
