/**
 * Where each build keeps its state: the folder under the platform's
 * application-data directory (`~/Library/Application Support` on macOS)
 * that becomes Electron's userData.
 *
 * The release keeps the folder Electron gives it - the package.json `name` -
 * so an installed app's data stays where it is from one version to the next.
 * `pnpm dev` opens the same folder, the person's own saved data, one app at a
 * time (src/main/userDataDir.ts `runFlavor`). The local dev bundle from
 * `electron-builder.dev.yml`, and a run from source that a test isolated,
 * keep the development folder, so neither opens the installed app's data.
 */

export type BuildFlavor = "release" | "dev";

/** The release's folder, and every other run's. */
export const RELEASE_USER_DATA_FOLDER = "heygm";
export const DEV_USER_DATA_FOLDER = "heygm-dev";

/** Every folder the app keeps, the release's first. */
export const USER_DATA_FOLDERS = [RELEASE_USER_DATA_FOLDER, DEV_USER_DATA_FOLDER] as const;

/**
 * The package.json key a packaged build is stamped with when it is not the
 * release: `electron-builder.dev.yml` adds `"heygmBuildFlavor": "dev"`
 * through `extraMetadata`, so the bundle carries its own flavor whatever
 * built it. A packaged build without the key is the release.
 */
export const BUILD_FLAVOR_KEY = "heygmBuildFlavor";
/** This build's own folder for its flavor. */
export function userDataFolderFor(flavor: BuildFlavor): string {
  return flavor === "dev" ? DEV_USER_DATA_FOLDER : RELEASE_USER_DATA_FOLDER;
}
