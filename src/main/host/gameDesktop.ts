import type { HostGameDesktop, HostGameWindow, HostWindowId } from "@core/host";
import koffi from "koffi";

/**
 * Windows' own calls for testing a Windows game in a window the person can
 * see (docs/playtest.md, "Windows games"): whose window is in front, real
 * key presses, pictures of that window's part of the screen, and a job that
 * ends the game with this app, even when the app crashes. It decides nothing:
 * `src/core/playtest/windowsGame.ts` says when a key may be pressed.
 *
 * A handle stays exactly as koffi gave it, a number or a bigint: many of
 * Windows' are too long for a number, which would name another object.
 */

type Calls = ReturnType<typeof load>;
let calls: Calls | undefined;

function load() {
  const user32 = koffi.load("user32.dll");
  const kernel32 = koffi.load("kernel32.dll");
  const gdi32 = koffi.load("gdi32.dll");
  // i18n-exempt: Windows functions' signatures
  return {
    lastInput: user32.func("int __stdcall GetLastInputInfo(void *info)"),
    ticks: kernel32.func("uint32_t __stdcall GetTickCount()"),
    front: user32.func("uintptr_t __stdcall GetForegroundWindow()"),
    setFront: user32.func("int __stdcall SetForegroundWindow(uintptr_t window)"),
    top: user32.func("uintptr_t __stdcall GetTopWindow(uintptr_t window)"),
    next: user32.func("uintptr_t __stdcall GetWindow(uintptr_t window, uint32_t which)"),
    ownerOf: user32.func(
      "uint32_t __stdcall GetWindowThreadProcessId(uintptr_t window, _Out_ uint32_t *pid)",
    ),
    visible: user32.func("int __stdcall IsWindowVisible(uintptr_t window)"),
    minimized: user32.func("int __stdcall IsIconic(uintptr_t window)"),
    hung: user32.func("int __stdcall IsHungAppWindow(uintptr_t window)"),
    className: user32.func("int __stdcall GetClassNameW(uintptr_t window, void *name, int size)"),
    clientRect: user32.func("int __stdcall GetClientRect(uintptr_t window, void *rect)"),
    toScreen: user32.func("int __stdcall ClientToScreen(uintptr_t window, void *point)"),
    post: user32.func(
      "int __stdcall PostMessageW(uintptr_t window, uint32_t message, uintptr_t w, intptr_t l)",
    ),
    send: user32.func("uint32_t __stdcall SendInput(uint32_t count, void *inputs, int size)"),
    scanOf: user32.func("uint32_t __stdcall MapVirtualKeyW(uint32_t code, uint32_t kind)"),
    metrics: user32.func("int __stdcall GetSystemMetrics(int which)"),
    clip: user32.func("int __stdcall ClipCursor(void *rect)"),
    pointerAt: user32.func("int __stdcall GetCursorPos(void *point)"),
    setPointer: user32.func("int __stdcall SetCursorPos(int x, int y)"),
    displays: user32.func(
      "int __stdcall EnumDisplayDevicesW(void *device, uint32_t index, void *info, uint32_t flags)",
    ),
    createJob: kernel32.func("uintptr_t __stdcall CreateJobObjectW(void *security, void *name)"),
    setJob: kernel32.func(
      "int __stdcall SetInformationJobObject(uintptr_t job, int kind, void *info, uint32_t size)",
    ),
    readJob: kernel32.func(
      "int __stdcall QueryInformationJobObject(uintptr_t job, int kind, void *info, uint32_t size, void *read)",
    ),
    joinJob: kernel32.func(
      "int __stdcall AssignProcessToJobObject(uintptr_t job, uintptr_t process)",
    ),
    endJob: kernel32.func("int __stdcall TerminateJobObject(uintptr_t job, uint32_t code)"),
    openProcess: kernel32.func(
      "uintptr_t __stdcall OpenProcess(uint32_t access, int inherit, uint32_t pid)",
    ),
    memoryOf: kernel32.func(
      "int __stdcall K32GetProcessMemoryInfo(uintptr_t process, void *info, uint32_t size)",
    ),
    closeHandle: kernel32.func("int __stdcall CloseHandle(uintptr_t handle)"),
    createDC: gdi32.func(
      "uintptr_t __stdcall CreateDCW(void *driver, void *device, void *port, void *mode)",
    ),
    compatibleDC: gdi32.func("uintptr_t __stdcall CreateCompatibleDC(uintptr_t dc)"),
    compatibleBitmap: gdi32.func(
      "uintptr_t __stdcall CreateCompatibleBitmap(uintptr_t dc, int width, int height)",
    ),
    select: gdi32.func("uintptr_t __stdcall SelectObject(uintptr_t dc, uintptr_t object)"),
    copy: gdi32.func(
      "int __stdcall BitBlt(uintptr_t to, int x, int y, int width, int height, uintptr_t from, int fromX, int fromY, uint32_t how)",
    ),
    print: user32.func("int __stdcall PrintWindow(uintptr_t window, uintptr_t dc, uint32_t flags)"),
    bits: gdi32.func(
      "int __stdcall GetDIBits(uintptr_t dc, uintptr_t bitmap, uint32_t first, uint32_t lines, void *bits, void *info, uint32_t usage)",
    ),
    deleteObject: gdi32.func("int __stdcall DeleteObject(uintptr_t object)"),
    deleteDC: gdi32.func("int __stdcall DeleteDC(uintptr_t dc)"),
  };
}

const api = (): Calls => {
  calls ??= load();
  return calls;
};

const wide = (text: string): Buffer => Buffer.from(`${text}\0`, "utf16le");
const textOf = (bytes: Buffer): string => bytes.toString("utf16le").split("\0")[0] ?? "";

const GW_HWNDNEXT = 2;
const WM_CLOSE = 0x0010;
const SRCCOPY = 0x00cc0020;
/** The content without the frame, drawn by the graphics card or not. */
const PW_CONTENT = 0x1 | 0x2;
/** A console the game may bring is not its picture. */
const CONSOLE_WINDOW = "ConsoleWindowClass";
const SMALLEST_WINDOW = 100;

const KEY_UP = 0x0002;
const EXTENDED = 0x0001;
const SCAN_CODE = 0x0008;
const MOUSE_MOVE = 0x0001;
const MOUSE_DOWN = 0x0002;
const MOUSE_UP = 0x0004;
const MOUSE_ANYWHERE = 0x4000 | 0x8000;

/** One `INPUT` of 64-bit Windows, 40 bytes. */
const INPUT_SIZE = 40;
function send(input: Buffer): void {
  if (api().send(1, input, INPUT_SIZE) !== 1) throw new Error("Windows refused the key press.");
}
function sendMouse(flags: number, x = 0, y = 0): void {
  const input = Buffer.alloc(INPUT_SIZE);
  input.writeInt32LE(x, 8);
  input.writeInt32LE(y, 12);
  input.writeUInt32LE(flags, 20);
  send(input);
}

function pidOf(window: HostWindowId): number {
  const pid = [0];
  return api().ownerOf(window, pid) === 0 ? 0 : (pid[0] ?? 0);
}

/** The part of the screen a window draws its content in; null when it has none. */
function areaOf(window: HostWindowId): HostGameWindow | null {
  const rect = Buffer.alloc(16);
  const point = Buffer.alloc(8);
  if (api().minimized(window) || !api().clientRect(window, rect) || !api().toScreen(window, point))
    return null;
  const [width, height] = [rect.readInt32LE(8), rect.readInt32LE(12)];
  if (width < SMALLEST_WINDOW || height < SMALLEST_WINDOW) return null;
  return { id: window, x: point.readInt32LE(0), y: point.readInt32LE(4), width, height };
}

function called(fn: Calls["copy"], ...args: unknown[]): Promise<number> {
  return new Promise((resolve, reject) => {
    fn.async(...args, (error: Error | null, answer: number) =>
      error ? reject(error) : resolve(answer),
    );
  });
}

/** Ends with this app: Windows ends every program in the job as the job's last handle closes. */
const KILL_ON_JOB_CLOSE = 0x2000;

function hold(pid: number): ReturnType<HostGameDesktop["hold"]> {
  const job = api().createJob(null, null);
  if (!job) throw new Error("Windows made no job for the game.");
  const limits = Buffer.alloc(144);
  limits.writeUInt32LE(KILL_ON_JOB_CLOSE, 16);
  // Set quota, end, and read about.
  const program = api().openProcess(0x0100 | 0x0001 | 0x1000, 0, pid);
  const held =
    program !== 0 && api().setJob(job, 9, limits, limits.length) && api().joinJob(job, program);
  if (program) api().closeHandle(program);
  if (!held) {
    api().closeHandle(job);
    throw new Error("Windows would not tie the game to this app.");
  }
  let open = true;
  const pids = (): number[] => {
    if (!open) return [];
    const list = Buffer.alloc(8 + 8 * 256);
    api().readJob(job, 3, list, list.length, null);
    const count = Math.min(256, list.readUInt32LE(4));
    return Array.from({ length: count }, (_, at) => Number(list.readBigUInt64LE(8 + at * 8)));
  };
  return {
    pids,
    memoryMb: () => {
      let bytes = 0;
      let found = false;
      for (const each of pids()) {
        const handle = api().openProcess(0x1000, 0, each);
        if (!handle) continue;
        const info = Buffer.alloc(80);
        info.writeUInt32LE(info.length, 0);
        if (api().memoryOf(handle, info, info.length)) {
          found = true;
          // What it holds in memory, or what it asked for, whichever is more.
          bytes += Math.max(Number(info.readBigUInt64LE(16)), Number(info.readBigUInt64LE(72)));
        }
        api().closeHandle(handle);
      }
      return found ? bytes / 1e6 : null;
    },
    end: () => {
      if (!open) return;
      api().endJob(job, 1);
      open = false;
      api().closeHandle(job);
    },
  };
}

/** A bitmap in memory that Windows draws into and the app reads back. */
function canvas(width: number, height: number) {
  const screen = api().createDC(wide("DISPLAY"), null, null, null);
  const memory = api().compatibleDC(screen);
  const bitmap = api().compatibleBitmap(screen, width, height);
  const before = api().select(memory, bitmap);
  api().select(memory, before);
  const info = Buffer.alloc(44);
  info.writeUInt32LE(40, 0);
  info.writeInt32LE(width, 4);
  info.writeInt32LE(-height, 8); // The top line first.
  info.writeUInt16LE(1, 12);
  info.writeUInt16LE(32, 14);
  return {
    draw: async (
      into: Buffer,
      how: (memory: HostWindowId, screen: HostWindowId) => Promise<number>,
    ) => {
      api().select(memory, bitmap);
      const drawn = await how(memory, screen);
      api().select(memory, before);
      const read = drawn ? await called(api().bits, screen, bitmap, 0, height, into, info, 0) : 0;
      if (read !== height) throw new Error("Windows gave no picture of the screen.");
    },
    close: () => {
      api().deleteObject(bitmap);
      api().deleteDC(memory);
      api().deleteDC(screen);
    },
  };
}

/** Pictures of one part of the screen, one at a time, off the main thread. */
function camera(width: number, height: number): ReturnType<HostGameDesktop["camera"]> {
  const sheet = canvas(width, height);
  let turn: Promise<unknown> = Promise.resolve();
  return {
    take: (x, y, into) => {
      if (into.length !== width * height * 4) throw new Error("The picture has another size.");
      const mine = turn.then(() =>
        sheet.draw(into, (memory, screen) =>
          called(api().copy, memory, 0, 0, width, height, screen, x, y, SRCCOPY),
        ),
      );
      turn = mine.catch(() => {});
      return mine;
    },
    close: async () => {
      await turn;
      sheet.close();
    },
  };
}

async function pictureOf({ id, width, height }: HostGameWindow): Promise<Buffer> {
  const sheet = canvas(width, height);
  try {
    const bgra = Buffer.alloc(width * height * 4);
    await sheet.draw(bgra, (memory) => called(api().print, id, memory, PW_CONTENT));
    return bgra;
  } finally {
    sheet.close();
  }
}

export function createGameDesktop(): HostGameDesktop {
  return {
    idleMs: () => {
      const info = Buffer.alloc(8);
      info.writeUInt32LE(8, 0);
      return api().lastInput(info) ? (api().ticks() - info.readUInt32LE(4)) >>> 0 : 0;
    },
    hold,
    biggestWindow: (pids) => {
      let biggest: HostGameWindow | null = null;
      let window: HostWindowId = api().top(0);
      // A list that changes while it is read could go round; no desktop holds this many.
      for (let count = 0; window && count < 10_000; count++) {
        if (api().visible(window) && pids.includes(pidOf(window))) {
          const name = Buffer.alloc(512);
          api().className(window, name, 256);
          const area = textOf(name) === CONSOLE_WINDOW ? null : areaOf(window);
          if (area && (!biggest || area.width * area.height > biggest.width * biggest.height))
            biggest = area;
        }
        window = api().next(window, GW_HWNDNEXT);
      }
      return biggest;
    },
    area: areaOf,
    frontPid: () => {
      const window = api().front();
      return window ? pidOf(window) : 0;
    },
    bringToFront: (window, insist) => {
      // Windows lets only the program that had the last input choose the front
      // window. A mouse event that moves and presses nothing makes that this
      // one, as Microsoft's PowerToys does; the person said yes to it.
      if (insist) sendMouse(0);
      api().setFront(window);
    },
    hung: (window) => api().hung(window) !== 0,
    askToClose: (window) => {
      api().post(window, WM_CLOSE, 0, 0);
    },
    key: ({ virtualKey, extended }, down) => {
      // By its place on the keyboard, as a real key: some games read nothing else.
      const input = Buffer.alloc(INPUT_SIZE);
      input.writeUInt32LE(1, 0);
      input.writeUInt16LE(virtualKey, 8);
      input.writeUInt16LE(Number(api().scanOf(virtualKey, 0)), 10);
      input.writeUInt32LE(SCAN_CODE | (extended ? EXTENDED : 0) | (down ? 0 : KEY_UP), 12);
      send(input);
    },
    pointer: (x, y) => {
      const [left, top, width, height] = [76, 77, 78, 79].map((which) =>
        Number(api().metrics(which)),
      ) as [number, number, number, number];
      sendMouse(
        MOUSE_MOVE | MOUSE_ANYWHERE,
        Math.ceil(((x - left) * 65_536) / width),
        Math.ceil(((y - top) * 65_536) / height),
      );
    },
    button: (down) => sendMouse(down ? MOUSE_DOWN : MOUSE_UP),
    pointerAt: () => {
      const point = Buffer.alloc(8);
      return api().pointerAt(point) ? { x: point.readInt32LE(0), y: point.readInt32LE(4) } : null;
    },
    freeMouse: (back) => {
      api().clip(null);
      if (back) api().setPointer(back.x, back.y);
    },
    camera,
    picture: pictureOf,
    graphics: () => {
      const info = Buffer.alloc(840);
      for (let index = 0; index < 16; index++) {
        info.fill(0);
        info.writeUInt32LE(info.length, 0);
        if (!api().displays(null, index, info, 0)) break;
        // The one the desktop is drawn with.
        if (info.readUInt32LE(324) & 0x4) return textOf(info.subarray(68, 324));
      }
      return "";
    },
  };
}
