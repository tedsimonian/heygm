import { describe, expect, it } from "vitest";
import { scratchDir } from "../../tests/helpers/scratchDirs";
import { GIT_FOR_WINDOWS, type WindowsGit } from "../core/windowsGit";
import {
  ensureWindowsGit,
  type GitSetupDeps,
  type GitSetupFailure,
  type GitSetupProgress,
} from "./windowsGitSetup";

/**
 * INF-4243 piece 1: an installed Windows app with no suitable Git offers
 * Git for Windows before it opens, and runs its installer only once the
 * download is the pinned release signed by its publisher
 * (docs/windows.md, "Git for Windows").
 */

const installed: WindowsGit = {
  root: "C:\\Users\\Ada\\AppData\\Local\\Programs\\Git",
  git: "C:\\Users\\Ada\\AppData\\Local\\Programs\\Git\\cmd\\git.exe",
  bash: "C:\\Users\\Ada\\AppData\\Local\\Programs\\Git\\bin\\bash.exe",
  version: `git version ${GIT_FOR_WINDOWS.version}.windows.1`,
};

const signed = { status: "Valid", subject: "CN=Johannes Schindelin, O=Johannes Schindelin, C=DE" };

/** A PC with no Git whose person answers each question in turn; what the window was told is recorded. */
function pcWithoutGit(
  answers: ("install" | "close")[],
  overrides: Partial<GitSetupDeps> = {},
  closed = new AbortController(),
) {
  const seen = {
    asked: [] as (GitSetupFailure | "first")[],
    progress: [] as GitSetupProgress[],
    ready: 0,
    installs: 0,
    logged: [] as string[],
    gitAfterInstall: installed as WindowsGit | undefined,
  };
  let ranInstaller = false;
  const deps: GitSetupDeps = {
    env: {},
    find: async () => (ranInstaller ? seen.gitAfterInstall : undefined),
    screen: () => ({
      ask: async (failed) => {
        seen.asked.push(failed ?? "first");
        return answers.shift() ?? "close";
      },
      progress: (now) => seen.progress.push(now),
      ready: () => {
        seen.ready += 1;
      },
      closed: closed.signal,
    }),
    log: (reason) => seen.logged.push(reason),
    tempDir: scratchDir("heygm-git-setup-"),
    download: async (_url, _to, _signal, heard) => {
      heard(GIT_FOR_WINDOWS.bytes / 2);
      return GIT_FOR_WINDOWS.sha256;
    },
    signature: async () => signed,
    install: async () => {
      seen.installs += 1;
      ranInstaller = true;
      return 0;
    },
    ...overrides,
  };
  return { deps, seen };
}

describe("Git for Windows on first launch", () => {
  it("uses a suitable Git already on the PC without opening a window", async () => {
    const { deps, seen } = pcWithoutGit([]);
    const screen = () => {
      throw new Error("no window should open");
    };
    expect(await ensureWindowsGit({ ...deps, screen, find: async () => installed })).toEqual({
      git: installed,
    });
    expect(seen.asked).toEqual([]);
  });

  it("installs nothing when the person chooses Close HeyGM", async () => {
    const { deps, seen } = pcWithoutGit(["close"]);
    expect(await ensureWindowsGit(deps)).toEqual({ quit: true });
    expect(seen.asked).toEqual(["first"]);
    expect(seen.installs).toBe(0);
  });

  it("downloads, checks and installs Git for Windows, showing how far it is, then opens with it", async () => {
    const { deps, seen } = pcWithoutGit(["install"]);
    expect(await ensureWindowsGit(deps)).toEqual({ git: installed });
    expect(seen.asked).toEqual(["first"]);
    expect(seen.progress).toEqual([
      { step: "downloading", share: 0 },
      { step: "downloading", share: 0.5 },
      { step: "installing", share: 1 },
    ]);
    expect(seen.ready).toBe(1);
    expect(seen.installs).toBe(1);
  });

  it("says a stopped download stopped, and installs on another try", async () => {
    let tries = 0;
    const { deps, seen } = pcWithoutGit(["install", "install"], {
      download: async () => {
        tries += 1;
        if (tries === 1) throw new Error("fetch failed");
        return GIT_FOR_WINDOWS.sha256;
      },
    });
    expect(await ensureWindowsGit(deps)).toEqual({ git: installed });
    expect(seen.asked).toEqual(["first", "download"]);
    expect(seen.logged.join()).toContain("fetch failed");
  });

  it("installs nothing once the person closes the window during the download", async () => {
    const closed = new AbortController();
    const { deps, seen } = pcWithoutGit(
      ["install"],
      {
        download: async () => {
          closed.abort();
          return GIT_FOR_WINDOWS.sha256;
        },
      },
      closed,
    );
    expect(await ensureWindowsGit(deps)).toEqual({ quit: true });
    expect(seen.installs).toBe(0);
    expect(seen.ready).toBe(0);
  });

  it("never runs an altered download, and says so", async () => {
    const { deps, seen } = pcWithoutGit(["install", "close"], {
      download: async () => "0".repeat(64),
    });
    expect(await ensureWindowsGit(deps)).toEqual({ quit: true });
    expect(seen.installs).toBe(0);
    expect(seen.asked).toEqual(["first", "unsafe"]);
  });

  it("never runs a download signed by someone else", async () => {
    const { deps, seen } = pcWithoutGit(["install", "close"], {
      signature: async () => ({ status: "Valid", subject: "CN=Mallory" }),
    });
    expect(await ensureWindowsGit(deps)).toEqual({ quit: true });
    expect(seen.installs).toBe(0);
    expect(seen.asked.at(-1)).toBe("unsafe");
  });

  it("refuses an installed Git that answers another version, and tries again on request", async () => {
    const { deps, seen } = pcWithoutGit(["install", "install", "close"]);
    seen.gitAfterInstall = { ...installed, version: "git version 2.40.0.windows.1" };
    expect(await ensureWindowsGit(deps)).toEqual({ quit: true });
    expect(seen.installs).toBe(2);
    expect(seen.asked).toEqual(["first", "install", "install"]);
  });
});
