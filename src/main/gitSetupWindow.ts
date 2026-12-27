import { app, type BrowserWindow, nativeTheme } from "electron";
import {
  GIT_FACES,
  type GitView,
  gitActionOf,
  gitBar,
  gitBody,
  gitSetupBlocks,
} from "./gitSetupPage";
import { gmFaceSvg, gmPicture } from "./gmPicture";
import { fontFace, standaloneDocument, standaloneWindow } from "./savedDataRefusal";
import type { GitSetupProgress, GitSetupScreen } from "./windowsGitSetup";

/**
 * Git for Windows' setup as a person sees it (./windowsGitSetup.ts): one
 * small window in the app's own look that asks, fills its bar while Git
 * downloads and installs, and says how it ended. It opens before the app
 * does, so, like the hand-over (./handOver.ts), its page runs no script of
 * its own: each button is a form's submit the window reads from its
 * navigation, and the window redraws the bar as it goes.
 */

const css = (): string => `
  ${/* i18n-exempt: a font's own name */ fontFace("pixelifysans-latin.woff2", "Pixelify Sans", "400 700")}
  body { padding: var(--space-4); font-family: var(--font-ui); font-size: var(--text-base); background: var(--bg-0); }
  main { min-height: calc(100vh - 2 * var(--space-4)); display: flex; flex-direction: column; align-items: center; justify-content: center; gap: var(--space-3); text-align: center; }
  main > * { margin: 0; }
  h1 { font-family: var(--font-title); font-size: var(--text-display); font-weight: var(--weight-display); font-variant-ligatures: none; line-height: var(--leading-tight); }
  .gm { position: relative; }
  .gm svg { position: absolute; }
  .gm img { display: block; }
  form { display: flex; flex-direction: column; align-items: center; gap: 12px; }
  button { font: inherit; border: 0; border-radius: var(--button-radius); cursor: pointer; }
  button:focus-visible { outline: none; box-shadow: var(--focus-ring); }
  .main { min-height: 52px; padding: 0 24px; font-size: var(--text-md); font-weight: var(--weight-button); color: var(--on-button-main); background: var(--button-main); }
  .main:hover { background: var(--button-main-hover); }
  .quiet { min-height: 40px; padding: 0 18px; font-weight: var(--weight-button); color: var(--fg-2); background: none; }
  .quiet:hover { color: var(--fg-1); background: var(--bg-3); }
  #live { display: grid; gap: 10px; width: min(420px, 100%); text-align: start; }
  .blocks { display: flex; gap: 4px; }
  .blocks i { flex: 1; height: 14px; border-radius: var(--radius-xs); background: var(--bg-3); }
  .blocks i.on { background: var(--ok); }
`;

async function gitDocument(view: GitView, theme: "dark" | "light"): Promise<string> {
  const lit = view.kind === "running" ? view.blocks : undefined;
  return standaloneDocument({
    title: "HeyGM",
    body: gitBody(view, await gmPicture(240, GIT_FACES[view.kind], lit)),
    css: css(),
    theme,
    pictures: true,
  });
}

/** A run with no window, or from source: nobody to ask, so nothing is installed. */
export const NO_GIT_SETUP_SCREEN: GitSetupScreen = {
  ask: async () => "close",
  progress: () => {},
  ready: () => {},
  closed: new AbortController().signal,
};

export function openGitSetupWindow(): GitSetupScreen {
  const theme = nativeTheme.shouldUseDarkColors ? "dark" : "light";
  const win = standaloneWindow({
    title: "HeyGM",
    width: 640,
    height: 560,
    backgroundColor: theme === "dark" ? "#1a171d" : "#f3efee",
  });
  win.setMenuBarVisibility(false);
  const closed = new AbortController();
  let answer: ((said: "install" | "close") => void) | undefined;
  let finished = false;
  win.on("closed", () => {
    clearInterval(ticking);
    closed.abort();
    answer?.("close");
  });
  win.webContents.on("will-navigate", (event, url) => {
    event.preventDefault();
    const action = gitActionOf(url);
    if (action) answer?.(action);
  });
  // One drawing at a time, so a bar never lands on the page being replaced.
  let drawing: Promise<unknown> = Promise.resolve();
  const draw = (step: () => Promise<unknown>) => {
    drawing = drawing.then(() => (win.isDestroyed() ? undefined : step())).catch(() => {});
  };
  let shown: GitView | undefined;
  const show = (view: GitView) => {
    shown = view;
    draw(async () => {
      const html = await gitDocument(view, theme);
      await win.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`);
      if (!win.isVisible()) win.show();
    });
  };
  let now: GitSetupProgress = { step: "downloading", share: 0 };
  let installingSince = Date.now();
  const fill = () => {
    const blocks = gitSetupBlocks(now, Date.now() - installingSince);
    const view = { kind: "running" as const, blocks, step: now.step };
    if (shown?.kind !== "running") {
      show(view);
      return;
    }
    if (shown.blocks === blocks && shown.step === view.step) return;
    shown = view;
    // i18n-exempt: a script the page runs; its words come from the catalog
    const script = `document.getElementById("live").innerHTML = ${JSON.stringify(gitBar(view))};
      document.getElementById("face").innerHTML = ${JSON.stringify(gmFaceSvg("work", blocks))};`;
    draw(() => win.webContents.executeJavaScript(script));
  };
  const ticking = setInterval(() => {
    if (shown?.kind === "running") fill();
  }, 500);
  return {
    closed: closed.signal,
    ask: (why) => {
      show(why ? { kind: "failed", why } : { kind: "ask" });
      return new Promise((resolve) => {
        if (closed.signal.aborted) resolve("close");
        answer = (said) => {
          answer = undefined;
          resolve(said);
        };
      });
    },
    progress: (next) => {
      if (next.step === "installing" && now.step !== "installing") installingSince = Date.now();
      now = next;
      fill();
    },
    ready: () => {
      if (finished) return;
      finished = true;
      show({ kind: "ready" });
      // It leaves once the app's own window is there, so there is always one on the screen.
      app.once("browser-window-created", (_event, created: BrowserWindow) =>
        created.once("show", () => {
          if (!win.isDestroyed()) win.close();
        }),
      );
    },
  };
}
