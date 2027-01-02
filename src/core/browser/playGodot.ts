import { spawn } from "node:child_process";
import { mkdir, mkdtemp, readFile, rm, stat, writeFile } from "node:fs/promises";
import { basename, dirname, join, resolve, sep } from "node:path";
import { hostEnv } from "../hostEnv";
import { killGroup } from "../jobs/jobManager";
import { hostPlatform } from "../platform";
import { NotTested, now } from "../playtest/game";
import { ended, openScreen } from "../playtest/linuxGame";
import { decodePng } from "../playtest/picture";
import type { ComparePlaces } from "./comparePage";
import { GODOT_DRIVER } from "./godotDriver";
import { type BrowserAnswer, invalid, refused } from "./helperCommands";
import {
  type BrowserPlayInput,
  inside,
  PART_MAX_SECONDS,
  PHOTOS_MAX,
  type Played,
  playAnswer,
  playScripts,
  savePhoto,
  WHOLE_MAX_SECONDS,
} from "./playPage";

/**
 * A whole play of a Godot 4 game in one command (docs/task-browser.md, "A
 * Godot game"): the person's own Godot runs the game with a helper's script,
 * each frame one sixtieth of a second of the game however fast it is drawn.
 * Its window is on a hidden screen on Linux, and beyond the screen's edge and
 * without the keyboard elsewhere.
 */

const SIZE = { width: 1280, height: 720 };
const LOG_ERROR = /^\s*(USER )?(SCRIPT |SHADER )?ERROR: /;
/** What Godot says of any program that ends by itself; it is not the game's fault. */
const AT_EXIT = /at exit|were leaked/;

// i18n-exempt: a command's refusals, read in the helper's shell
const WORDS = {
  noFile: (page: string) => `There is no file ${page} in your working copy.`,
  old: "play needs a Godot 4 game: this project.godot is of an older Godot.",
  notImported: (folder: string, engine: string) =>
    `Godot has not read this copy's files yet. Run once: "${engine}" --headless --path "${folder}" --import`,
  notGodot: "--engine names the Godot program, such as godot or the path of Godot_v4.exe.",
  noEngine: (engine: string) =>
    `There is no program ${engine} on this computer's path. Name Godot with --engine <path>.`,
  ended: (code: number | null) => `Godot ended before the script did, with code ${code}.`,
  tooLong: (seconds: number) =>
    `Stopped after ${seconds} seconds. Go straight to what you test by setting the game's own values.`,
};

type Told =
  | { op: "check"; name: string; passed: boolean; saw: string }
  | { op: "photo"; name: string; file: string }
  | { op: "end"; failed?: string };

/** `clean` is absent when nothing was played. */
export async function playGodot(
  input: BrowserPlayInput,
  { evidenceDir, workingCopy, tempDir }: ComparePlaces,
): Promise<{ answer: BrowserAnswer; clean?: boolean }> {
  const at = resolve(input.folder ?? workingCopy, input.page);
  const page = inside(workingCopy, at);
  const project = page ? await readFile(at, "utf8").catch(() => undefined) : undefined;
  if (!page || project === undefined) return { answer: invalid(WORDS.noFile(input.page)) };
  if (!/^config_version\s*=\s*5\b/m.test(project)) return { answer: refused(WORDS.old) };
  const engine = input.engine ?? "godot";
  if (!/^godot/i.test(basename(engine))) return { answer: invalid(WORDS.notGodot) };
  const found = await playScripts(input, { workingCopy, tempDir });
  if ("missing" in found) return { answer: found.missing };
  const folder = dirname(at);
  if (!(await stat(join(folder, ".godot")).catch(() => undefined))?.isDirectory())
    return { answer: refused(WORDS.notImported(folder, engine)) };

  const size = input.size ?? SIZE;
  const screen =
    hostPlatform() === "linux"
      ? await openScreen(size).catch((error: unknown) => {
          if (error instanceof NotTested) return error;
          throw error;
        })
      : undefined;
  if (screen instanceof Error) return { answer: refused(screen.message) };
  await mkdir(tempDir, { recursive: true });
  const own = await mkdtemp(join(tempDir, "play-godot-"));
  const limit = input.part ? PART_MAX_SECONDS : WHOLE_MAX_SECONDS;
  const started = now();
  const played: Played = {
    what: page.split(sep).join("/"),
    seconds: 0,
    checks: [],
    photos: [],
    errors: [],
    outside: [],
  };
  try {
    const driver = join(own, "driver.gd");
    await writeFile(driver, GODOT_DRIVER);
    for (const [index, script] of found.files.entries()) {
      const out = join(own, String(index));
      await mkdir(out);
      const log = join(out, "godot.log");
      const args = [
        "--path",
        folder,
        "--log-file",
        log,
        "--windowed",
        "--resolution",
        `${size.width}x${size.height}`,
        "--audio-driver",
        // i18n-exempt: an argument of Godot
        "Dummy",
        "--disable-vsync",
        "--fixed-fps",
        "60",
        // The hidden screen has no graphics card.
        ...(screen ? ["--rendering-method", "gl_compatibility"] : ["--position", "-9000,-9000"]),
        "-s",
        driver,
        "--",
        script,
        out,
      ];
      const end = await run(engine, args, {
        cwd: folder,
        ...(screen ? { display: `:${screen.display}` } : {}),
        ms: started + limit * 1000 - now(),
      });
      if (end === "missing") return { answer: refused(WORDS.noEngine(engine)) };
      const told = lines(await readFile(join(out, "told.jsonl"), "utf8").catch(() => ""));
      for (const each of told) {
        if (each.op === "check")
          played.checks.push({
            name: each.name,
            passed: each.passed,
            ...(each.saw ? { saw: each.saw } : {}),
          });
        if (each.op !== "photo" || played.photos.length >= PHOTOS_MAX) continue;
        const picture = decodePng(await readFile(join(out, each.file)));
        played.photos.push(await savePhoto(evidenceDir, each.name, picture));
      }
      const logged = (await readFile(log, "utf8").catch(() => "")).split(/\r?\n/);
      played.errors.push(...logged.filter((line) => LOG_ERROR.test(line) && !AT_EXIT.test(line)));
      const last = told.find((each) => each.op === "end");
      played.failed = last
        ? last.failed
        : end === "late"
          ? WORDS.tooLong(limit)
          : WORDS.ended(end.code);
      if (played.failed) break;
    }
  } finally {
    screen?.child.kill("SIGTERM");
    await rm(own, { recursive: true, force: true, maxRetries: 3 }).catch(() => {});
  }
  played.seconds = (now() - started) / 1000;
  return playAnswer(evidenceDir, played);
}

/** Whole lines only: a game stopped in the middle of one leaves half of it. */
function lines(text: string): Told[] {
  return text
    .split("\n")
    .slice(0, -1)
    .map((line) => JSON.parse(line) as Told);
}

function run(
  engine: string,
  args: string[],
  { cwd, display, ms }: { cwd: string; display?: string; ms: number },
): Promise<"missing" | "late" | { code: number | null }> {
  return new Promise((settle) => {
    const windows = hostPlatform() === "win32";
    const env = hostEnv();
    if (display) {
      // A game that finds the person's own screen would use it.
      delete env.WAYLAND_DISPLAY;
      delete env.XAUTHORITY;
      Object.assign(env, { DISPLAY: display, XDG_SESSION_TYPE: "x11" });
    }
    const child = spawn(engine, args, {
      cwd,
      env,
      detached: !windows,
      windowsHide: true,
      stdio: "ignore",
    });
    let late = false;
    const timer = setTimeout(
      async () => {
        late = true;
        killGroup({ child, windows }, "SIGKILL");
        await ended(child, 5_000);
        settle("late");
      },
      Math.max(0, ms),
    );
    child.once("error", () => {
      clearTimeout(timer);
      settle("missing");
    });
    child.once("exit", (code) => {
      clearTimeout(timer);
      settle(late ? "late" : { code });
    });
  });
}
