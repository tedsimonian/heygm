import { chmodSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { ENGINE_IDS } from "@shared/engines";
import { afterEach, describe, expect, it, vi } from "vitest";
import { scratchDir } from "../../../tests/helpers/scratchDirs";
import { enginesNotChecked, findEngine, findEngines, versionInPath } from "./findEngines";

const platform = vi.hoisted(() => ({ is: "linux" }));
vi.mock("../platform", () => ({ hostPlatform: () => platform.is }));
afterEach(() => {
  platform.is = "linux";
});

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
    const found = await findEngine("unity", { env: { PATH: "" }, home, version });
    expect(found).toMatchObject({ state: "found", path: newest, version: "6000.1.12f1" });
    expect(version).not.toHaveBeenCalled();
  });

  it("reads the usual Windows places from the environment", async () => {
    platform.is = "win32";
    const files = scratchDir("engines-");
    const editor = program(join(files, "Epic Games/UE_5.6/Engine/Binaries/Win64/UnrealEditor.exe"));
    const found = await findEngine("unreal", { env: { ProgramFiles: files }, home: files });
    expect(found).toMatchObject({ state: "found", path: editor, version: "5.6" });
  });

  it("uses the folder the person pointed to, and looks elsewhere when it has gone", async () => {
    const home = scratchDir("engines-");
    const own = program(join(home, "my tools/Defold/Defold"));
    const look = { env: { PATH: "" }, home, version: noVersion };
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
