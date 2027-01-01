import { mkdirSync, readFileSync, realpathSync, symlinkSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { expect, it } from "vitest";
import { glb, rgbaPng, wav } from "../../../tests/helpers/gameAssetFiles";
import { movingBoxBytes } from "../../../tests/helpers/mp4Fixture";
import { scratchDir } from "../../../tests/helpers/scratchDirs";
import { bringPack, namedFrame, scanPack, suggestedKind } from "./packs";
import { readRecords } from "./records";
import { initAssets } from "./work";

/**
 * Intent: Ted's ask of 2026-12-26, that a person can hand over a folder of
 * bought art, images, 3D models, sprite sheets, video and music
 * (docs/game-assets.md, "Bringing in a pack") - the scan only reads, only
 * what was marked comes in, and each file says which pack it came from.
 */

const FACTS = {
  origin: "purchased",
  license: "store-terms",
  license_url: "https://store.example/terms",
  no_ai: true,
};
const picture = (red: number) => rgbaPng(8, 4, (x) => (x ? [red, 0, 0, 255] : [0, 0, 0, 0]));

async function setup() {
  const game = realpathSync(scratchDir("heygm-pack-game-"));
  const pack = realpathSync(scratchDir("heygm-pack-"));
  const task = realpathSync(scratchDir("heygm-pack-task-"));
  await initAssets(game);
  const put = (file: string, bytes: Buffer | string) => {
    mkdirSync(dirname(join(pack, file)), { recursive: true });
    writeFileSync(join(pack, file), bytes);
  };
  const scan = () => scanPack(game, pack, "Forest Pack", pack, task);
  type Plan = {
    files: ({ file: string; name: string; bring: boolean } & Record<string, unknown>)[];
  };
  const plan = (path: string): Plan => JSON.parse(readFileSync(path, "utf8"));
  const mark = (path: string, change: (row: Plan["files"][number]) => void) => {
    const value = plan(path);
    for (const row of value.files) change(row);
    writeFileSync(path, JSON.stringify(value));
  };
  const ids = async () => (await readRecords(game))?.assets.map((asset) => asset.id);
  return { game, pack, put, scan, plan, mark, ids };
}

it("sorts a mixed pack, names each file, and brings only what is marked", async () => {
  const { game, put, scan, plan, mark, ids } = await setup();
  put("Characters/Run_4x4.png", picture(1));
  put("UI/Start Button.png", picture(2));
  put("Models/Tree.glb", glb(3));
  put("Audio/Music/Calm.wav", wav([0, 9000, -9000, 0]));
  put("Trailer.mp4", movingBoxBytes());
  put("Copy/Run again.png", picture(1));
  put("Broken.png", "not a picture");
  put("Source/tree.blend", "x");
  put("LICENSE.txt", "terms");
  const found = await scan();
  expect(found).toMatchObject({
    files: 9,
    ready: { sprite: 1, ui: 1, model: 1, music: 1, video: 1 },
    duplicates: 1,
    terms: ["LICENSE.txt"],
  });
  expect(found.problems.map((each) => each.file)).toEqual(["Broken.png"]);
  expect(found.notTaken).toMatchObject([{ ending: ".blend", files: 1 }]);
  expect(await ids()).toEqual([]);
  expect(plan(found.plan).files.every((row) => !row.bring)).toBe(true);

  await expect(bringPack(game, found.plan, FACTS, false)).rejects.toThrow("No row is marked");
  mark(found.plan, (row) => {
    row.bring = /Run_4x4|Calm/.test(row.file);
  });
  const brought = await bringPack(game, found.plan, FACTS, false);
  expect(brought).toMatchObject({ already: 0, skipped: [], left: 0 });
  const assets = (await readRecords(game))?.assets;
  expect(assets).toMatchObject([
    { id: "mus_calm", pack: "Forest Pack", origin: "purchased", no_ai: true },
    { id: "spr_run_4x4", frame: { w: 4, h: 4 }, file: "art/ready/sprites/spr_run_4x4.png" },
  ]);

  // The same command again goes on with the rest, and adds nothing twice.
  const all = await bringPack(game, found.plan, FACTS, true);
  expect(all).toMatchObject({ already: 2, skipped: [] });
  expect(await ids()).toEqual([
    "mdl_tree",
    "mus_calm",
    "spr_run_4x4",
    "ui_start_button",
    "vid_trailer",
  ]);
  expect((await scan()).alreadyInGame).toBeGreaterThanOrEqual(5);
});

it("gives two files of one name different names", async () => {
  const { put, scan, plan } = await setup();
  put("orc/idle.png", picture(1));
  put("elf/idle.png", picture(2));
  put("more/orc/idle.png", picture(3));
  const names = plan((await scan()).plan).files.map((row) => row.name);
  expect(new Set(names).size).toBe(3);
  expect(names).toContain("spr_idle");
});

it("reads nothing outside the folder, and refuses a whole home folder", async () => {
  const { game, pack, put, scan, mark, ids } = await setup();
  const secret = join(realpathSync(scratchDir("heygm-pack-other-")), "secret.png");
  writeFileSync(secret, picture(9));
  symlinkSync(secret, join(pack, "linked.png"));
  put(".hidden/thing.png", picture(4));
  put("ok.png", picture(5));
  const found = await scan();
  expect(found.files).toBe(1);
  mark(found.plan, (row) => {
    row.bring = true;
    row.file = secret;
  });
  expect((await bringPack(game, found.plan, FACTS, false)).skipped).toHaveLength(1);
  expect(await ids()).toEqual([]);
  await expect(scanPack(game, homedir(), "Home", game, game)).rejects.toThrow("home folder");
});

it("puts a bought file in a stand-in's place only when told to", async () => {
  const { game, put, scan, mark } = await setup();
  put("hero.png", picture(1));
  const first = await scan();
  await bringPack(game, first.plan, { ...FACTS, status: "placeholder" }, true);
  put("hero.png", picture(2));
  const second = await scan();
  mark(second.plan, (row) => {
    row.bring = true;
    row.name = "spr_hero";
  });
  expect((await bringPack(game, second.plan, FACTS, false)).skipped[0]?.problem).toContain(
    "already exists",
  );
  mark(second.plan, (row) => {
    row.replace = true;
  });
  expect((await bringPack(game, second.plan, FACTS, false)).added).toEqual(["spr_hero"]);
});

it("guesses a kind from the words around a file, and a frame from its name", () => {
  expect(suggestedKind("Rocks/rock_Normal.png")).toBe("texture");
  expect(suggestedKind("hud/Heart.png")).toBe("ui");
  // A word inside another word says nothing: "guide" is not a GUI.
  expect(suggestedKind("guide/orc.png")).toBe("sprite");
  expect(suggestedKind("anims/walk.fbx")).toBe("animation");
  expect(suggestedKind("intro.webm")).toBe("video");
  expect(suggestedKind("a.psd")).toBeUndefined();
  expect(namedFrame("run_strip4.png", "64x16")).toBe("16x16");
  expect(namedFrame("run_32x32.png", "128x64")).toBe("32x32");
  expect(namedFrame("rock_1024x1024.png", "1024x1024")).toBeUndefined();
  expect(namedFrame("run_30x30.png", "128x64")).toBeUndefined();
});
