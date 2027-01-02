import type { ChildProcess } from "node:child_process";
import { promisify } from "node:util";
import { gunzip } from "node:zlib";
import type { PlaytestKey } from "@shared/playtest";
import { type AndroidPhone, openAndroidPhone } from "./androidPhone";
import { CouldNotTell, NotTested, now, pause, type RunningGame, type StartGame } from "./game";
import { gameFile } from "./gameFiles";
import { LogLines } from "./logLines";
import type { Picture } from "./picture";

/**
 * An Android game in a hidden virtual phone (docs/playtest.md, "Android
 * games"). The phone answers everything the runner asks through adb, so
 * nothing is added to the game and any engine's APK will do.
 */

const INSTALL_MS = 180_000;
const CRASH_MS = 2_500;
const COMES_BACK_MS = 30_000;
/** Android hides its own bars just after a game's first picture, which can empty the screen for a moment. */
const OPENS_MS = 1_000;
const DRAWN_MS = 60_000;
/** Android remembers a layer's last 127 frames, about 2 seconds of a smooth game. */
const FRAMES_EVERY_MS = 700;

/** What a keyboard calls each key (USB HID usage tables, page 7); the first two are bits of their own. */
const MODIFIERS: Partial<Record<PlaytestKey, number>> = { Control: 1, Shift: 2 };
const NAMED_KEYS: Partial<Record<PlaytestKey, number>> = {
  Enter: 0x28,
  Escape: 0x29,
  Backspace: 0x2a,
  Tab: 0x2b,
  Space: 0x2c,
  ArrowRight: 0x4f,
  ArrowLeft: 0x50,
  ArrowDown: 0x51,
  ArrowUp: 0x52,
};
const usageOf = (key: PlaytestKey): number =>
  NAMED_KEYS[key] ??
  (/\d/.test(key) ? 0x1e + ((Number(key) + 9) % 10) : 0x04 + key.charCodeAt(0) - 97);

/** What an ordinary keyboard sends for the keys held now: the modifiers, an empty byte and up to six keys. */
export function keyReport(held: ReadonlySet<PlaytestKey>): number[] {
  const keys = [...held].filter((key) => MODIFIERS[key] === undefined).map(usageOf);
  const modifiers = [...held].reduce((bits, key) => bits | (MODIFIERS[key] ?? 0), 0);
  return [modifiers, 0, ...keys, 0, 0, 0, 0, 0, 0].slice(0, 8);
}

/** How a keyboard tells a computer what that report holds. */
const KEYBOARD = [
  [0x05, 0x01, 0x09, 0x06, 0xa1, 0x01, 0x05, 0x07],
  [0x19, 0xe0, 0x29, 0xe7, 0x15, 0x00, 0x25, 0x01, 0x75, 0x01, 0x95, 0x08, 0x81, 0x02],
  [0x95, 0x01, 0x75, 0x08, 0x81, 0x01],
  [0x95, 0x06, 0x75, 0x08, 0x15, 0x00, 0x25, 0x65, 0x19, 0x00, 0x29, 0x65, 0x81, 0x00, 0xc0],
].flat();
// i18n-exempt: the report, served to the studio (docs/playtest.md)
const KEYBOARD_NAME = "HeyGM test keyboard";
const KEYBOARD_MS = 10_000;

/**
 * Plugs a keyboard into the phone with Android's own `hid` tool. A virtual
 * phone takes a computer's keys only when its owner chose that, and
 * Android's `input` tool cannot hold a key down.
 */
function plugIn(phone: AndroidPhone) {
  const child = phone.follow("hid -", () => {});
  child.stdin?.on("error", () => {});
  const send = (what: object) => child.stdin?.write(`${JSON.stringify({ id: 1, ...what })}\n`);
  send({
    command: "register",
    name: KEYBOARD_NAME,
    vid: 0x18d1,
    pid: 0x5e01,
    bus: "usb",
    descriptor: KEYBOARD,
  });
  const held = new Set<PlaytestKey>();
  const there = (async () => {
    const until = now() + KEYBOARD_MS;
    while (now() < until) {
      // i18n-exempt: a command inside the phone
      if ((await phone.shell("dumpsys input")).includes(KEYBOARD_NAME)) return true;
      await pause(300);
    }
    return false;
  })();
  return {
    child,
    there,
    key: async (key: PlaytestKey, down: boolean): Promise<void> => {
      // i18n-exempt: the report, served to the studio (docs/playtest.md)
      if (!(await there)) throw new CouldNotTell("This virtual phone takes no keys from a test.");
      if (down) held.add(key);
      else held.delete(key);
      send({ command: "report", report: keyReport(held) });
    },
  };
}

const quoted = (text: string): string => `'${text.replaceAll("'", "'\\''")}'`;

/** `screencap`'s raw picture: width, height and format, on newer phones a color space, then the pixels. */
export function screenPicture(raw: Buffer): Picture {
  // i18n-exempt: the report, served to the studio (docs/playtest.md)
  if (raw.length < 12) throw new CouldNotTell("The phone gave no picture.");
  const [width, height, format] = [0, 4, 8].map((at) => raw.readUInt32LE(at)) as [
    number,
    number,
    number,
  ];
  const head = raw.length - width * height * 4;
  // 1 and 2 are the two ways to keep red, green, blue and one more byte.
  if ((format !== 1 && format !== 2) || (head !== 12 && head !== 16))
    // i18n-exempt: the report, served to the studio (docs/playtest.md)
    throw new CouldNotTell("The phone gave a picture this test cannot read.");
  const rgb = Buffer.allocUnsafe(width * height * 3);
  for (let from = head, to = 0; from < raw.length; from += 4) {
    rgb[to++] = raw[from] ?? 0;
    rgb[to++] = raw[from + 1] ?? 0;
    rgb[to++] = raw[from + 2] ?? 0;
  }
  return { width, height, rgb };
}

const unpacked = (packed: Buffer): Promise<Buffer> =>
  promisify(gunzip)(packed).catch(() => Buffer.alloc(0));

/** The game's own layers in `dumpsys SurfaceFlinger --list`, which newer phones print with more around each name. */
export function layersOf(list: string, game: string): string[] {
  return list.split(/\r?\n/).flatMap((line) => {
    const name = /^(?:RequestedLayerState\{)?(.*#\d+)(?: \w+=.*)?\}?$/.exec(line.trim())?.[1];
    return name?.includes(`${game}/`) &&
      !/^(ActivityRecord|Background for|Bounds for|Surface\(name=)|InputSink/.test(name)
      ? [name]
      : [];
  });
}

/** When each frame reached the screen, in the phone's own milliseconds. */
export function framesShown(latency: string): number[] {
  return latency.split(/\r?\n/).flatMap((line) => {
    const times = line.trim().split(/\s+/).map(Number);
    const shown = times[1] ?? 0;
    // A frame still on its way has the largest number there is.
    return times.length === 3 && shown > 0 && shown < 1e18 ? [shown / 1e6] : [];
  });
}

/** One line of the phone's log without its level and number, which would hide what the game said. */
const logLine = (line: string): string => line.replace(/^[A-Z]\/(.*?)\s*\(\s*\d+\): /, "$1: ");

// i18n-exempt: the report, served to the studio (docs/playtest.md)
async function installed(phone: AndroidPhone, apk: string, game: string): Promise<string> {
  await phone.adb(["wait-for-device"], COMES_BACK_MS).catch(() => {});
  // The person may have an older copy with another signature, which Android would not replace.
  await phone.adb(["uninstall", game]).catch(() => {});
  try {
    await phone.adb(["install", "--no-incremental", "-g", apk], INSTALL_MS);
  } catch (error) {
    const said = `${(error as { stderr?: Buffer }).stderr ?? ""} ${(error as Error).message}`;
    const why = /INSTALL_\w+[^\n\r\]]*/.exec(said)?.[0] ?? said.trim().slice(0, 300);
    // i18n-exempt: the report, served to the studio (docs/playtest.md)
    throw new NotTested(`The virtual phone did not take the game: ${why}`);
  }
  const answer = await phone.shell(
    // i18n-exempt: a command inside the phone
    `cmd package resolve-activity --brief -c android.intent.category.LAUNCHER ${game}`,
  );
  const screen = answer.split(/\r?\n/).at(-1)?.trim() ?? "";
  if (!screen.startsWith(`${game}/`))
    // i18n-exempt: the report, served to the studio (docs/playtest.md)
    throw new NotTested(`The APK holds no game named ${game} that can be opened.`);
  return screen;
}

/** Plays on a phone that is already open, and leaves it open. */
// i18n-exempt: the report, served to the studio (docs/playtest.md)
export async function playOnPhone(
  phone: AndroidPhone,
  { plan, gameDir, signal }: Parameters<StartGame>[0],
): Promise<RunningGame> {
  // i18n-exempt: the report, served to the studio (docs/playtest.md)
  if (!("apk" in plan.start)) throw new NotTested("The plan names no APK to install.");
  const { package: game } = plan.start;
  // Plugged in before the game opens, because a game may start again when a keyboard comes.
  const keyboard = plugIn(phone);
  let screen: string;
  try {
    screen = await installed(phone, await gameFile(gameDir, plan.start.apk), game);
    // i18n-exempt: the report, served to the studio (docs/playtest.md)
    if (signal.aborted) throw new NotTested("The test was stopped before it began.");
  } catch (error) {
    keyboard.child.kill();
    throw error;
  }
  await keyboard.there;
  // i18n-exempt: a command inside the phone
  await phone.shell("logcat -b all -c");

  const log = new LogLines();
  const following: ChildProcess[] = [keyboard.child];
  const frames = new Set<number>();
  let end: ReturnType<RunningGame["ended"]> = null;
  let memoryMb: number | null = null;
  let lost: string | null = null;
  let drawn = false;
  let covered: string | null = null;
  let stopped = false;
  let size = { width: 0, height: 0 };
  /** How far this computer's clock is from the phone's, from the quickest answer so far. */
  let clock = { took: Number.POSITIVE_INFINITY, ahead: 0 };

  // i18n-exempt: a command inside the phone
  const seed = plan.seed === null ? "" : ` --es HEYGM_SEED ${plan.seed}`;
  const startedAt = now();
  // `-W` answers once the game has drawn its first picture.
  void phone
    // i18n-exempt: a command inside the phone
    .adb(["shell", `am start -W -n ${quoted(screen)}${seed}`], DRAWN_MS)
    .catch(() => {})
    .then(async () => {
      await pause(OPENS_MS);
      drawn = true;
    });

  /** Android ends a crashed game without a code, but keeps why. */
  let whyEnded: Promise<void> = Promise.resolve();
  const wentAway = (): void => {
    if (end !== null || stopped || phone.closed() !== null) return;
    const at = now();
    end = { at, code: null, signal: null };
    // i18n-exempt: a command inside the phone
    whyEnded = phone.shell("logcat -d -b crash -v brief").then((crash) => {
      if (!crash.includes(`Process: ${game}`) && !crash.includes(`>>> ${game}`)) return;
      end = { at, code: null, signal: "crashed" };
      log.add(`${crash}\n`);
    });
  };
  let rest = "";
  const watching = phone.follow(
    // i18n-exempt: a command inside the phone
    `n=0; while ! p=$(pidof -s ${game}) && [ $n -lt 100 ]; do n=$((n+1)); sleep 0.1; done; echo pid $p; while grep VmRSS /proc/$p/status; do sleep 0.2; done 2>/dev/null; echo gone`,
    (text) => {
      const lines = (rest + text).split(/\r?\n/);
      rest = lines.pop() ?? "";
      for (const line of lines) {
        const pid = /^pid (\d+)$/.exec(line)?.[1];
        const kb = /^VmRSS:\s*(\d+) kB/.exec(line)?.[1];
        if (pid)
          following.push(
            // i18n-exempt: a command inside the phone
            phone.follow(`logcat --pid=${pid} -v brief '*:I'`, (said) => log.add(said)),
          );
        else if (kb) memoryMb = (Number(kb) * 1024) / 1e6;
        else if (line === "gone") wentAway();
      }
    },
  );
  watching.once("close", () => {
    if (end === null && !stopped)
      // i18n-exempt: the report, served to the studio (docs/playtest.md)
      lost =
        "The line to the virtual phone dropped, so nothing can be said of the game. Test again.";
  });
  following.push(watching);

  const countFrames = async (): Promise<void> => {
    const before = now();
    // i18n-exempt: a command inside the phone
    const up = Number((await phone.shell("cat /proc/uptime")).split(" ")[0]);
    const after = now();
    if (up > 0 && after - before < clock.took)
      clock = { took: after - before, ahead: (before + after) / 2 - up * 1000 };
    // i18n-exempt: a command inside the phone
    const layers = layersOf(await phone.shell("dumpsys SurfaceFlinger --list"), game);
    if (layers.length === 0) return;
    // i18n-exempt: a command inside the phone
    const asked = layers.map((name) => `dumpsys SurfaceFlinger --latency ${quoted(name)}`);
    // Two layers shown at once are one frame.
    for (const at of framesShown(await phone.shell(asked.join("; ")))) frames.add(Math.round(at));
  };
  let counting: Promise<void> = Promise.resolve();
  const count = (async () => {
    while (!stopped && phone.closed() === null) {
      counting = countFrames().catch(() => {});
      await counting;
      await pause(FRAMES_EVERY_MS);
    }
  })();

  const stillThere = (): void => {
    const why = phone.closed() ?? lost;
    if (why !== null) throw new CouldNotTell(why);
  };
  return {
    startedAt,
    ready: async () => drawn,
    picture: async () => {
      stillThere();
      const [packed, focus] = await Promise.all([
        // Packed inside the phone: a bare picture is megabytes, which the line to it does not always survive.
        // i18n-exempt: a command inside the phone
        phone.adb(["exec-out", "screencap | gzip -1"]),
        // i18n-exempt: a command inside the phone
        phone.shell("dumpsys window | grep mCurrentFocus"),
      ]);
      covered = focus.includes(` ${game}/`)
        ? null
        : // i18n-exempt: the report, served to the studio (docs/playtest.md)
          `Something else is in front of the game on the phone: ${/ (\S+)\}/.exec(focus)?.[1] ?? "nothing with a name"}.`;
      if (covered !== null) {
        // A game that crashed leaves the phone's home screen, and is heard of a moment later.
        for (const until = now() + CRASH_MS; end === null && now() < until; ) await pause(100);
        stillThere();
        throw new CouldNotTell(covered);
      }
      const picture = screenPicture(await unpacked(packed));
      size = picture;
      return picture;
    },
    key: keyboard.key,
    press: async (at, down) => {
      const x = Math.round(at.x * (size.width - 1));
      const y = Math.round(at.y * (size.height - 1));
      // i18n-exempt: a command inside the phone
      await phone.adb(["shell", `input motionevent ${down ? "DOWN" : "UP"} ${x} ${y}`]);
    },
    settle: async () => {
      await counting;
      await countFrames().catch(() => {});
      await whyEnded;
    },
    frames: () => (frames.size === 0 ? null : [...frames].map((at) => at + clock.ahead)),
    doubt: () => phone.closed() ?? lost ?? covered,
    ended: () => end,
    memoryMb: async () => {
      stillThere();
      return memoryMb;
    },
    log: () => log.lines().map(logLine),
    drawnBy: async () => {
      // i18n-exempt: a command inside the phone
      const said = await phone.shell("dumpsys SurfaceFlinger | grep GLES:");
      const by = said.replace(/^.*?GLES:\s*/s, "").split(/\r?\n/)[0] ?? "";
      return {
        // i18n-exempt: the report, served to the studio (docs/playtest.md)
        name: `a hidden Android emulator${by ? `: ${by}` : ""}`,
        graphicsCard: by === "" ? null : !/swiftshader|llvmpipe/i.test(by),
      };
    },
    stop: async () => {
      stopped = true;
      for (const child of following) child.kill();
      await phone.shell(`am force-stop ${game}`);
      await count;
    },
  };
}

export const startAndroidGame: StartGame = async (input) => {
  const phone = await openAndroidPhone(input.signal);
  try {
    const game = await playOnPhone(phone, input);
    return { ...game, stop: () => game.stop().finally(phone.close) };
  } catch (error) {
    await phone.close();
    throw error;
  }
};
