import {
  chmodSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";
import type { EngineHere } from "@shared/engines";
import { describe, expect, it, vi } from "vitest";
import { scratchDir } from "../../../../tests/helpers/scratchDirs";
import { linuxScreenProgram } from "../../playtest/linuxGame";
import { encodePng } from "../../playtest/picture";
import { EnginePictures } from "./enginePictures";

// Stand-in engines answer at once; a real Godot, named by HEYGM_TRY_GODOT, needs seconds.
vi.setConfig({ testTimeout: 90_000 });

const put = (folder: string, files: Record<string, string>) => {
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(folder, path)), { recursive: true });
    writeFileSync(join(folder, path), text);
  }
};
/** Its left half is `shade`, so it is never one color. */
const png = (shade: number) =>
  encodePng({
    width: 4,
    height: 2,
    rgb: Buffer.from([0, 1].flatMap(() => [shade, shade, 9, 9].flatMap((one) => [one, one, one]))),
  }).toString("base64");

function program(path: string, body: string): string {
  const file = join(scratchDir("heygm-engine-"), path);
  put(dirname(file), { [file.slice(dirname(file).length + 1)]: `#!/usr/bin/env node\n${body}` });
  chmodSync(file, 0o755);
  return file;
}
const here = (id: EngineHere["id"], path: string, version: string): EngineHere => ({
  id,
  name: id,
  state: "found",
  path,
  version,
  page: "",
  pointed: false,
});
function pictures(engine: EngineHere) {
  const folder = join(scratchDir("heygm-pictures-"), "game-pictures");
  return { folder, engines: new EnginePictures({ folder, engines: async () => [engine] }) };
}

const GODOT_GAME = {
  "project.godot": 'config_version=5\n[application]\nrun/main_scene="res://main.tscn"\n',
  "main.gd": "extends Node2D",
};
const UNITY_GAME = {
  "ProjectSettings/ProjectVersion.txt": "m_EditorVersion: 6000.0.30f1\n",
  "Assets/Main.unity": "",
};
const LOG = `const fs = require("fs"); const path = require("path");
const at = (name) => process.argv[process.argv.indexOf(name) + 1];
const save = (folder, name, data) => fs.writeFileSync(path.join(folder, name), Buffer.from(data, "base64"));`;

const screen = process.platform !== "linux" || (await linuxScreenProgram());

describe.skipIf(!screen || process.platform === "win32")("a picture through the engine", () => {
  it("opens HeyGM's own copy in Godot, and leaves the helper's files alone", async () => {
    const godot = program(
      "godot",
      `${LOG}
      if (!process.argv.includes("--import")) {
        if (!fs.readFileSync("override.cfg", "utf8").includes("HeyGMPicture")) process.exit(1);
        if (!process.env.XDG_DATA_HOME.startsWith(process.cwd())) process.exit(1);
        save(at("--path"), "heygm-first.png", "${png(40)}");
        save(at("--path"), "heygm-last.png", "${png(80)}");
      }`,
    );
    const { folder, engines } = pictures(here("godot", godot, "4.5.stable"));
    const game = scratchDir("heygm-game-");
    put(game, GODOT_GAME);
    const before = readdirSync(game);
    const found = await engines.gameIn(game);
    expect(found).toEqual({ engine: "godot", program: godot, folder: game });
    const picture = found && (await engines.take("job", found));
    expect(picture?.rgb[0]).toBe(80);
    expect(readdirSync(game)).toEqual(before);
    await engines.forget("job");
    expect(existsSync(join(folder, "job"))).toBe(false);
  });

  it("takes none of a game whose code breaks", async () => {
    const godot = program(
      "godot",
      `${LOG} save(at("--path"), "heygm-last.png", "${png(80)}");
      fs.writeFileSync("heygm.log", "Godot\\nSCRIPT ERROR: Parse Error: missing\\n");`,
    );
    const { engines } = pictures(here("godot", godot, "4.5.stable"));
    const game = scratchDir("heygm-game-");
    put(game, GODOT_GAME);
    expect(await engines.take("job", { engine: "godot", program: godot, folder: game })).toBeNull();
  });

  it("runs Unity without a window in the version the game was made with", async () => {
    const unity = program(
      "Editor/6000.0.30f1/Editor/Unity",
      `${LOG}
      if (!process.argv.includes("-batchmode")) process.exit(1);
      const copy = at("-projectPath");
      fs.accessSync(path.join(copy, "Assets/HeyGMPicture/Editor/HeyGMPicture.cs"));
      save(copy, "heygm-last.png", "${png(120)}");`,
    );
    const newest = unity.replace("6000.0.30f1", "6000.3.1f1");
    const { engines } = pictures(here("unity", newest, "6000.3.1f1"));
    const game = scratchDir("heygm-game-");
    put(game, { ...UNITY_GAME, "Library/big": "the engine's own" });
    const found = await engines.gameIn(game);
    expect(found?.program).toBe(unity);
    expect(found && (await engines.take("job", found))?.rgb[0]).toBe(120);
    expect(existsSync(join(game, "Assets/HeyGMPicture"))).toBe(false);
    // A version that is not installed would mean rewriting the game in another.
    put(game, { "ProjectSettings/ProjectVersion.txt": "m_EditorVersion: 2022.3.1f1\n" });
    expect(await engines.gameIn(game)).toBeNull();
  });

  it("stops the engine when the job closes, and keeps nothing", async () => {
    const godot = program("godot", "setTimeout(() => {}, 60_000);");
    const { folder, engines } = pictures(here("godot", godot, "4.5.stable"));
    const game = scratchDir("heygm-game-");
    put(game, GODOT_GAME);
    const taking = engines.take("job", { engine: "godot", program: godot, folder: game });
    await vi.waitFor(() => expect(existsSync(join(folder, "job/override.cfg"))).toBe(true));
    await engines.forget("job");
    expect(await taking).toBeNull();
    expect(existsSync(join(folder, "job"))).toBe(false);
  });
});

const real = process.env.HEYGM_TRY_GODOT;
describe.skipIf(!real)("a picture through a real Godot", () => {
  const scene = (script: string) => ({
    ...GODOT_GAME,
    "main.tscn": `[gd_scene load_steps=2 format=3]
[ext_resource type="Script" path="res://main.gd" id="1"]
[node name="Main" type="Node2D"]
script = ExtResource("1")
`,
    "main.gd": script,
  });
  const take = async (files: Record<string, string>) => {
    const { engines } = pictures(here("godot", real ?? "", "4.5.stable"));
    const game = scratchDir("heygm-game-");
    put(game, files);
    const before = readdirSync(game).map((name) => [name, readFileSync(join(game, name), "utf8")]);
    const found = await engines.gameIn(game);
    const picture = found && (await engines.take("job", found));
    expect(readdirSync(game).map((name) => [name, readFileSync(join(game, name), "utf8")])).toEqual(
      before,
    );
    await engines.forget("job");
    return picture && [...picture.rgb.subarray(0, 3)];
  };
  // A bar at the bottom keeps the picture from being one color.
  const draws = (color: string) => `	draw_rect(Rect2(0, 0, 4000, 300), ${color})`;

  it("goes past a title that waits for a key", async () => {
    const title = `extends Node2D
var playing := false
func _input(event):
	if event.is_action_pressed("ui_accept"):
		playing = true
		queue_redraw()
func _draw():
${draws("Color(0, 1, 0) if playing else Color(1, 0, 0)")}
`;
    expect(await take(scene(title))).toEqual([0, 255, 0]);
  });

  it("takes none of a game that breaks", async () => {
    const broken = `extends Node2D
func _ready():
	var nothing = null
	nothing.missing()
func _draw():
${draws("Color(0, 1, 0)")}
`;
    expect(await take(scene(broken))).toBeNull();
    expect(await take(scene("extends Node2D\nfunc _ready(:"))).toBeNull();
  });
});
