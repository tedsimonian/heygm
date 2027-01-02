import { existsSync } from "node:fs";
import { basename, dirname, resolve } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { wearOwnIcon } from "./sourceIcon";

/** What an app's start gave its Dock, its first window and the Start menu. */
function started(
  platform: NodeJS.Platform,
  { isPackaged = false, isolated = false, data = "" } = {},
) {
  const dock = { setIcon: vi.fn() };
  const window = { setIcon: vi.fn() };
  const setName = vi.fn();
  const writeShortcut = vi.fn(() => true);
  wearOwnIcon(
    {
      isPackaged,
      getAppPath: () => resolve("."),
      getPath: () => "roaming",
      setName,
      toastActivatorCLSID: "{clsid}",
      commandLine: { getSwitchValue: () => data } as never,
      dock: dock as never,
      on: (_event, made) => made({}, window),
    },
    { platform, isolated, appUserModelId: "id.dev", writeShortcut },
  );
  const given = (setIcon: typeof dock.setIcon) => setIcon.mock.calls.map(([path]) => String(path));
  return {
    dock: given(dock.setIcon),
    window: given(window.setIcon),
    names: setName.mock.calls.flat(),
    entries: writeShortcut.mock.calls as unknown as [string, Record<string, unknown>][],
  };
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

  it("gives Windows a Start menu entry of its own, which Electron keeps", () => {
    const { names, entries } = started("win32", { data: "C:\\my data" });
    expect(names).toEqual(["HeyGM Dev"]);
    expect(entries).toHaveLength(1);
    const [path, entry] = entries[0] as [string, Record<string, unknown>];
    expect(basename(path)).toBe("HeyGM Dev.lnk");
    // Electron writes its own over an entry where one of these four differs.
    expect(entry).toMatchObject({
      target: process.execPath,
      cwd: dirname(process.execPath),
      appUserModelId: "id.dev",
      toastActivatorClsid: "{clsid}",
    });
    expect(basename(String(entry.icon))).toBe("icon.ico");
    expect(entry.args).toBe(`"${resolve(".")}" "--user-data-dir=C:\\my data"`);
  });

  it("leaves the Start menu alone in a test's run and on other desktops", () => {
    expect(started("win32", { isolated: true }).entries).toEqual([]);
    expect(started("linux").entries).toEqual([]);
    expect(started("darwin").entries).toEqual([]);
  });

  it("leaves an installed app to the icon it carries", () => {
    expect(started("win32", { isPackaged: true })).toEqual({
      dock: [],
      window: [],
      names: [],
      entries: [],
    });
  });
});
