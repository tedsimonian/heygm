import { access, readdir } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import type { EngineChoice } from "@shared/game/answers";
import type { EngineId } from "@shared/game/engineFacts";
import { isEngineId } from "@shared/game/engineRules";
import type { EngineHere } from "@shared/game/path";
import { hostEnv } from "../hostEnv";
import { hostPlatform } from "../platform";
import { onSearchPathLater } from "../userBin";

/**
 * Whether an engine is on this computer (docs/game-path.md, "Is the engine
 * here?"). It looks for the engine's program by name and in the folders its
 * installer uses, and starts nothing. Many engines are a plain download the
 * person may keep anywhere, so `missing` never means it is not there.
 */
type Places = {
  /** Program names on the search path. */
  programs?: readonly string[];
  /** Folders whose presence means it is installed; one `*` matches a folder's name. */
  windows?: readonly string[];
  linux?: readonly string[];
};

const BROWSER: ReadonlySet<EngineId> = new Set([
  "phaser",
  "babylonjs",
  "playcanvas",
  "construct",
  "twine",
]);

// i18n-exempt: folder names, the same in every language
const PLACES: Partial<Record<EngineId, Places>> = {
  godot: { programs: ["godot", "godot4"], windows: ["{programs}\\Godot*"] },
  unity: {
    windows: ["{programs}\\Unity\\Hub\\Editor\\*"],
    linux: ["{home}/Unity/Hub/Editor/*"],
  },
  unreal: { windows: ["{programs}\\Epic Games\\UE_*"] },
  gamemaker: { windows: ["{programs}\\GameMaker*"], linux: ["/opt/GameMaker*"] },
  gdevelop: { programs: ["gdevelop"], windows: ["{local}\\Programs\\gdevelop*"] },
  rpgmaker: { windows: ["{programs86}\\Steam\\steamapps\\common\\RPG Maker MZ"] },
  renpy: { programs: ["renpy"] },
  monogame: { programs: ["dotnet"] },
  love: { programs: ["love"], windows: ["{programs}\\LOVE"] },
  bevy: { programs: ["cargo"] },
};

export type EngineLook = {
  platform?: NodeJS.Platform;
  env?: NodeJS.ProcessEnv;
  home?: string;
};

export async function engineHere(
  choice: EngineChoice,
  { platform = hostPlatform(), env = hostEnv(), home = homedir() }: EngineLook = {},
): Promise<EngineHere> {
  if (choice.kind === "none") return { state: "browser" };
  if (choice.kind === "other" || !isEngineId(choice.id)) return { state: "unknown" };
  if (BROWSER.has(choice.id)) return { state: "browser" };
  const places = PLACES[choice.id];
  const folders = platform === "win32" ? places?.windows : places?.linux;
  if (!places || (!places.programs && !folders)) return { state: "unknown" };
  for (const program of places.programs ?? []) {
    if (await onSearchPathLater(program, env, platform)) return { state: "found" };
  }
  // i18n-exempt: folder names, the same in every language
  const roots: Record<string, string | undefined> = {
    home,
    programs: env.ProgramFiles ?? "C:\\Program Files",
    programs86: env["ProgramFiles(x86)"] ?? "C:\\Program Files (x86)",
    local: env.LOCALAPPDATA,
  };
  for (const pattern of folders ?? []) {
    const root = /^\{(\w+)\}/.exec(pattern);
    const base = root?.[1] === undefined ? "" : roots[root[1]];
    if (base === undefined) continue;
    const where = await firstMatch(base + pattern.slice(root?.[0].length ?? 0), platform);
    if (where) return { state: "found", where };
  }
  return { state: "missing" };
}

/** The newest folder a pattern names, by name; its last part alone may hold a `*`. */
async function firstMatch(pattern: string, platform: NodeJS.Platform): Promise<string | undefined> {
  const cut = pattern.lastIndexOf(platform === "win32" ? "\\" : "/");
  const parent = pattern.slice(0, cut);
  const last = pattern.slice(cut + 1);
  try {
    if (!last.endsWith("*")) {
      await access(pattern);
      return pattern;
    }
    const start = last.slice(0, -1);
    const name = (await readdir(parent))
      .filter((entry) => entry.startsWith(start))
      .sort((a, b) => b.localeCompare(a, "en", { numeric: true }))[0];
    return name === undefined ? undefined : join(parent, name);
  } catch {
    return undefined;
  }
}
