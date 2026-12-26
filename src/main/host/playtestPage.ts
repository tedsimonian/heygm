import { randomUUID } from "node:crypto";
import type { HostPlaytestPage, HostPlaytestPages } from "@core/host";
import { app, BrowserWindow, type Session, session } from "electron";

/**
 * The hidden page a web game is tested in (docs/playtest.md, "Web games"):
 * its own in-memory site data, sandboxed, with no preload and so no app
 * bridge, silent, every permission and download refused and no other window.
 * It is drawn into memory, because a window nobody sees may never draw a
 * frame. Every request it makes asks the core's `allow` first.
 */

/** As often as a common screen shows a frame; a game's own loop waits for these. */
const FRAMES_PER_SECOND = 60;

const pages = new WeakSet<BrowserWindow>();

export function isPlaytestWindow(win: BrowserWindow): boolean {
  return pages.has(win);
}

export function createPlaytestPages(): HostPlaytestPages {
  return {
    open: async ({ width, height, allow }) => {
      await app.whenReady();
      const site = session.fromPartition(`playtest-${randomUUID()}`, { cache: false });
      closeOff(site, allow);
      const win = new BrowserWindow({
        show: false,
        width,
        height,
        useContentSize: true,
        frame: false,
        focusable: false,
        skipTaskbar: true,
        webPreferences: {
          session: site,
          offscreen: { deviceScaleFactor: 1 },
          contextIsolation: true,
          nodeIntegration: false,
          nodeIntegrationInSubFrames: false,
          nodeIntegrationInWorker: false,
          sandbox: true,
          webSecurity: true,
          webviewTag: false,
          backgroundThrottling: false,
          spellcheck: false,
          navigateOnDragDrop: false,
          autoplayPolicy: "no-user-gesture-required",
        },
      });
      pages.add(win);
      const contents = win.webContents;
      contents.setAudioMuted(true);
      contents.setFrameRate(FRAMES_PER_SECOND);
      contents.setWindowOpenHandler(() => ({ action: "deny" }));
      // A page asking "leave this page?" would keep the window open for good.
      contents.on("will-prevent-unload", (event) => event.preventDefault());
      try {
        await contents.loadURL("about:blank");
        contents.debugger.attach("1.3");
      } catch (error) {
        win.destroy();
        throw error;
      }
      // An alert would stop the game with nobody there to press its button.
      contents.debugger.on("message", (_event, method: string) => {
        if (method === "Page.javascriptDialogOpening")
          void contents.debugger
            .sendCommand("Page.handleJavaScriptDialog", { accept: false })
            .catch(() => {});
      });
      let closing = false;
      return {
        send: (method, params) =>
          win.isDestroyed()
            ? Promise.reject(new Error("The page is gone."))
            : contents.debugger.sendCommand(method, params),
        onEvent: (listener) => {
          contents.debugger.on("message", (_event, method: string, params: unknown) =>
            listener(method, (params ?? {}) as Record<string, unknown>),
          );
        },
        onGone: (listener) => {
          const gone = () => {
            if (!closing) listener();
          };
          contents.on("render-process-gone", gone);
          win.on("closed", gone);
        },
        close: async () => {
          closing = true;
          if (!win.isDestroyed()) win.destroy();
          site.webRequest.onBeforeRequest(null);
          await site.clearStorageData().catch(() => {});
        },
      } satisfies HostPlaytestPage;
    },
  };
}

function closeOff(site: Session, allow: (url: string) => boolean): void {
  site.setPermissionRequestHandler((_contents, _permission, answer) => answer(false));
  site.setPermissionCheckHandler(() => false);
  site.on("will-download", (event) => event.preventDefault());
  site.webRequest.onBeforeRequest((details, answer) => answer({ cancel: !allow(details.url) }));
}
