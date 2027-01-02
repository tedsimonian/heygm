import { existsSync } from "node:fs";
import { basename, dirname, resolve } from "node:path";
import { describe, expect, it, vi } from "vitest";

/** What an app's start gave its Dock, its first window and the Start menu. */
async function started(
  platform: NodeJS.Platform,
  { isPackaged = false, isolated = false, data = "" } = {},
) {
  const dock = { setIcon: vi.fn() };
  const window = { setIcon: vi.fn() };
  const writeShortcut = vi.fn(() => true);
  const { wearOwnIcon } = await import("./sourceIcon");
  wearOwnIcon(
    {
      isPackaged,
      getAppPath: () => resolve("."),
      getPath: () => "roaming",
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
    entries: writeShortcut.mock.calls as unknown as [string, Record<string, unknown>][],
  };
}

describe("a run from source", () => {
  it.each([
    ["win32", "window", "icon.ico"],
    ["linux", "window", "256x256.png"],
    ["darwin", "dock", "icon.png"],
  ] as const)("shows HeyGM's icon on %s", async (platform, place, file) => {
    const icons = await started(platform);
    expect(icons[place].map((path) => basename(path))).toEqual([file]);
    expect(icons[place].every((path) => existsSync(path))).toBe(true);
    expect(icons[place === "dock" ? "window" : "dock"]).toEqual([]);
  });

  it("writes the Start menu entry Electron would, with HeyGM's icon", async () => {
    const { entries } = await started("win32", { data: "C:\\my data" });
    expect(entries).toHaveLength(1);
    const [path, entry] = entries[0] as [string, Record<string, unknown>];
    expect(basename(path)).toBe("Electron.lnk");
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

  it("leaves the Start menu alone in a test's run and on other desktops", async () => {
    expect((await started("win32", { isolated: true })).entries).toEqual([]);
    expect((await started("linux")).entries).toEqual([]);
    expect((await started("darwin")).entries).toEqual([]);
  });

  it("leaves an installed app to the icon it carries", async () => {
    expect(await started("win32", { isPackaged: true })).toEqual({
      dock: [],
      window: [],
      entries: [],
    });
  });
});
