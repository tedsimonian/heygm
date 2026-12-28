import { SETUP_BLOCKS } from "@shared/clientSetup";
import type { GmFace } from "@shared/gmFace";
import * as m from "@shared/i18n/messages.generated";
import type { GitSetupFailure, GitSetupProgress } from "./windowsGitSetup";

// The words and buttons of Git for Windows' setup window, apart from the
// window that shows them (./gitSetupWindow.ts).

/** Where every button's form goes: a name nothing answers, read and stopped by the window. */
export const GIT_SETUP_ADDRESS = "https://git-setup.invalid/";

export function gitActionOf(url: string): "install" | "close" | undefined {
  if (!URL.canParse(url)) return undefined;
  const { origin, searchParams } = new URL(url);
  const asked = `${origin}/` === GIT_SETUP_ADDRESS ? searchParams.get("do") : null;
  return asked === "install" || asked === "close" ? asked : undefined;
}

/** How full the bar is: the download's own bytes, then the install's time, ever slower. */
export function gitSetupBlocks({ step, share }: GitSetupProgress, installingMs: number): number {
  const half = SETUP_BLOCKS / 2;
  return step === "downloading"
    ? Math.min(half - 1, Math.floor(share * half))
    : half + Math.floor((half - 1) * (1 - Math.exp(-installingMs / 30_000)));
}

export type GitView =
  | { kind: "ask" }
  | { kind: "failed"; why: GitSetupFailure }
  | { kind: "ready" }
  | { kind: "running"; blocks: number; step: GitSetupProgress["step"] };

const FAILED: Record<GitSetupFailure, () => { title: string; line: string }> = {
  download: () => ({
    title: m.accountsSetupStoppedDownload(),
    line: m.gitSetupFailedDownload(),
  }),
  unsafe: () => ({ title: m.gitSetupUnsafe(), line: m.gitSetupUnsafeWhy() }),
  install: () => ({ title: m.accountsSetupStopped(), line: m.gitSetupFailed() }),
};

const escapeHtml = (text: string): string =>
  text.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);

const stepWords = (step: GitSetupProgress["step"]): string =>
  step === "downloading" ? m.accountsSetupDownloading() : m.accountsSetupInstalling();

/** The bar and its step: the part the window draws again as it goes. */
export function gitBar(view: Extract<GitView, { kind: "running" }>): string {
  const words = escapeHtml(stepWords(view.step));
  return `<div class="blocks" role="progressbar" aria-label="${escapeHtml(m.gitSetupRunning())}" aria-valuemin="0" aria-valuemax="${SETUP_BLOCKS}" aria-valuenow="${view.blocks}" aria-valuetext="${words}">${Array.from(
    { length: SETUP_BLOCKS },
    (_, at) => `<i${at < view.blocks ? ' class="on"' : ""}></i>`,
  ).join("")}</div><span role="status">${words}</span>`;
}

export const GIT_FACES: Record<GitView["kind"], GmFace> = {
  ask: "listen",
  failed: "oops",
  ready: "star",
  running: "work",
};

/** The page; `picture` is the GM with its face for this view (`GIT_FACES`). */
export function gitBody(view: GitView, picture: string): string {
  const page = {
    ask: () => ({ title: m.gitSetupTitle(), line: m.gitSetupWhy(), main: m.gitSetupInstall() }),
    failed: () => ({
      ...FAILED[view.kind === "failed" ? view.why : "install"](),
      main: m.settingsForgeTryAgain(),
    }),
    ready: () => ({ title: m.gitSetupReady(), line: m.gitSetupOpens(), main: undefined }),
    running: () => ({ title: m.gitSetupRunning(), line: m.gitSetupAside(), main: undefined }),
  }[view.kind]();
  return `<main aria-label="${escapeHtml(page.title)}">
    ${picture}
    <h1>${escapeHtml(page.title)}</h1>
    ${view.kind === "running" ? `<div id="live">${gitBar(view)}</div>` : ""}
    <p>${escapeHtml(page.line)}</p>
    ${
      page.main
        ? `<form method="get" action="${GIT_SETUP_ADDRESS}">
    <button type="submit" name="do" value="install" class="main" autofocus>${escapeHtml(page.main)}</button>
    <button type="submit" name="do" value="close" class="quiet">${escapeHtml(m.gitSetupClose())}</button></form>`
        : ""
    }</main>`;
}
