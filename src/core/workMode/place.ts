import { existsSync } from "node:fs";
import { join } from "node:path";
import { settingFrom } from "@shared/envSettings";
import { type BuildFlavor, userDataFolderFor } from "@shared/userDataFolders";

/**
 * Where the app keeps its data when it runs work for another Mac's GM
 * (docs/work-mode.md): `work/` in its own folder for its flavor, in the home
 * folder of the macOS user it runs as. Nothing else in that folder is opened:
 * not the record, not the single-instance lock, not a sign-in.
 */

export type WorkModePlace = {
  readonly packaged: boolean;
  readonly flavor: BuildFlavor;
  /** Its own data: the grant, the lock. 0700, every file in it 0600. */
  readonly dataDir: string;
};

export type WorkModePlaceInput = {
  packaged: boolean;
  /** The app's flavor, as the main process reads it (src/main/userDataDir.ts). */
  flavor: BuildFlavor;
  /** The platform's application-data folder: Electron's `appData`. */
  appData: string;
  env: NodeJS.ProcessEnv;
};

export function workModePlace(input: WorkModePlaceInput): WorkModePlace {
  const base = { packaged: input.packaged, flavor: input.flavor };
  // A packaged app never takes its folder from the environment.
  const isolated = input.packaged
    ? undefined
    : settingFrom(input.env, "WORK_MODE_DATA_DIR")?.trim();
  if (isolated) return { ...base, dataDir: isolated };
  const own = join(input.appData, userDataFolderFor(input.flavor));
  return { ...base, dataDir: join(own, "work") };
}

/** Whether a work folder holds this computer's work: the grant it joined with, or a removal still to finish. */
export function holdsWork(dir: string): boolean {
  return existsSync(join(dir, "home.json")) || existsSync(join(dir, "left.json"));
}
