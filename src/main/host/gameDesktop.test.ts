import { afterEach, describe, expect, it, vi } from "vitest";

/**
 * A stand-in for Windows that hands out handles as long as the real ones, and
 * knows each only by its exact value: a real PC's `0xfffffffffa010720` is too
 * long for a number, which turns it into another handle.
 */
function fakeWindows() {
  const given = new Set<unknown>();
  let next = 0xfffffffffa010720n;
  const handle = (): bigint => {
    next += 0x11n;
    given.add(next);
    return next;
  };
  const refused: string[] = [];
  const makes = /^uintptr_t __stdcall (\w+)/;
  const load = () => ({
    func: (signature: string) => {
      const name = /__stdcall (\w+)/.exec(signature)?.[1] ?? "";
      const names = signature
        .slice(signature.indexOf("(") + 1)
        .split(",")
        .map((each) => each.trim());
      const call = (...args: unknown[]): unknown => {
        names.forEach((each, at) => {
          if (each.startsWith("uintptr_t") && args[at] && !given.has(args[at]))
            refused.push(`${name} ${String(args[at])}`);
        });
        if (name === "GetDIBits") return args[3];
        // One window on the desktop, of the program with id 42.
        if (name === "GetWindow") return 0;
        if (name === "GetWindowThreadProcessId") {
          (args[1] as number[])[0] = 42;
          return 1;
        }
        if (name === "GetClientRect") {
          (args[1] as Buffer).writeInt32LE(640, 8);
          (args[1] as Buffer).writeInt32LE(480, 12);
          return 1;
        }
        if (name === "IsIconic") return 0;
        return makes.test(signature) ? handle() : 1;
      };
      return Object.assign(call, {
        async: (...args: unknown[]) => {
          const done = args.pop() as (error: null, answer: unknown) => void;
          done(null, call(...args));
        },
      });
    },
  });
  return { koffi: { load }, refused };
}

describe("Windows' own calls for a game's test", () => {
  afterEach(() => {
    vi.doUnmock("koffi");
    vi.resetModules();
  });

  it("keeps every handle exactly as Windows gave it", async () => {
    const { koffi, refused } = fakeWindows();
    vi.resetModules();
    vi.doMock("koffi", () => ({ default: koffi }));
    const { createGameDesktop } = await import("./gameDesktop");
    const desktop = createGameDesktop();

    const camera = desktop.camera(4, 2);
    await camera.take(0, 0, Buffer.alloc(4 * 2 * 4));
    await camera.close();

    const window = desktop.biggestWindow([42]);
    expect(window).toMatchObject({ width: 640, height: 480 });
    if (!window) return;
    expect(desktop.area(window.id)?.id).toBe(window.id);
    desktop.bringToFront(window.id, true);
    desktop.hung(window.id);
    desktop.askToClose(window.id);
    expect(desktop.frontPid()).toBe(42);

    const game = desktop.hold(42);
    game.memoryMb();
    game.end();
    expect(refused).toEqual([]);
  });
});
