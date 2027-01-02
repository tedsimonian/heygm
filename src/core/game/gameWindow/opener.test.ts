import { chmodSync, mkdirSync, utimesSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import type { EngineHere } from "@shared/engines";
import { describe, expect, it } from "vitest";
import { scratchDir } from "../../../../tests/helpers/scratchDirs";
import { openerIn } from "./opener";

let made = 0;
function folder(files: Record<string, string | Buffer>): string {
  const root = scratchDir("heygm-opener-");
  for (const [path, text] of Object.entries(files)) {
    const file = join(root, path);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, text);
    chmodSync(file, 0o755);
    made += 1;
    utimesSync(file, made, made);
  }
  return root;
}
const map = (start: string) => ({
  ".heygm/game-map.json": JSON.stringify({
    version: 1,
    checks: [{ id: "opens", kind: "play", what: "It opens.", run: "true" }],
    actions: [],
    start,
  }),
});
const godot: EngineHere = {
  id: "godot",
  name: "Godot",
  state: "found",
  path: "/engines/godot",
  version: "4.5",
  page: "",
  pointed: false,
};
const ELF = Buffer.from("7f454c4602", "hex");

describe("what opens a game for its picture", () => {
  it("takes the game's own start command, whatever engine it is made in", async () => {
    const copy = folder({ ...map("./play.sh --window"), "project.godot": "" });
    expect((await openerIn(copy, [godot], "linux"))?.run).toEqual({
      command: "./play.sh --window",
    });
  });

  it.each(["start game/index.html", "xdg-open page", "open http://localhost:3000"])(
    "never opens the person's browser: %s",
    async (start) => {
      expect(await openerIn(folder(map(start)), [], "win32")).toBeNull();
    },
  );

  it("plays the folder in an engine that can, and nothing with an engine that is not here", async () => {
    const copy = folder({ "game/project.godot": "" });
    expect(await openerIn(copy, [godot], "linux")).toMatchObject({
      folder: "game",
      run: { program: "/engines/godot", inGame: false },
    });
    expect(await openerIn(copy, [], "linux")).toBeNull();
  });

  it("finds the newest program an unknown engine built, and no tool beside it", async () => {
    const files = {
      "build/old/old.x86_64": ELF,
      "build/linux/moth.x86_64": ELF,
      "build/linux/crash_handler": ELF,
      "tools/level-maker": ELF,
      "build/linux/run.sh": "#!/bin/sh",
      "build/win/Moth.exe": "MZ",
      "build/win/UnityCrashHandler64.exe": "MZ",
      "build/Moth.app/Contents/MacOS/Moth": Buffer.from("cffaedfe", "hex"),
    };
    const copy = folder(files);
    const found = async (platform: NodeJS.Platform) => {
      const opener = await openerIn(copy, [], platform);
      return opener && "program" in opener.run && `${opener.folder}/${opener.run.program}`;
    };
    expect(await found("linux")).toBe("./build/linux/moth.x86_64");
    expect(await found("win32")).toBe("./build/win/Moth.exe");
    expect(await found("darwin")).toBe("./build/Moth.app/Contents/MacOS/Moth");
  });
});
