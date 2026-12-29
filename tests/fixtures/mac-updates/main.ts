import type { IpcMain } from "electron";
import { createManagedPolicy } from "../../../src/core/policy/managedPolicy";
import { readStandIns } from "../../../src/core/standIns";
import { laterChannelPolicy } from "../../../src/core/update/channelLock";
import {
  DIRECT_MAC_INSTALLATION,
  parseMacInstallation,
} from "../../../src/core/update/macInstallation";
import { MacUpdateProblem, MacUpdateReadyProblem } from "../../../src/core/update/macUpdates";
import {
  PUBLIC_RELEASE_NAMES,
  publicBuildsUrl,
  releaseSource,
} from "../../../src/core/update/releaseSource";
import { buildDownloadUrl, buildUpdateTarget } from "../../../src/core/update/updateChannels";
import { createInstalledUpdateChecker } from "../../../src/core/update/updateChecker";
import type { UpdateChannel } from "../../../src/shared/update";
import { UPDATE_PROBLEMS } from "../../../src/shared/updateWords";

/** The builds file an unsigned copy reads, naming each version's disk image. */
function builds(targets: Record<UpdateChannel, string | null>) {
  const entry = (version: string) => ({
    version,
    releaseUrl: releaseSource.releaseUrl(version),
    sourceCommit: "b".repeat(40),
    systems: {
      macos: Object.fromEntries(
        ["arm64", "x64"].map((chip) => [
          chip,
          {
            dmg: {
              url: buildDownloadUrl(
                version,
                `HeyGM-${version}-universal.dmg`,
                PUBLIC_RELEASE_NAMES,
              ),
              sha256: "a".repeat(64),
            },
          },
        ]),
      ),
    },
  });
  return {
    schemaVersion: 1,
    channels: Object.fromEntries(
      Object.entries(targets).flatMap(([channel, version]) =>
        version ? [[channel, entry(version)]] : [],
      ),
    ),
  };
}

/** A native-effect stand-in, not evidence of signing, download integrity or installed upgrades. */
export function install(
  ipcMain: IpcMain,
  dataRoot: string,
  currentVersion: string,
  receipt = DIRECT_MAC_INSTALLATION,
  unsigned = false,
) {
  const state = {
    targets: { stable: "0.5.0", alpha: "0.5.1-alpha.11" } as Record<UpdateChannel, string | null>,
    downloads: 0,
    installations: 0,
    failRestart: false,
    /** The feed cannot be read. */
    failCheck: false,
    checks: 0,
    opened: [] as string[],
    progress: (_: number) => {},
    finish: () => {},
    fail: (_: string) => {},
    /** Ends the download with an error the host did not write, as a dropped connection does. */
    drop: (_: string) => {},
    /**
     * The crew's work as an update saves it (`CrewWorkForUpdate`): with
     * `holdSave`, the save waits on `waitingFor` until `saved()`, and
     * Update later withdraws it; otherwise there is no running work to wait for.
     */
    holdSave: false,
    waitingFor: [] as string[],
    saves: 0,
    releases: 0,
    resuming: [] as string[],
    saved: () => {},
  };
  const installation = parseMacInstallation(receipt);
  const checker = createInstalledUpdateChecker({
    app: { packaged: true, platform: "darwin", userDataDir: dataRoot, version: currentVersion },
    // The administrator's policy is read as the app reads it, from the
    // policy folder the launch stands in, so a journey sets it by writing
    // that folder's file.
    policy: laterChannelPolicy(createManagedPolicy({ standIns: readStandIns(false, process.env) })),
    // Only the target metadata is stood in; no real cask artifact is downloaded by this UI fixture.
    fetchImpl: async (url) => {
      if (String(url).startsWith(publicBuildsUrl)) return Response.json(builds(state.targets));
      return new Response(
        JSON.stringify({
          schemaVersion: 1,
          targets: Object.fromEntries(
            Object.entries(state.targets).flatMap(([channel, version]) =>
              version
                ? [
                    [
                      channel,
                      buildUpdateTarget(
                        {
                          version,
                          assetName: `HeyGM-${version}-universal.zip`,
                          sha256: "a".repeat(64),
                          sourceCommit: "b".repeat(40),
                        },
                        installation.kind === "homebrew" ? installation.tap : undefined,
                      ),
                    ],
                  ]
                : [],
            ),
          ),
        }),
      );
    },
    openExternal: (url) => {
      state.opened.push(url);
    },
    work: {
      save: ({ signal, waiting }) => {
        state.saves++;
        if (!state.holdSave) return Promise.resolve("saved");
        waiting(state.waitingFor);
        return new Promise((resolve) => {
          signal.addEventListener("abort", () => resolve("withdrawn"), { once: true });
          state.saved = () => {
            waiting([]);
            resolve("saved");
          };
        });
      },
      release: () => {
        state.releases++;
      },
      resuming: () => state.resuming,
    },
    macDriver: {
      installation,
      ...(unsigned ? { unsigned } : {}),
      check: async (channel) => {
        state.checks++;
        if (state.failCheck) throw new Error("The feed could not be read.");
        const version = state.targets[channel];
        return version ? { version, releaseUrl: releaseSource.releaseUrl(version) } : null;
      },
      download: async (_, progress, signal) => {
        state.downloads++;
        state.progress = progress;
        await new Promise<void>((resolve, reject) => {
          const abort = () => reject(new Error("Cancelled"));
          state.finish = () => {
            signal.removeEventListener("abort", abort);
            resolve();
          };
          state.fail = (message) => {
            signal.removeEventListener("abort", abort);
            reject(new MacUpdateProblem(message));
          };
          state.drop = (message) => {
            signal.removeEventListener("abort", abort);
            reject(new Error(message));
          };
          signal.addEventListener("abort", abort, { once: true });
        });
      },
      install: async () => {
        state.installations++;
        if (state.failRestart) throw new MacUpdateReadyProblem(UPDATE_PROBLEMS.staged);
      },
    },
  });
  for (const name of [
    "inf:update:status",
    "inf:update:check",
    "inf:update:channel",
    "inf:update:install",
    "inf:update:later",
    "inf:update:open-release",
  ])
    ipcMain.removeHandler(name);
  ipcMain.handle("inf:update:status", () => checker.getStatus());
  ipcMain.handle("inf:update:check", () => checker.checkNow());
  ipcMain.handle("inf:update:channel", (_, channel) => checker.setChannel?.(channel));
  ipcMain.handle("inf:update:install", () => checker.install());
  ipcMain.handle("inf:update:later", () => checker.later?.() ?? checker.getStatus());
  ipcMain.handle("inf:update:open-release", () => checker.openReleasePage());
  return state;
}
