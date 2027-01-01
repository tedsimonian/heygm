import { execFile } from "node:child_process";
import { constants, type Dirent } from "node:fs";
import { access, readdir, stat } from "node:fs/promises";
import { homedir } from "node:os";
import { delimiter, join } from "node:path";
import { ENGINES, type EngineHere, type EngineId } from "@shared/engines";
import { hostEnv } from "../hostEnv";
import { hostPlatform } from "../platform";

/**
 * Whether this computer has a game engine (docs/playtest.md, "The engine
 * check"): the one check every part of the app reads. It looks for program
 * names on the search path and in the usual install places, and asks only
 * command-line programs for their version, so no engine's window ever opens.
 * It runs only once the person let the app look.
 */

type Place = {
  /** Program names on the search path. */
  names?: readonly string[];
  /** Usual places; `*` stands for one folder's or file's part of a name, such as a version. */
  windows?: readonly string[];
  linux?: readonly string[];
  /** The program's own name in a folder the person points to. */
  inside: RegExp;
  /** Folders its program sits in, inside the folder the person points to. */
  deep?: readonly string[];
  /** Asks the program for its version; only for one that answers without opening a window. */
  version?: readonly string[];
  /** The program alone is not enough: with no version to name, the engine is missing. */
  needsVersion?: true;
};

const NODE: Place = { names: ["node"], inside: /^node(\.exe)?$/i, version: ["--version"] };

/** `%NAME%` is the environment's folder on Windows, `~` the person's own on Linux. */
// i18n-exempt: folder names on a computer
const PLACES: Record<EngineId, Place> = {
  godot: {
    names: ["godot", "godot4", "godot-mono"],
    windows: [
      "%LOCALAPPDATA%/Microsoft/WinGet/Links/godot.exe",
      "%ProgramFiles%/Godot*/Godot*.exe",
      "%ProgramFiles(x86)%/Steam/steamapps/common/Godot Engine/godot*.exe",
      "%USERPROFILE%/scoop/shims/godot.exe",
    ],
    linux: [
      "~/.local/share/Steam/steamapps/common/Godot Engine/godot*",
      "/var/lib/flatpak/exports/bin/org.godotengine.Godot",
      "~/.local/share/flatpak/exports/bin/org.godotengine.Godot",
    ],
    inside: /^godot.*(\.exe|x86_64|arm64|linux.*)?$/i,
    version: ["--version"],
  },
  unity: {
    windows: ["%ProgramFiles%/Unity/Hub/Editor/*/Editor/Unity.exe"],
    linux: ["~/Unity/Hub/Editor/*/Editor/Unity"],
    inside: /^unity(\.exe)?$/i,
  },
  unreal: {
    windows: ["%ProgramFiles%/Epic Games/UE_*/Engine/Binaries/Win64/UnrealEditor.exe"],
    linux: ["~/UnrealEngine*/Engine/Binaries/Linux/UnrealEditor"],
    inside: /^UnrealEditor(\.exe)?$/i,
    deep: ["Engine/Binaries/Win64", "Engine/Binaries/Linux"],
  },
  gamemaker: {
    windows: [
      "%ProgramFiles%/GameMaker*/GameMaker*.exe",
      "%ProgramFiles(x86)%/Steam/steamapps/common/GameMaker Studio 2/GameMaker*.exe",
    ],
    linux: ["/opt/GameMaker*/GameMaker*"],
    inside: /^GameMaker.*$/i,
  },
  defold: {
    windows: [
      "%ProgramFiles%/Defold/Defold.exe",
      "%LOCALAPPDATA%/Defold/Defold.exe",
      "%ProgramFiles(x86)%/Steam/steamapps/common/Defold/Defold.exe",
    ],
    linux: ["~/Defold/Defold", "/opt/Defold/Defold"],
    inside: /^Defold(\.exe)?$/i,
  },
  gdevelop: {
    names: ["gdevelop"],
    windows: ["%LOCALAPPDATA%/Programs/GDevelop*/GDevelop*.exe"],
    linux: ["/opt/GDevelop*/gdevelop*"],
    inside: /^gdevelop.*$/i,
  },
  construct: { inside: /^$/ },
  rpgmaker: {
    windows: [
      "%ProgramFiles%/KADOKAWA/RPGMZ/RPGMZ.exe",
      "%ProgramFiles(x86)%/KADOKAWA/RPGMZ/RPGMZ.exe",
      "%ProgramFiles(x86)%/Steam/steamapps/common/RPG Maker MZ/RPGMZ.exe",
    ],
    inside: /^RPGMZ\.exe$/i,
  },
  renpy: {
    names: ["renpy"],
    windows: ["%USERPROFILE%/renpy-*/renpy.exe", "%ProgramFiles(x86)%/RenPy/renpy.exe"],
    linux: ["~/renpy-*/renpy.sh"],
    inside: /^renpy(\.exe|\.sh)?$/i,
  },
  twine: { inside: /^$/ },
  phaser: NODE,
  babylonjs: NODE,
  playcanvas: NODE,
  // .NET that only runs finished programs has the same dotnet, and lists no SDK.
  monogame: {
    names: ["dotnet"],
    inside: /^dotnet(\.exe)?$/i,
    version: ["--list-sdks"],
    needsVersion: true,
  },
  love: {
    names: ["love"],
    windows: ["%ProgramFiles%/LOVE/love.exe", "%ProgramFiles(x86)%/LOVE/love.exe"],
    inside: /^love(\.exe|.*\.AppImage)?$/i,
  },
  bevy: { names: ["cargo"], inside: /^cargo(\.exe)?$/i, version: ["--version"] },
};

const NEWEST_FIRST = new Intl.Collator("en", { numeric: true });

/** The files a pattern names, newest version first; a part with `*` reads one folder, and no more. */
export async function placesMatching(pattern: string): Promise<string[]> {
  const [first = "", ...parts] = pattern.split("/");
  let found = [first === "" ? "/" : first];
  for (const part of parts) {
    if (!part.includes("*")) {
      found = found.map((folder) => join(folder, part));
      continue;
    }
    const name = new RegExp(
      `^${part
        .split("*")
        .map((text) => text.replace(/[.\\+?^${}()|[\]]/g, "\\$&"))
        .join(".*")}$`,
      "i",
    );
    const inside = await Promise.all(
      found.map(async (folder) =>
        (await readdir(folder).catch(() => [] as string[]))
          .filter((entry) => name.test(entry))
          .sort((a, b) => NEWEST_FIRST.compare(b, a))
          .map((entry) => join(folder, entry)),
      ),
    );
    found = inside.flat();
  }
  const runs = await Promise.all(found.map(isProgram));
  return found.filter((_file, index) => runs[index]);
}

async function isProgram(file: string): Promise<boolean> {
  try {
    if (!(await stat(file)).isFile()) return false;
    await access(file, constants.X_OK);
    return true;
  } catch {
    return false;
  }
}

function filled(pattern: string, env: NodeJS.ProcessEnv, home: string): string | null {
  let missing = false;
  const names = new Map(Object.entries(env).map(([name, value]) => [name.toUpperCase(), value]));
  const text = pattern.replace(/^~/, home).replace(/%([^%]+)%/g, (_, name: string) => {
    const value = names.get(name.toUpperCase());
    if (!value) missing = true;
    return value ?? "";
  });
  return missing ? null : text.replaceAll("\\", "/");
}

export async function onSearchPath(
  names: readonly string[],
  env: NodeJS.ProcessEnv,
  platform: NodeJS.Platform = hostPlatform(),
): Promise<string | null> {
  const windows = platform === "win32";
  const path = Object.entries(env).find(([name]) => name.toUpperCase() === "PATH")?.[1] ?? "";
  for (const folder of path.split(delimiter)) {
    if (!folder) continue;
    for (const name of names) {
      const file = join(folder, windows ? `${name}.exe` : name);
      if (await isProgram(file)) return file;
    }
  }
  return null;
}

/** The engine's program in a folder the person pointed to, or in a folder just inside it. */
export async function programIn(id: EngineId, folder: string): Promise<string | null> {
  const { inside, deep = [] } = PLACES[id];
  const read = (at: string): Promise<Dirent[]> =>
    readdir(at, { withFileTypes: true }).catch(() => []);
  const entries = await read(folder);
  const near = [
    folder,
    ...entries.filter((entry) => entry.isDirectory()).map((entry) => join(folder, entry.name)),
  ];
  const levels = [...near, ...near.flatMap((at) => deep.map((inner) => join(at, inner)))];
  for (const at of levels)
    for (const entry of await read(at)) {
      const file = join(at, entry.name);
      if (inside.test(entry.name) && (await isProgram(file))) return file;
    }
  return null;
}

/** The version an install folder is named for, such as `UE_5.6` or `6000.1.2f1`. */
export function versionInPath(path: string): string | null {
  const found = path.match(/(?:^|[\\/_v-])(\d+(?:\.\d+)+[a-z0-9]*)(?=$|[\\/_.-])/i);
  return found?.[1] ?? null;
}

/** The version in a program's answer: of a list with one on each line, the last, which is the newest. */
export function versionSaid(said: string): string | null {
  const version = /\d+(?:\.\d+)+[\w.-]*/;
  const listed = said.split("\n").filter((line) => line.search(version) === 0);
  return (listed.at(-1) ?? said).match(version)?.[0].slice(0, 100) ?? null;
}

function askVersion(program: string, args: readonly string[]): Promise<string | null> {
  return new Promise((resolve) => {
    execFile(
      program,
      [...args],
      { env: hostEnv(), timeout: 10_000, windowsHide: true, encoding: "utf8" },
      (_error, said) => resolve(versionSaid(said)),
    );
  });
}

export type EngineLook = {
  platform?: NodeJS.Platform;
  env?: NodeJS.ProcessEnv;
  home?: string;
  /** Folders the person pointed to. */
  pointed?: Partial<Record<EngineId, string>>;
  version?: (program: string, args: readonly string[]) => Promise<string | null>;
};

export async function findEngine(id: EngineId, look: EngineLook = {}): Promise<EngineHere> {
  const { name, page, needs } = ENGINES.find((engine) => engine.id === id) ?? ENGINES[0];
  const row = { id, name, page, path: null, version: null, pointed: false };
  if (needs === "browser") return { ...row, state: "browser" };
  const env = look.env ?? hostEnv();
  const platform = look.platform ?? hostPlatform();
  const place = PLACES[id];
  const folder = look.pointed?.[id];
  const own = folder ? await programIn(id, folder) : null;
  const usual = (platform === "win32" ? place.windows : place.linux) ?? [];
  let path = own ?? (place.names ? await onSearchPath(place.names, env, platform) : null);
  for (const pattern of usual) {
    if (path) break;
    const at = filled(pattern, env, look.home ?? homedir());
    path = (at && (await placesMatching(at))[0]) || null;
  }
  if (!path) return { ...row, state: "missing" };
  const said = place.version ? await (look.version ?? askVersion)(path, place.version) : null;
  if (place.needsVersion && !said) return { ...row, state: "missing" };
  const version = said ?? versionInPath(path);
  return { ...row, state: "found", path, version, pointed: own !== null };
}

export function findEngines(look: EngineLook = {}): Promise<EngineHere[]> {
  return Promise.all(ENGINES.map((engine) => findEngine(engine.id, look)));
}

/** Every engine before the person let the app look. */
export function enginesNotChecked(): EngineHere[] {
  return ENGINES.map(({ id, name, page, needs }) => ({
    id,
    name,
    page,
    state: needs === "browser" ? "browser" : "not-checked",
    path: null,
    version: null,
    pointed: false,
  }));
}
