import { mkdirSync } from "node:fs";
import { join } from "node:path";

/**
 * The settings that make `homeDir` a started app's home folder. Windows and
 * the programs on it read `%USERPROFILE%`, not `HOME`, and expand the
 * person's own folders from it; Windows answers none that is missing, so the
 * throwaway profile carries them. `%APPDATA%` and `%LOCALAPPDATA%` stay the
 * person's: the per-user Git for Windows lives under the latter.
 */
export function throwawayHome(homeDir: string): Record<string, string> {
  if (process.platform !== "win32") return { HOME: homeDir };
  for (const folder of ["Desktop", "Documents", "Downloads", "Music", "Pictures", "Videos"])
    mkdirSync(join(homeDir, folder), { recursive: true });
  for (const folder of [["Roaming"], ["Local"], ["Local", "Temp"]])
    mkdirSync(join(homeDir, "AppData", ...folder), { recursive: true });
  return { HOME: homeDir, USERPROFILE: homeDir };
}
