import { chmodSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { ENGINE_IDS } from "@shared/engines";
import { describe, expect, it, vi } from "vitest";
import { scratchDir } from "../../../tests/helpers/scratchDirs";
import {
  enginesNotChecked,
  findEngine,
  findEngines,
  versionInPath,
  versionSaid,
} from "./findEngines";

function program(file: string): string {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, "");
  chmodSync(file, 0o755);
  return file;
}
const noVersion = async () => null;

describe("finding engines", () => {
  it("finds a program on the search path and asks its version", async () => {
    const bin = scratchDir("engines-");
    const godot = program(join(bin, "godot"));
    const found = await findEngine("godot", {
      env: { PATH: bin },
      home: bin,
      version: async (path) => (path === godot ? "4.5.1.stable" : null),
    });
    expect(found).toMatchObject({ state: "found", path: godot, version: "4.5.1.stable" });
  });

  it("takes the newest of several installs and never starts an editor for its version", async () => {
    const home = scratchDir("engines-");
    program(join(home, "Unity/Hub/Editor/6000.1.9f1/Editor/Unity"));
    const newest = program(join(home, "Unity/Hub/Editor/6000.1.12f1/Editor/Unity"));
    const version = vi.fn(noVersion);
    const found = await findEngine("unity", {
      platform: "linux",
      env: { PATH: "" },
      home,
      version,
    });
    expect(found).toMatchObject({ state: "found", path: newest, version: "6000.1.12f1" });
    expect(version).not.toHaveBeenCalled();
  });

  it("reads the usual Windows places from the environment", async () => {
    const files = scratchDir("engines-");
    const editor = program(join(files, "Epic Games/UE_5.6/Engine/Binaries/Win64/UnrealEditor.exe"));
    const found = await findEngine("unreal", {
      platform: "win32",
      env: { ProgramFiles: files },
      home: files,
    });
    expect(found).toMatchObject({ state: "found", path: editor, version: "5.6" });
  });

  it("uses the folder the person pointed to, and looks elsewhere when it has gone", async () => {
    const home = scratchDir("engines-");
    const own = program(join(home, "my tools/Defold/Defold"));
    const look = { platform: "linux" as const, env: { PATH: "" }, home, version: noVersion };
    const pointed = { defold: join(home, "my tools") };
    expect(await findEngine("defold", { ...look, pointed })).toMatchObject({
      state: "found",
      path: own,
      pointed: true,
    });
    expect(
      await findEngine("defold", { ...look, pointed: { defold: join(home, "gone") } }),
    ).toMatchObject({ state: "missing", path: null, pointed: false });
  });

  it("finds Unreal's editor deep inside the folder it was unpacked into", async () => {
    const home = scratchDir("engines-");
    const editor = program(join(home, "Unreal 5.6/Engine/Binaries/Linux/UnrealEditor"));
    for (const pointed of [home, join(home, "Unreal 5.6")])
      expect(
        await findEngine("unreal", {
          platform: "linux",
          env: { PATH: "" },
          home: scratchDir("engines-"),
          pointed: { unreal: pointed },
        }),
      ).toMatchObject({ state: "found", path: editor, pointed: true });
  });

  it("finds MonoGame's .NET only when it can build, not when it only runs programs", async () => {
    const bin = scratchDir("engines-");
    const dotnet = program(join(bin, "dotnet"));
    const look = { platform: "linux" as const, env: { PATH: bin }, home: bin };
    expect(await findEngine("monogame", { ...look, version: noVersion })).toMatchObject({
      state: "missing",
      path: null,
    });
    expect(
      await findEngine("monogame", { ...look, version: () => Promise.resolve("10.0.101") }),
    ).toMatchObject({ state: "found", path: dotnet, version: "10.0.101" });
  });

  it("reads a version from a program's own answer", () => {
    expect(versionSaid("8.0.404 [/usr/share/dotnet/sdk]\n10.0.101 [/usr/share/dotnet/sdk]\n")).toBe(
      "10.0.101",
    );
    expect(versionSaid("LOVE 11.5 (Mysterious Mysteries)\n")).toBe("11.5");
    expect(versionSaid("cargo 1.91.0 (ea2d97820 2026-10-10)\n")).toBe("1.91.0");
    expect(versionSaid("")).toBeNull();
  });

  it("does not take a file that cannot run", async () => {
    const bin = scratchDir("engines-");
    writeFileSync(join(bin, "love"), "", { mode: 0o644 });
    expect(await findEngine("love", { env: { PATH: bin }, home: bin })).toMatchObject({
      state: "missing",
    });
  });

  it("answers for every engine, before and after it may look", async () => {
    const home = scratchDir("engines-");
    const after = await findEngines({ env: { PATH: "" }, home, version: noVersion });
    expect(after.map((engine) => engine.id)).toEqual(ENGINE_IDS);
    expect(after.find((engine) => engine.id === "twine")?.state).toBe("browser");
    expect(enginesNotChecked().find((engine) => engine.id === "godot")?.state).toBe("not-checked");
  });

  it("reads a version from a folder's name", () => {
    expect(versionInPath("/opt/renpy-8.4.1-sdk/renpy.sh")).toBe("8.4.1");
    expect(versionInPath("/opt/Defold/Defold")).toBeNull();
  });
});
