import { chmodSync, mkdirSync, writeFileSync } from "node:fs";
import { readdir } from "node:fs/promises";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { scratchDir } from "../../../tests/helpers/scratchDirs";
import { findProgram } from "../playtest/linuxGame";
import { encodePng } from "../playtest/picture";
import { GODOT_DRIVER } from "./godotDriver";
import { type BrowserPlayInput, TurnPlays } from "./playPage";

vi.setConfig({ testTimeout: 40_000 });

const screen = process.platform === "linux" && (await findProgram("Xvfb"));

/** Takes Godot's place: the helper's script is what it tells, and its first line what it logs. */
const STAND_IN = `#!${process.execPath}
const fs = require("node:fs"), { join } = require("node:path"), args = process.argv;
const [script, out] = args.slice(args.indexOf("--") + 1);
const [log, ...told] = fs.readFileSync(script, "utf8").split("\\n");
fs.writeFileSync(args[args.indexOf("--log-file") + 1], log);
fs.copyFileSync(join(args[args.indexOf("--path") + 1], "shot.png"), join(out, "1.png"));
fs.writeFileSync(join(out, "told.jsonl"), told.map((line) => line + "\\n").join(""));
if (log === "stay") setInterval(() => {}, 1000);
if (!process.env.DISPLAY) throw new Error("no hidden screen");
`;

function project(config = "config_version=5\n") {
  const root = scratchDir("heygm-play-godot-");
  const places = {
    pages: (() => Promise.reject(new Error("no page"))) as never,
    evidenceDir: join(root, "evidence"),
    workingCopy: join(root, "game"),
    tempDir: join(root, "temp"),
  };
  for (const dir of [places.workingCopy, places.tempDir]) mkdirSync(dir);
  const engine = join(root, "godot-stand-in");
  writeFileSync(engine, STAND_IN);
  chmodSync(engine, 0o755);
  writeFileSync(join(places.workingCopy, "project.godot"), config);
  writeFileSync(
    join(places.workingCopy, "shot.png"),
    encodePng({ width: 4, height: 4, rgb: Buffer.alloc(48, 90) }),
  );
  const plays = new TurnPlays();
  const play = (log: string, told: object[], more: Partial<BrowserPlayInput> = {}) => {
    writeFileSync(
      join(places.tempDir, "play.gd"),
      [log, ...told.map((each) => JSON.stringify(each))].join("\n"),
    );
    const scripts = [join(places.tempDir, "play.gd")];
    return plays.play("t1", { page: "project.godot", scripts, engine, ...more }, places);
  };
  const imported = () => mkdirSync(join(places.workingCopy, ".godot"));
  return { places, play, imported };
}

const MOVES = { op: "check", name: "moves", passed: true, saw: "100" };
const END = { op: "end" };

describe("a Godot game that cannot be played", () => {
  it("says what would pass", async () => {
    const { play } = project();
    expect((await play("", [END])).text).toMatch(/--headless --path ".*game" --import/);
    expect((await play("", [END], { engine: "node" })).text).toContain("--engine names the Godot");
    expect((await play("", [END], { page: "other/project.godot" })).text).toContain("no file");
    expect((await project("config_version=4\n").play("", [END])).text).toContain("older Godot");
  });

  it("gives the driver to Godot as plain GDScript", () => {
    expect(GODOT_DRIVER).toMatch(/^extends SceneTree\n/);
    for (const helper of ["key", "click", "wait", "until", "check", "photo"])
      expect(GODOT_DRIVER).toContain(`\nfunc ${helper}(`);
  });
});

describe.skipIf(!screen)("a Godot game played from one script", () => {
  it("answers checks and photos, and counts the whole plays", async () => {
    const { play, places, imported } = project();
    imported();
    const told = [MOVES, { op: "photo", name: "night", file: "1.png" }, END];
    const first = await play("ERROR: 2 resources still in use at exit.", told);
    expect(first.text).toMatch(/^Clean: played project\.godot/);
    expect(first.text).toContain("ok: moves (saw 100)");
    expect(await readdir(places.evidenceDir)).toContain("night.png");
    expect(await readdir(places.tempDir)).toEqual(["play.gd"]);
    await play("", told);
    expect((await play("", told)).refused).toBe("refused");
    expect((await play("", told, { part: true })).text).toMatch(/^Clean/);
  });

  it("names a fault of the game, a play cut short and a program that is not there", async () => {
    const { play, imported } = project();
    imported();
    const broken = await play("SCRIPT ERROR: Invalid access to property 'x'", [MOVES, END]);
    expect(broken.text).toMatch(/^Not clean/);
    expect(broken.text).toContain("The game logged: SCRIPT ERROR: Invalid access");
    expect((await play("", [MOVES])).text).toContain("Godot ended before the script did");
    const late = await play("stay", [MOVES], { part: true });
    expect(late.text).toContain("Stopped after 12 seconds");
    expect(late.text).toContain("ok: moves");
    expect((await play("", [END], { engine: "godot-nowhere" })).text).toContain(
      "There is no program godot-nowhere",
    );
  });
});
