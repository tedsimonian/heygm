import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { createWriteStream } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { join } from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { windowsPowerShellEnv } from "@core/storage/ownerOnly";
import {
  findWindowsGit,
  GIT_FOR_WINDOWS,
  type InstallerSignature,
  isOfferedVersion,
  refuseDownloadedGit,
  type WindowsGit,
} from "@core/windowsGit";

/**
 * Git for Windows on an installed Windows app's first launch
 * (docs/windows.md, "Git for Windows"). Before the window opens the app
 * looks for a suitable Git (`@core/windowsGit`); with none its setup window
 * (./gitSetupWindow.ts) offers to install Git for Windows for this person
 * alone, or to close. On yes it downloads the pinned release from Git for
 * Windows' own releases, checks its SHA-256 and its publisher's signature
 * before anything runs, installs it with no administrator rights, no
 * question and no window of its own, and checks the version the new git
 * answers. Nothing else changes: the person's search path and Git settings
 * stay as they were, and removing HeyGM leaves Git installed.
 */

/** What stopped an install, as its window says it; the exact reason goes to the log. */
export type GitSetupFailure = "download" | "unsafe" | "install";

export type GitSetupProgress = {
  step: "downloading" | "installing";
  /** The share of the download that is in, 0 to 1. */
  share: number;
};

/** Where the person sees the setup; a run with no window answers `close` to everything. */
export type GitSetupScreen = {
  /** Offers the install, or, after a failure, another try. */
  readonly ask: (failed?: GitSetupFailure) => Promise<"install" | "close">;
  readonly progress: (now: GitSetupProgress) => void;
  readonly ready: () => void;
  /** Aborts once the person closes the window. */
  readonly closed: AbortSignal;
};

/** What the setup reaches; the real one is this PC, a test plants its own. */
export type GitSetupDeps = {
  readonly env: NodeJS.ProcessEnv;
  readonly find: () => Promise<WindowsGit | undefined>;
  /** Opens the window; asked for only once Git is missing. */
  readonly screen: () => GitSetupScreen;
  readonly log: (reason: string) => void;
  readonly tempDir: string;
  readonly download: (
    url: string,
    to: string,
    signal: AbortSignal,
    heard: (bytes: number) => void,
  ) => Promise<string>;
  readonly signature: (file: string) => Promise<InstallerSignature | undefined>;
  readonly install: (file: string) => Promise<number>;
};

export type GitSetupResult = { readonly git: WindowsGit } | { readonly quit: true };

/**
 * The Git this start uses: a suitable one already on the PC, or the one
 * the person chose to install. `quit` when they chose to close.
 */
export async function ensureWindowsGit(deps: GitSetupDeps): Promise<GitSetupResult> {
  const found = await deps.find();
  if (found) return { git: found };
  const screen = deps.screen();
  let failed: GitSetupFailure | undefined;
  for (;;) {
    if ((await screen.ask(failed)) === "close") return { quit: true };
    const outcome = await installOnce(deps, screen);
    // Whoever closed the window while it worked wanted HeyGM closed.
    if (screen.closed.aborted) return { quit: true };
    if ("git" in outcome) {
      screen.ready();
      return outcome;
    }
    deps.log(outcome.reason);
    failed = outcome.failed;
  }
}

async function installOnce(
  deps: GitSetupDeps,
  screen: GitSetupScreen,
): Promise<
  { readonly git: WindowsGit } | { readonly failed: GitSetupFailure; readonly reason: string }
> {
  const folder = await mkdtemp(join(deps.tempDir, "heygm-git-"));
  try {
    const file = join(folder, GIT_FOR_WINDOWS.file);
    screen.progress({ step: "downloading", share: 0 });
    let sha256: string;
    try {
      sha256 = await deps.download(GIT_FOR_WINDOWS.url, file, screen.closed, (bytes) =>
        screen.progress({
          step: "downloading",
          share: Math.min(1, bytes / GIT_FOR_WINDOWS.bytes),
        }),
      );
    } catch (error) {
      return { failed: "download", reason: `the download stopped: ${String(error)}` };
    }
    screen.progress({ step: "installing", share: 1 });
    const refused = refuseDownloadedGit(sha256, await deps.signature(file));
    if (refused) return { failed: "unsafe", reason: refused };
    if (screen.closed.aborted) return { failed: "install", reason: "the window was closed" };
    const code = await deps.install(file);
    if (code !== 0) return { failed: "install", reason: `the installer ended with code ${code}` };
    const git = await deps.find();
    if (!git) return { failed: "install", reason: "Git installed, but no install was found" };
    if (!isOfferedVersion(git.version))
      return { failed: "install", reason: `the installed Git answered "${git.version}"` };
    return { git };
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
}

export async function downloadFile(
  url: string,
  to: string,
  signal: AbortSignal,
  heard: (bytes: number) => void = () => {},
): Promise<string> {
  const response = await fetch(url, { signal, redirect: "follow" });
  if (!response.ok || !response.body) throw new Error(`the server answered ${response.status}`);
  const hash = createHash("sha256");
  let bytes = 0;
  const body = Readable.fromWeb(response.body as import("node:stream/web").ReadableStream);
  body.on("data", (chunk: Buffer) => {
    hash.update(chunk);
    bytes += chunk.length;
    heard(bytes);
  });
  await pipeline(body, createWriteStream(to), { signal });
  return hash.digest("hex");
}

function systemRoot(env: NodeJS.ProcessEnv): string {
  return env.SystemRoot ?? env.SYSTEMROOT ?? "C:\\Windows";
}

export function readSignature(
  env: NodeJS.ProcessEnv,
): (file: string) => Promise<InstallerSignature | undefined> {
  return (file) =>
    new Promise((resolve) => {
      const powershell = join(
        systemRoot(env),
        "System32",
        "WindowsPowerShell",
        "v1.0",
        "powershell.exe",
      );
      // The path rides the environment, never the command's text.
      const child = spawn(
        powershell,
        [
          "-NoProfile",
          "-NonInteractive",
          "-Command",
          "$s = Get-AuthenticodeSignature -LiteralPath $env:HEYGM_GIT_SETUP; " +
            "@{ status = [string]$s.Status; subject = [string]$s.SignerCertificate.Subject } | ConvertTo-Json -Compress",
        ],
        {
          env: { ...windowsPowerShellEnv(env, powershell), HEYGM_GIT_SETUP: file },
          windowsHide: true,
        },
      );
      let out = "";
      child.stdout.on("data", (chunk) => {
        out += String(chunk);
      });
      child.on("error", () => resolve(undefined));
      child.on("close", () => {
        try {
          const read = JSON.parse(out) as { status?: string; subject?: string };
          resolve({ status: read.status ?? "", subject: read.subject ?? "" });
        } catch {
          resolve(undefined);
        }
      });
    });
}

/**
 * Runs Git for Windows' installer for this person alone, with its defaults:
 * no question, no restart and no window, since HeyGM's own shows how far it is.
 */
export function runGitInstaller(env: NodeJS.ProcessEnv): (file: string) => Promise<number> {
  return (file) =>
    new Promise((resolve) => {
      const child = spawn(
        file,
        ["/VERYSILENT", "/SUPPRESSMSGBOXES", "/NORESTART", "/NOCANCEL", "/SP-", "/CURRENTUSER"],
        { env, windowsHide: true },
      );
      child.on("error", () => resolve(-1));
      child.on("close", (code) => resolve(code ?? -1));
    });
}

export function windowsGitDeps(
  env: NodeJS.ProcessEnv,
  tempDir: string,
  screen: GitSetupDeps["screen"],
): GitSetupDeps {
  return {
    env,
    find: () => findWindowsGit(env),
    screen,
    // i18n-exempt: a line for the log, not for a person
    log: (reason) => process.stderr.write(`Git for Windows: ${reason}\n`),
    tempDir,
    download: downloadFile,
    signature: readSignature(env),
    install: runGitInstaller(env),
  };
}
