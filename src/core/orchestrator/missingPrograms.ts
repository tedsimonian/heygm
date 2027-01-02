import { readdir } from "node:fs/promises";
import { win32 } from "node:path";
import { hostEnv } from "../hostEnv";
import { hostPlatform } from "../platform";
import { onSearchPathLater } from "../userBin";

/**
 * Programs a model reaches for in a script and a computer may not have
 * (docs/orchestrator-contract.md, "Programs this computer lacks"). One that
 * is missing is named before the first command: a helper wrote a change as a
 * Python script on a computer without Python, and then wrote it all again.
 */
// i18n-exempt: program names, read by a helper
const PROGRAMS = [
  { name: "Python", commands: ["python3", "python"] },
  { name: "Node.js", commands: ["node"] },
] as const;

/** Windows answers `python` with an opener of its store until Python is installed, here. */
const STORE_FOLDER = /[\\/]Microsoft[\\/]WindowsApps[\\/]?$/i;

export async function missingPrograms(
  env: NodeJS.ProcessEnv = hostEnv(),
  platform: string = hostPlatform(),
  list: (folder: string) => Promise<string[]> = readdir,
): Promise<string[]> {
  const folders = (env.PATH ?? "").split(platform === "win32" ? win32.delimiter : ":");
  const store = platform === "win32" ? folders.filter((folder) => STORE_FOLDER.test(folder)) : [];
  const real = {
    ...env,
    PATH: folders.filter((folder) => !store.includes(folder)).join(win32.delimiter),
  };
  const searched = store.length > 0 ? real : env;
  const missing: string[] = [];
  for (const { name, commands } of PROGRAMS) {
    const found = await Promise.all(
      commands.map((command) => onSearchPathLater(command, searched, platform)),
    );
    if (found.includes(true)) continue;
    // A Python from the store leaves a folder of its maker's beside the opener.
    const fromStore =
      name === "Python" &&
      (await Promise.all(store.map((folder) => list(folder).catch(() => [])))).some((names) =>
        // i18n-exempt: a folder name
        names.some((each) => each.startsWith("PythonSoftwareFoundation.")),
      );
    if (!fromStore) missing.push(name);
  }
  return missing;
}

/** The one line a helper reads, or nothing where every program is there. */
export function missingProgramsLine(missing: readonly string[] | undefined): string | undefined {
  if (!missing?.length) return undefined;
  // i18n-exempt: served to a helper model, not shown to a person
  return `This computer has no ${missing.join(" and no ")}: write no script that needs it, and do not install it.`;
}
