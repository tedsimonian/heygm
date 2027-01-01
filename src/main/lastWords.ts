import type { BrowserWindow } from "electron";

/** Longest a window that does not answer holds up a quit. */
const WAIT_MS = 1_500;

/**
 * Has each window save what is typed and not saved yet, before the core that
 * keeps it stops. A field that saves by itself hears `heygm:leaving` and hands
 * back its save (`src/renderer/src/story/useAutosave.ts`).
 */
export async function saveLastWords(windows: readonly BrowserWindow[]): Promise<void> {
  const saved = windows
    .filter((window) => !window.isDestroyed())
    .map((window) =>
      window.webContents
        .executeJavaScript(
          `(() => { const saves = []; window.dispatchEvent(new CustomEvent("heygm:leaving", { detail: saves })); return Promise.all(saves).then(() => {}); })()`,
        )
        .catch(() => {}),
    );
  if (saved.length === 0) return;
  let timer: NodeJS.Timeout | undefined;
  const late = new Promise<void>((resolve) => {
    timer = setTimeout(resolve, WAIT_MS);
  });
  await Promise.race([Promise.all(saved), late]);
  clearTimeout(timer);
}
