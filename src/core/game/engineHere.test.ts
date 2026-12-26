import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { scratchDir } from "../../../tests/helpers/scratchDirs";
import { engineHere } from "./engineHere";

const nowhere = () => ({
  home: scratchDir("engine-home-"),
  env: { PATH: scratchDir("engine-path-") },
});

describe("engineHere", () => {
  it("finds a program on the search path", async () => {
    const look = nowhere();
    writeFileSync(join(look.env.PATH, "godot4"), "#!/bin/sh\n", { mode: 0o755 });
    await expect(
      engineHere({ kind: "listed", id: "godot" }, { ...look, platform: "linux" }),
    ).resolves.toMatchObject({
      state: "found",
    });
  });

  it("finds an engine in the folder its installer uses, and says where", async () => {
    const look = nowhere();
    const editor = join(look.home, "Unity", "Hub", "Editor", "6000.1.0f1");
    mkdirSync(editor, { recursive: true });
    await expect(
      engineHere({ kind: "listed", id: "unity" }, { ...look, platform: "linux" }),
    ).resolves.toEqual({
      state: "found",
      where: editor,
    });
  });

  it("says missing only for places it looked in", async () => {
    const look = { ...nowhere(), platform: "linux" as const };
    await expect(engineHere({ kind: "listed", id: "godot" }, look)).resolves.toEqual({
      state: "missing",
    });
    await expect(engineHere({ kind: "listed", id: "unreal" }, look)).resolves.toEqual({
      state: "unknown",
    });
    await expect(engineHere({ kind: "other", name: "School Engine" }, look)).resolves.toEqual({
      state: "unknown",
    });
  });

  it("asks for no install where the engine runs in a browser, or there is none", async () => {
    await expect(engineHere({ kind: "listed", id: "phaser" }, nowhere())).resolves.toEqual({
      state: "browser",
    });
    await expect(engineHere({ kind: "none" }, nowhere())).resolves.toEqual({ state: "browser" });
  });
});
