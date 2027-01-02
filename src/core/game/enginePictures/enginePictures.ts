import { spawn } from "node:child_process";
import { mkdir, readdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import type { EngineHere } from "@shared/engines";
import { findProjects } from "../../gameAssets/engines";
import { hostEnv } from "../../hostEnv";
import { killGroup } from "../../jobs/jobManager";
import { hostPlatform } from "../../platform";
import { openScreen } from "../../playtest/linuxGame";
import { decodePng, isBlank, type Picture } from "../../playtest/picture";
import { copyGame } from "./gameCopy";
import { GODOT_OVERRIDE, GODOT_SCRIPT, UNITY_SCRIPT } from "./scripts";

const PICTURED = ["godot", "unity"] as const;
type Pictured = (typeof PICTURED)[number];
/** A job's game that an engine on this computer opens. */
export type EngineGame = { engine: Pictured; program: string; folder: string };

/** The least time from one picture to the next: Unity opens its whole editor for each. */
export const PICTURE_EVERY_MS: Record<Pictured, number> = { godot: 30_000, unity: 120_000 };
const GODOT_MS = 90_000;
/** The first opening of a Unity project reads every one of its files. */
const UNITY_MS = 15 * 60_000;

type Run = { args: string[]; cwd: string; ms: number; env?: Record<string, string> };

type Options = {
  /** Holds HeyGM's own copies, and nothing else. */
  folder: string;
  /** The engines the person let the app look for (docs/playtest.md, "The engine check"). */
  engines: () => Promise<readonly EngineHere[]>;
  platform?: NodeJS.Platform;
};

/**
 * A picture of a game made with an engine (docs/game-path.md, "Pictures of
 * an engine's game"): the engine opens HeyGM's own copy of the game, and a
 * script in that copy saves the picture. No model takes part. The helper's
 * files are only read, so a picture never holds up the work.
 */
export class EnginePictures {
  private readonly stopping = new Map<string, AbortController>();
  private readonly cleared: Promise<unknown>;

  constructor(private readonly options: Options) {
    // Copies of a run that ended without closing.
    this.cleared = rm(options.folder, { recursive: true, force: true }).catch(() => {});
  }

  /** Whether a game made with this engine can be pictured on this computer. */
  async opens(engine: string): Promise<boolean> {
    const here = (await this.options.engines()).find(({ id }) => id === engine);
    return isPictured(engine) && here?.state === "found";
  }

  /** The game in a job's working copy, or null when no engine here can open it. */
  async gameIn(workingCopy: string): Promise<EngineGame | null> {
    const project = (await findProjects(workingCopy)).find(({ engine }) => isPictured(engine));
    if (!project || !isPictured(project.engine)) return null;
    const engine = project.engine;
    const folder = join(workingCopy, project.folder);
    const here = (await this.options.engines()).find(({ id }) => id === engine);
    if (here?.state !== "found" || !here.path) return null;
    const program =
      engine === "godot" ? await godotFor(folder, here) : await unityFor(folder, here.path);
    return program ? { engine, program, folder } : null;
  }

  async take(taskId: string, game: EngineGame): Promise<Picture | null> {
    const stop = new AbortController();
    this.stopping.set(taskId, stop);
    await this.cleared;
    const copy = join(this.options.folder, taskId);
    try {
      await mkdir(copy, { recursive: true });
      for (const left of ["heygm-first.png", "heygm-last.png", "heygm.log"])
        await rm(join(copy, left), { force: true });
      if (!(await copyGame(game.folder, copy, OWN[game.engine]))) return null;
      const ran = await (game.engine === "godot" ? this.godot : this.unity).call(
        this,
        game,
        copy,
        stop.signal,
      );
      return ran && !stop.signal.aborted ? await bestOf(copy) : null;
    } finally {
      if (this.stopping.get(taskId) === stop) this.stopping.delete(taskId);
      if (stop.signal.aborted) await this.remove(taskId);
    }
  }

  /** The job is over: its picture stops, and its copy goes. */
  async forget(taskId: string): Promise<void> {
    const taking = this.stopping.get(taskId);
    if (taking) taking.abort();
    else await this.remove(taskId);
  }

  dispose(): void {
    for (const stop of this.stopping.values()) stop.abort();
    void rm(this.options.folder, { recursive: true, force: true }).catch(() => {});
  }

  private remove(taskId: string): Promise<void> {
    return rm(join(this.options.folder, taskId), {
      recursive: true,
      force: true,
      maxRetries: 5,
      retryDelay: 500,
    }).catch(() => {});
  }

  private async godot(
    { program, folder }: EngineGame,
    copy: string,
    signal: AbortSignal,
  ): Promise<boolean> {
    await writeFile(join(copy, "heygm_picture.gd"), GODOT_SCRIPT);
    // The game may have an override of its own, and the later line wins.
    const own = await readFile(join(folder, "override.cfg"), "utf8").catch(() => "");
    await writeFile(join(copy, "override.cfg"), `${own}\n${GODOT_OVERRIDE}`);
    // What the game saves stays in the copy, so the person's own saves are never touched.
    const data = join(copy, ".heygm-data");
    await mkdir(data, { recursive: true });
    const env = {
      APPDATA: data,
      LOCALAPPDATA: data,
      XDG_DATA_HOME: data,
      XDG_CONFIG_HOME: data,
      XDG_CACHE_HOME: data,
    };
    const run = { cwd: copy, ms: GODOT_MS, env };
    // Reads new pictures and sounds into the copy; a game with nothing new is ready at once.
    await this.run(program, { ...run, args: ["--headless", "--path", copy, "--import"] }, signal);
    if (signal.aborted) return false;
    // i18n-exempt: the engine's own options
    const args = ["--path", copy, "--audio-driver", "Dummy", "--windowed"];
    const code = await this.run(program, { ...run, args }, signal);
    const log = await readFile(join(copy, "heygm.log"), "utf8").catch(() => "");
    return code === 0 && !/^\s*(SCRIPT ERROR|ERROR: Failed (to load|loading))/m.test(log);
  }

  private async unity(
    { program }: EngineGame,
    copy: string,
    signal: AbortSignal,
  ): Promise<boolean> {
    // i18n-exempt: a folder Unity looks for
    const script = join(copy, UNITY_FOLDER, "Editor", "HeyGMPicture.cs");
    await mkdir(dirname(script), { recursive: true });
    await writeFile(script, UNITY_SCRIPT);
    const args = [
      "-batchmode",
      "-projectPath",
      copy,
      "-executeMethod",
      "HeyGMPicture.Take",
      "-logFile",
      join(copy, "heygm.log"),
    ];
    return (await this.run(program, { cwd: copy, ms: UNITY_MS, args }, signal)) === 0;
  }

  /** Runs the engine once, on a hidden screen on Linux; null when it was stopped or never ran. */
  private async run(program: string, run: Run, signal: AbortSignal): Promise<number | null> {
    const windows = (this.options.platform ?? hostPlatform()) === "win32";
    const linux = (this.options.platform ?? hostPlatform()) === "linux";
    const screen = linux ? await openScreen({ width: 1280, height: 720 }) : null;
    try {
      const env = { ...hostEnv(), ...run.env };
      if (screen) {
        for (const name of ["WAYLAND_DISPLAY", "XAUTHORITY", "PULSE_SERVER"]) delete env[name];
        env.DISPLAY = `:${screen.display}`;
      }
      return await new Promise<number | null>((done) => {
        const child = spawn(program, run.args, {
          cwd: run.cwd,
          env,
          detached: !windows,
          windowsHide: true,
          stdio: "ignore",
        });
        const stop = () => killGroup({ child, windows }, "SIGKILL");
        const timer = setTimeout(stop, run.ms);
        const end = (code: number | null) => {
          clearTimeout(timer);
          signal.removeEventListener("abort", stop);
          done(code);
        };
        child.once("error", () => end(null));
        child.once("exit", (code) => end(code));
        signal.addEventListener("abort", stop, { once: true });
        if (signal.aborted) stop();
      });
    } finally {
      screen?.child.kill("SIGTERM");
    }
  }
}

const isPictured = (engine: string): engine is Pictured =>
  (PICTURED as readonly string[]).includes(engine);

const UNITY_FOLDER = "Assets/HeyGMPicture";
/** Made by the engine in each copy for itself, or put there by HeyGM. */
const OWN: Record<Pictured, (path: string) => boolean> = {
  godot: (path) => /^(\.|heygm[-_.]|override\.cfg$|node_modules$)/.test(path),
  unity: (path) =>
    /^(\.|heygm[-.]|(Library|Temp|Obj|Logs|UserSettings|Builds?|node_modules)$)/i.test(path) ||
    path.startsWith(UNITY_FOLDER),
};

/** Godot 4.3 or newer, which can read a game in without opening it, and no C# game, whose code a picture would have to build first. */
async function godotFor(folder: string, { path, version }: EngineHere): Promise<string | null> {
  const [, major, minor] = /^(\d+)\.(\d+)/.exec(version ?? "") ?? [];
  if (major !== "4" || Number(minor) < 3) return null;
  const names = await readdir(folder);
  return names.some((name) => name.endsWith(".csproj")) ? null : path;
}

/** Only the version the game was made with: another one would rewrite it, or refuse it. */
async function unityFor(folder: string, path: string): Promise<string | null> {
  const said = await readFile(join(folder, "ProjectSettings/ProjectVersion.txt"), "utf8");
  const wanted = /^m_EditorVersion:\s*([\w.]+)/m.exec(said)?.[1];
  if (!wanted) return null;
  const exact = path.replace(/\d+\.\d+\.\d+[a-z]\d+/, wanted);
  if (!exact.includes(wanted)) return null;
  return stat(exact).then(
    () => exact,
    () => null,
  );
}

/** The game in play, or its title when play shows nothing yet. */
async function bestOf(copy: string): Promise<Picture | null> {
  for (const name of ["heygm-last.png", "heygm-first.png"]) {
    const png = await readFile(join(copy, name)).catch(() => null);
    const picture = png && decodePng(png);
    if (picture && !isBlank(picture)) return picture;
  }
  return null;
}
