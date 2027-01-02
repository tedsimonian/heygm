import { type ChildProcess, execFile, spawn } from "node:child_process";
import { createServer } from "node:net";
import { promisify } from "node:util";
import { hostEnv } from "../hostEnv";
import { hostPlatform } from "../platform";
import { endWindowsTree } from "../tasks/windowsTree";
import { type AndroidSdk, findAndroidSdk, virtualPhones } from "./androidSdk";
import { NotTested, now, pause } from "./game";
import { LogLines } from "./logLines";

/**
 * A hidden throwaway copy of one of the person's virtual phones
 * (docs/playtest.md, "Android games"). `-read-only` keeps everything the
 * test does out of the person's own copy, and a port of its own keeps it
 * apart from an emulator or a real phone the person uses.
 */
export type AndroidPhone = {
  /** Runs one of adb's commands against this phone only, and answers what it printed. */
  adb: (args: string[], ms?: number) => Promise<Buffer>;
  /** Runs one command line inside the phone; no answer reads as an empty one. */
  shell: (command: string) => Promise<string>;
  /** Starts a command inside the phone that goes on, and takes what is written to it. */
  follow: (command: string, said: (text: string) => void) => ChildProcess;
  /** Why the phone is gone, or null while it runs. */
  closed: () => string | null;
  close: () => Promise<void>;
};

const BOOT_MS = 240_000;
const COMMAND_MS = 10_000;
const CLOSE_MS = 15_000;
/**
 * The last ports adb itself watches, where it finds a phone again after a lost
 * line; Android Studio starts from the first. Each phone takes two.
 */
const PORTS = [5584, 5582, 5580, 5578];
/** Written inside the throwaway copy only, so a copy that outlived its app is known as ours. */
const MARK = "heygm_playtest";

const run = promisify(execFile);

async function call(program: string, args: string[], ms = COMMAND_MS): Promise<Buffer> {
  const { stdout } = await run(program, args, {
    env: hostEnv(),
    encoding: "buffer",
    maxBuffer: 256 * 1024 * 1024,
    timeout: ms,
    windowsHide: true,
  });
  return stdout;
}

const free = (port: number): Promise<boolean> =>
  new Promise((resolve) => {
    const server = createServer();
    server.once("error", () => resolve(false));
    server.listen(port, "127.0.0.1", () => server.close(() => resolve(true)));
  });

function runs(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

/** Closes hidden phones an earlier run of the app left behind when it crashed, and no other. */
async function closeLeftBehind(adb: string): Promise<void> {
  const list = (await call(adb, ["devices"]).catch(() => Buffer.alloc(0))).toString("utf8");
  for (const port of PORTS) {
    const serial = `emulator-${port}`;
    if (!list.includes(serial)) continue;
    // i18n-exempt: a command inside the phone
    const mark = await call(adb, ["-s", serial, "shell", `settings get global ${MARK}`]).catch(
      () => null,
    );
    const owner = Number(mark?.toString("utf8").trim());
    if (!Number.isInteger(owner) || owner <= 0 || runs(owner)) continue;
    await call(adb, ["-s", serial, "emu", "kill"]).catch(() => {});
    for (let tries = 0; tries < 20 && !(await free(port)); tries++) await pause(500);
  }
}

// i18n-exempt: the report, served to the studio (docs/playtest.md)
async function sdkAndPhone(): Promise<{ sdk: AndroidSdk; name: string }> {
  const sdk = await findAndroidSdk();
  if (!sdk)
    throw new NotTested(
      // i18n-exempt: the report, served to the studio (docs/playtest.md)
      "Android games are tested on the Android emulator, and this computer has none. Settings, Game tests says how to get it.",
    );
  const name = (await virtualPhones(sdk))[0];
  if (!name)
    throw new NotTested(
      // i18n-exempt: the report, served to the studio (docs/playtest.md)
      "The Android emulator has no virtual phone yet. Settings, Game tests says how to make one.",
    );
  return { sdk, name };
}

// i18n-exempt: the report, served to the studio (docs/playtest.md)
export function whyClosed(said: string[]): string {
  const text = said.join("\n");
  if (/another emulator instance is running|running multiple emulators/i.test(text))
    // i18n-exempt: the report, served to the studio (docs/playtest.md)
    return "The virtual phone is already open on this computer. Close the Android emulator, then test again.";
  const last = said.findLast((line) => /\b(ERROR|FATAL|PANIC)\b/.test(line)) ?? "";
  // i18n-exempt: the report, served to the studio (docs/playtest.md)
  return `The Android emulator closed. ${last.replace(/^\w+\s*\|\s*/, "")}`.trim();
}

// i18n-exempt: the report, served to the studio (docs/playtest.md)
export async function openAndroidPhone(signal: AbortSignal): Promise<AndroidPhone> {
  const { sdk, name } = await sdkAndPhone();
  // Without the processor's help a phone takes many minutes to start, and every game in it looks frozen.
  await call(sdk.emulator, ["-accel-check"], 30_000).catch((error: { stdout?: Buffer }) => {
    const said = error.stdout?.toString("utf8").replaceAll(/\s+/g, " ").trim().slice(0, 300) ?? "";
    throw new NotTested(
      // i18n-exempt: the report, served to the studio (docs/playtest.md)
      `This computer cannot run the Android emulator at a useful speed until virtualization is on: ${said}`,
    );
  });
  // adb leaves a server running, which would hold this call open if it held our pipes.
  await new Promise<void>((resolve) => {
    const server = spawn(sdk.adb, ["start-server"], {
      env: hostEnv(),
      stdio: "ignore",
      windowsHide: true,
    });
    server.once("error", () => resolve());
    server.once("exit", () => resolve());
  });
  await closeLeftBehind(sdk.adb);
  let port: number | undefined;
  for (const each of PORTS)
    if (port === undefined && (await free(each)) && (await free(each + 1))) port = each;
  // i18n-exempt: the report, served to the studio (docs/playtest.md)
  if (port === undefined) throw new NotTested("No room is left for another Android emulator.");

  const windows = hostPlatform() === "win32";
  const log = new LogLines();
  let gone: string | null = null;
  const args = ["-avd", name, "-port", String(port), "-read-only", "-no-snapshot"];
  const child = spawn(sdk.emulator, [...args, "-no-window", "-no-audio", "-no-boot-anim"], {
    env: { ...hostEnv(), ANDROID_HOME: sdk.folder },
    stdio: ["ignore", "pipe", "pipe"],
    detached: !windows,
    windowsHide: true,
  });
  child.stdout?.on("data", (chunk: Buffer) => log.add(chunk.toString("utf8")));
  child.stderr?.on("data", (chunk: Buffer) => log.add(chunk.toString("utf8")));
  child.once("error", (error) => {
    // i18n-exempt: the report, served to the studio (docs/playtest.md)
    gone ??= `The Android emulator did not start: ${error.message}.`;
  });
  child.once("exit", () => {
    gone ??= whyClosed(log.lines());
  });

  const on = ["-s", `emulator-${port}`];
  const phone: AndroidPhone = {
    adb: (command, ms) => call(sdk.adb, [...on, ...command], ms),
    shell: async (command) =>
      (await call(sdk.adb, [...on, "shell", command]).catch(() => Buffer.alloc(0)))
        .toString("utf8")
        .trim(),
    follow: (command, said) => {
      const following = spawn(sdk.adb, [...on, "shell", command], {
        env: hostEnv(),
        stdio: ["pipe", "pipe", "ignore"],
        windowsHide: true,
      });
      following.once("error", () => {});
      following.stdout?.on("data", (chunk: Buffer) => said(chunk.toString("utf8")));
      return following;
    },
    closed: () => gone,
    close: async () => {
      if (gone !== null) return;
      await phone.adb(["emu", "kill"]).catch(() => {});
      const until = now() + CLOSE_MS;
      while (phone.closed() === null && now() < until) await pause(100);
      if (phone.closed() !== null || child.pid === undefined) return;
      if (windows) endWindowsTree(child.pid, () => child.kill());
      else
        try {
          process.kill(-child.pid, "SIGKILL");
        } catch {}
    },
  };
  try {
    const until = now() + BOOT_MS;
    // i18n-exempt: a command inside the phone
    while ((await phone.shell("getprop sys.boot_completed")) !== "1") {
      const why = phone.closed();
      if (why !== null) throw new NotTested(why);
      // i18n-exempt: the report, served to the studio (docs/playtest.md)
      if (signal.aborted) throw new NotTested("The test was stopped before it began.");
      if (now() > until)
        // i18n-exempt: the report, served to the studio (docs/playtest.md)
        throw new NotTested(`The Android emulator did not start in ${BOOT_MS / 60_000} minutes.`);
      await pause(500);
    }
    // Android's own hints, fades and "app stopped" windows would cover the game.
    await phone.shell(
      [
        // i18n-exempt: a command inside the phone
        `settings put global ${MARK} ${process.pid}`,
        // i18n-exempt: a command inside the phone
        "settings put global hide_error_dialogs 1",
        // i18n-exempt: a command inside the phone
        "settings put secure immersive_mode_confirmations confirmed",
        // i18n-exempt: a command inside the phone
        "settings put global window_animation_scale 0",
        // i18n-exempt: a command inside the phone
        "settings put global transition_animation_scale 0",
        "wm dismiss-keyguard",
      ].join("; "),
    );
    return phone;
  } catch (error) {
    await phone.close();
    throw error;
  }
}
