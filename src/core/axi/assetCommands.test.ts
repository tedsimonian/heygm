import {
  existsSync,
  mkdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";
import type { PaidJobLimit } from "@shared/paidJobs";
import { decode } from "@toon-format/toon";
import { afterEach, describe, expect, it } from "vitest";
import { glb, type Pixel, rgbaPng } from "../../../tests/helpers/gameAssetFiles";
import { scratchDir } from "../../../tests/helpers/scratchDirs";
import { addAsset } from "../gameAssets/work";
import { assetsAxi } from "./assetCommands";
import { runTaskAxiCli } from "./cli";

/**
 * Intent: docs/game-assets.md - a crewmate keeps a game's art and sound
 * through one command: a bad file never gets in, every file has a record,
 * and only good ones reach the engine, whichever engine it is.
 */

const originalExitCode = process.exitCode;
afterEach(() => {
  process.exitCode = originalExitCode;
});

const RED: Pixel = [255, 0, 0, 255];
const BLUE: Pixel = [0, 0, 255, 255];
const CLEAR: Pixel = [0, 0, 0, 0];
const sprite = (color: Pixel) => rgbaPng(8, 8, (x) => (x ? color : CLEAR));

function game(limit: PaidJobLimit = { usd: 1, everyModel: true }) {
  const root = realpathSync(scratchDir("heygm-game-assets-"));
  const taskFolder = realpathSync(scratchDir("heygm-game-assets-task-"));
  const put = (file: string, content: string | Buffer = "") => {
    mkdirSync(dirname(join(root, file)), { recursive: true });
    writeFileSync(join(root, file), content);
  };
  const run = async (args: string[], cwd = root) => {
    process.exitCode = 0;
    let text = "";
    await runTaskAxiCli(
      assetsAxi(
        "1.0.0",
        async () => ({
          call: async () => ({
            kind: "answer",
            answer: { data: { workingCopy: root, taskFolder, limit } },
          }),
        }),
        cwd,
      ),
      args,
      {
        write: (part: string) => {
          text += part;
          return true;
        },
      },
    );
    return { text, code: process.exitCode, data: decode(text) as Record<string, unknown> };
  };
  const read = (file: string) => readFileSync(join(root, file), "utf8");
  const records = () => JSON.parse(read("art/assets.json")).assets as Record<string, unknown>[];
  return { root, taskFolder, put, run, read, records };
}

const CC0 = ["--origin", "library", "--license", "CC0-1.0"];
const add = (file: string, name: string, kind: string, ...more: string[]) => [
  "add",
  file,
  "--name",
  name,
  "--kind",
  kind,
  ...CC0,
  ...more,
];

describe("the assets command", () => {
  it("makes the folder once and keeps what is there", async () => {
    const { run, put, read } = game();
    expect((await run(["init"])).text).toContain("art/assets.json");
    expect(read("art/style/sound.md")).toContain("Music moods");
    // Without it Godot loads every asset twice, from art/ and from its own copy.
    expect(read("art/.gdignore")).toBe("");
    put("art/style/rules.json", '{"max_picture_px": 32}');
    expect((await run(["init"])).data.made).toContain("nothing");
    expect(read("art/style/rules.json")).toBe('{"max_picture_px": 32}');
  });

  it("adds a good file with its record, and finds the game's folder from inside it", async () => {
    const { root, run, put, records } = game();
    await run(["init"]);
    put("art/source/run.png", sprite(RED));
    const added = await run(
      add("run.png", "spr_player_run", "sprite", "--frame", "4x8", "--timing", "0:120:350"),
      join(root, "art/source"),
    );
    expect(added.code, added.text).toBe(0);
    expect(records()).toMatchObject([
      {
        id: "spr_player_run",
        file: "art/ready/sprites/spr_player_run.png",
        status: "draft",
        license: "CC0-1.0",
        frame: { w: 4, h: 8 },
        timing: { start: 0, hit: 120, control: 350 },
      },
    ]);
    expect((await run(["check"])).data).toMatchObject({ assets: 1, errors: 0 });
  });

  it("writes nothing for a bad file, a bad name, bad timing or a file outside the task", async () => {
    const { root, run, put } = game();
    await run(["init"]);
    put("bad.png", "words");
    put("run.png", sprite(RED));
    const outside = join(scratchDir("heygm-game-assets-outside-"), "theirs.png");
    writeFileSync(outside, sprite(RED));
    symlinkSync(outside, join(root, "link.png"));
    for (const args of [
      add("bad.png", "spr_a_b", "sprite"),
      add("run.png", "PlayerRun", "sprite"),
      add("run.png", "mdl_a_b", "model"),
      add("run.png", "spr_a_b", "sprite", "--timing", "200:100:300"),
      add(outside, "spr_a_b", "sprite"),
      add("link.png", "spr_a_b", "sprite"),
    ]) {
      const refused = await run(args);
      expect(refused.code, args.join(" ")).not.toBe(0);
    }
    expect((await run(["check"])).data).toMatchObject({ assets: 0, errors: 0 });
  });

  it("takes a file from the task's own folder", async () => {
    const { run, taskFolder } = game();
    await run(["init"]);
    writeFileSync(join(taskFolder, "made.png"), sprite(RED));
    expect((await run(add(join(taskFolder, "made.png"), "spr_a_b", "sprite"))).code).toBe(0);
  });

  it("replaces a stand-in under the same name only when told to, with a new record", async () => {
    const { run, put, records } = game();
    await run(["init"]);
    put("box.png", sprite(RED));
    put("hero.png", sprite(BLUE));
    await run(add("box.png", "spr_hero_idle", "sprite", "--status", "placeholder"));
    expect((await run(add("hero.png", "spr_hero_idle", "sprite"))).text).toContain("--replace");
    expect(records()[0]?.status).toBe("placeholder");
    await run(add("hero.png", "spr_hero_idle", "sprite", "--replace"));
    expect(records()).toHaveLength(1);
    expect(records()[0]?.status).toBe("draft");
  });

  it("removes the old file when its replacement has another ending", async () => {
    const { root, run, put } = game();
    await run(["init"]);
    put("a.glb", glb(3));
    put("a.fbx", "; FBX 7.7.0 project file");
    await run(add("a.fbx", "mdl_crate_wood", "model"));
    await run(add("a.glb", "mdl_crate_wood", "model", "--replace"));
    expect(existsSync(join(root, "art/ready/models/mdl_crate_wood.fbx"))).toBe(false);
    expect((await run(["check"])).data).toMatchObject({ assets: 1, errors: 0 });
  });

  it("keeps every record when several are added at once", async () => {
    const { root, run, put, records } = game();
    await run(["init"]);
    put("a.png", sprite(RED));
    const names = Array.from({ length: 8 }, (_, i) => `spr_enemy_${i}`);
    await Promise.all(
      names.map((id) =>
        addAsset(root, {
          from: "a.png",
          cwd: root,
          roots: [],
          replace: false,
          record: { id, kind: "sprite", status: "draft", origin: "library", license: "CC0-1.0" },
        }),
      ),
    );
    expect(records().map((record) => record.id)).toEqual(names);
  });

  it("finds a file changed behind its record and one with no record", async () => {
    const { run, put } = game();
    await run(["init"]);
    put("a.png", sprite(RED));
    await run(add("a.png", "spr_a_b", "sprite"));
    put("art/ready/sprites/spr_a_b.png", sprite(BLUE));
    put("art/ready/ui/mystery.png", sprite(BLUE));
    const found = await run(["check"]);
    expect(found.code).toBe(1);
    expect(found.text).toContain("changed since it was recorded");
    expect(found.text).toContain("mystery.png");
    // A status alone never vouches for the changed file; saying what was edited does.
    await run(["set", "spr_a_b", "--status", "approved"]);
    expect((await run(["check"])).text).toContain("changed since it was recorded");
    await run(["set", "spr_a_b", "--human-edits", "painted it blue"]);
    expect((await run(["check"])).text).not.toContain("changed since it was recorded");
  });

  it("never writes over records it cannot read", async () => {
    const { run, put, read } = game();
    await run(["init"]);
    put("a.png", sprite(RED));
    const broken = '{"version":1,"assets":[{"id":"spr_old_one"}]}';
    put("art/assets.json", broken);
    const refused = await run(add("a.png", "spr_a_b", "sprite"));
    expect(refused.code).toBe(1);
    expect(refused.text).toContain("spr_old_one");
    expect(read("art/assets.json")).toBe(broken);
    expect((await run(["check"])).code).toBe(1);
  });

  it("stops a release for a stand-in, a missing license text and a free plan", async () => {
    const { run, put } = game();
    await run(["init"]);
    put("a.png", sprite(RED));
    await run(add("a.png", "spr_box_one", "sprite", "--status", "placeholder"));
    await run([
      ...["add", "a.png", "--name", "spr_by_ada", "--kind", "sprite", "--origin", "library"],
      ...["--license", "CC-BY-4.0", "--credit", "Tree by Ada", "--status", "approved"],
    ]);
    await run([
      ...["add", "a.png", "--name", "spr_ai_one", "--kind", "sprite", "--origin", "ai-generated"],
      ...["--license", "tool-terms", "--license-url", "https://example.com/terms"],
      ...["--tool", "pixellab", "--plan", "free", "--status", "approved"],
    ]);
    expect((await run(["check"])).code).toBe(0);
    const stopped = await run(["check", "--release"]);
    expect(stopped.code).toBe(1);
    expect(stopped.data.errors).toHaveLength(3);
    await run(["set", "spr_box_one", "--status", "approved"]);
    await run(["set", "spr_ai_one", "--person-confirmed"]);
    put("art/LICENSES/CC-BY-4.0.txt", "the license's words");
    expect((await run(["check", "--release"])).data.release).toBe("nothing stops it");
    const credits = await run(["credits"]);
    expect(credits.data).toMatchObject({ credited: 1, aiMade: { sprite: ["spr_ai_one"] } });
  });

  it("prices a batch against the person's limit", async () => {
    const { run } = game();
    const hero = ["--job", "tripo:rig:1", "--job", "tripo:animation:5"];
    expect((await run(["price", ...hero])).data).toMatchObject({
      estimate: "about $0.75",
      ask: false,
    });
    expect((await run(["price", ...hero, "--spent-usd", "0.5"])).data.ask).toBe(true);
    expect((await run(["price", "--job", "tripo:model:1"])).data.ask).toBe(true);
    expect((await run(["price", "--job", "newthing:model:1"])).data).toMatchObject({
      estimate: "unknown",
      ask: true,
    });
    expect((await run(["price", "--job", "tripo:model:0"])).code).toBe(2);
    const open = game({ usd: null, everyModel: false });
    expect((await open.run(["price", "--job", "tripo:model:90"])).data.ask).toBe(false);
  });
});

it("keeps why the person said no, through the next try", async () => {
  const { run, put, records } = game();
  await run(["init"]);
  put("a.png", sprite(RED));
  put("b.png", sprite(BLUE));
  await run(add("a.png", "spr_orc", "sprite", "--status", "approved"));
  await run(["set", "spr_orc", "--refused", "same shape as the goblin"]);
  expect(records()).toMatchObject([{ status: "draft", refusals: ["same shape as the goblin"] }]);
  await run(add("b.png", "spr_orc", "sprite", "--replace"));
  const second = await run(["set", "spr_orc", "--refused", "too thin"]);
  expect(second.data.refusals).toEqual(["same shape as the goblin", "too thin"]);
});

describe("bringing in a pack", () => {
  it("scans a folder outside the game and brings it in as bought", async () => {
    const { run, records, taskFolder } = game();
    await run(["init"]);
    const pack = realpathSync(scratchDir("heygm-game-pack-"));
    writeFileSync(join(pack, "Orc.png"), sprite(RED));
    const scan = await run(["scan", pack, "--pack", "Orc Pack"]);
    expect(scan.code, scan.text).toBe(0);
    expect(scan.data).toMatchObject({
      plan: join(taskFolder, "orc_pack-plan.json"),
      ready: { sprite: 1 },
    });
    expect(records()).toEqual([]);
    const brought = await run([
      ...["bring", String(scan.data.plan), "--all", "--origin", "purchased"],
      ...["--license", "store-terms", "--license-url", "https://store.example/terms"],
    ]);
    expect(brought.code, brought.text).toBe(0);
    expect(brought.text).toContain("private");
    expect(records()).toMatchObject([{ id: "spr_orc", pack: "Orc Pack", no_ai: true }]);
    expect((await run(["scan", join(pack, "Orc.png"), "--pack", "x"])).text).toContain(
      "not a folder",
    );
  });
});

describe("importing into an engine", () => {
  async function withSprite(mark: string, content = "") {
    const made = game();
    made.put(mark, content);
    await made.run(["init"]);
    made.put("a.png", sprite(RED));
    await made.run(add("a.png", "spr_a_b", "sprite", "--loop"));
    return made;
  }

  it.each([
    ["project.godot", "assets/sprites/spr_a_b.png"],
    ["ProjectSettings/ProjectVersion.txt", "Assets/Art/sprites/spr_a_b.png"],
    ["Mine.uproject", "ImportReady/sprites/spr_a_b.png"],
    ["Mine.yyp", "ImportReady/sprites/spr_a_b.png"],
    ["game.rmmzproject", "img/pictures/spr_a_b.png"],
    ["game/script.rpy", "game/images/spr_a_b.png"],
    ["game.project", "assets/sprites/spr_a_b.png"],
    ["conf.lua", "assets/sprites/spr_a_b.png"],
    ["Content/Content.mgcb", "Content/Assets/sprites/spr_a_b.png"],
    ["project.c3proj", "ImportReady/sprites/spr_a_b.png"],
    ["index.html", "assets/sprites/spr_a_b.png"],
  ])("finds the project by %s and puts the file at %s", async (mark, target) => {
    const { root, run } = await withSprite(mark);
    const done = await run(["import"]);
    expect(done.code, done.text).toBe(0);
    expect(readFileSync(join(root, target)).equals(sprite(RED))).toBe(true);
    const again = await run(["import"]);
    expect(again.code, again.text).toBe(0);
    expect(again.text).not.toContain(target);
  });

  it("knows Bevy from any other Rust program", async () => {
    const bevy = await withSprite("Cargo.toml", '[dependencies]\nbevy = "0.20"\n');
    expect((await bevy.run(["import"])).data.engine).toBe("Bevy");
    const other = await withSprite("Cargo.toml", '[dependencies]\nserde = "1"\n');
    expect((await other.run(["import"])).text).toContain("No engine project was found");
  });

  it("reaches an engine it has no row for through a named folder", async () => {
    const { root, run } = await withSprite("notes.txt");
    expect((await run(["import"])).code).toBe(1);
    expect((await run(["import", "--engine", "o3de"])).text).toContain("--engine other --to");
    expect((await run(["import", "--engine", "other", "--to", "data/art"])).code).toBe(0);
    expect(existsSync(join(root, "data/art/sprites/spr_a_b.png"))).toBe(true);
    for (const to of ["../away", "/tmp/away", "art/ready"])
      expect((await run(["import", "--engine", "other", "--to", to])).code, to).toBe(1);
  });

  it("writes a list for a web game, in its public folder when it has one", async () => {
    const { run, put, read } = await withSprite("package.json", "{}");
    put("public/favicon.ico");
    await run(["import"]);
    expect(JSON.parse(read("public/assets/assets.json"))).toEqual({
      spr_a_b: { file: "sprites/spr_a_b.png", kind: "sprite", loop: true },
    });
  });

  it("finds a game kept one folder down, and asks which when there are two", async () => {
    const { root, run, put } = await withSprite("game/project.godot");
    put("package.json", "{}");
    expect((await run(["import"])).code).toBe(0);
    expect(existsSync(join(root, "game/assets/sprites/spr_a_b.png"))).toBe(true);
    put("old/project.godot");
    expect((await run(["import"])).text).toContain("--project");
    expect((await run(["import", "--project", "old"])).code).toBe(0);
  });

  it("leaves a file somebody changed in the engine alone unless forced", async () => {
    const { run, put, read, root } = await withSprite("project.godot");
    await run(["import"]);
    put("assets/sprites/spr_a_b.png", "edited");
    const held = await run(["import"]);
    expect(held.code).toBe(1);
    expect(read("assets/sprites/spr_a_b.png")).toBe("edited");
    await run(["import", "--force"]);
    expect(readFileSync(join(root, "assets/sprites/spr_a_b.png")).equals(sprite(RED))).toBe(true);
  });

  it("copies a new version, skips a failed or unloadable file, and names what is left behind", async () => {
    const { run, put, root } = await withSprite("conf.lua");
    put("m.glb", glb(3));
    await run(add("m.glb", "mdl_a_b", "model"));
    const first = await run(["import"]);
    expect(first.text).toContain("does not load .glb");
    put("b.png", sprite(BLUE));
    await run(add("b.png", "spr_a_b", "sprite", "--replace"));
    await run(["import"]);
    expect(readFileSync(join(root, "assets/sprites/spr_a_b.png")).equals(sprite(BLUE))).toBe(true);
    put("art/ready/sprites/spr_a_b.png", "broken");
    const failed = await run(["import"]);
    expect(failed.text).toContain("has a failed check");
    expect(failed.text).not.toContain("leftFromAssetsNowGone");
    rmSync(join(root, "art/ready"), { recursive: true });
    put("art/assets.json", '{"version":1,"assets":[]}');
    expect((await run(["import"])).data.leftFromAssetsNowGone).toEqual([
      "assets/sprites/spr_a_b.png",
    ]);
  });

  it("changes nothing on a dry run", async () => {
    const { run, root } = await withSprite("project.godot");
    expect((await run(["import", "--dry-run"])).data.wouldCopy).toHaveLength(1);
    expect(existsSync(join(root, "assets"))).toBe(false);
    expect(existsSync(join(root, "art/imports.json"))).toBe(false);
  });
});
