import { existsSync } from "node:fs";
import { basename, resolve } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { wearOwnIcon } from "./sourceIcon";

/** The icons an app's start and its first window were given. */
function started(platform: NodeJS.Platform, isPackaged = false) {
  const dock = { setIcon: vi.fn() };
  const window = { setIcon: vi.fn() };
  const on = vi.fn((_event: string, made: (event: unknown, win: typeof window) => void) =>
    made({}, window),
  );
  wearOwnIcon({ isPackaged, getAppPath: () => resolve("."), dock: dock as never, on }, platform);
  const given = (setIcon: typeof dock.setIcon) => setIcon.mock.calls.map(([path]) => String(path));
  return { dock: given(dock.setIcon), window: given(window.setIcon) };
}

describe("a run from source", () => {
  it.each([
    ["win32", "window", "icon.ico"],
    ["linux", "window", "256x256.png"],
    ["darwin", "dock", "icon.png"],
  ] as const)("shows HeyGM's icon on %s", (platform, place, file) => {
    const icons = started(platform);
    expect(icons[place].map((path) => basename(path))).toEqual([file]);
    expect(icons[place].every((path) => existsSync(path))).toBe(true);
    expect(icons[place === "dock" ? "window" : "dock"]).toEqual([]);
  });

  it("leaves an installed app to the icon it carries", () => {
    expect(started("win32", true)).toEqual({ dock: [], window: [] });
  });
});
