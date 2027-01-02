import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, symlinkSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { readEditor } from "@shared/editors/editor";
import { partsPage } from "@shared/editors/parts";
import * as m from "@shared/i18n/messages.generated";
import type { RepoView } from "@shared/repos";
import { describe, expect, it } from "vitest";
import { scratchDir } from "../../../tests/helpers/scratchDirs";
import { requireFolderTakesMerge } from "../workspace/localLand";
import type { EditorChangedFacts } from "./editorWakes";
import { GameEditors } from "./gameEditors";

/** Intent: docs/game-editors.md, "Saving", "The game's files" and "Who hears of a change". */

const git = (path: string, ...args: string[]) =>
  execFileSync(
    "git",
    ["-C", path, "-c", "user.name=Test", "-c", "user.email=test@example.invalid", ...args],
    { encoding: "utf8" },
  ).trim();

const POWERS = `[
  { "id": "fire", "name": "Fire Ball", "damage": 10 },
  { "id": "ice", "name": "Ice Wall", "damage": 0 }
]
`;
const EDITOR = {
  version: 1,
  title: "Powers",
  data: { powers: "data/powers.json" },
  components: [
    {
      id: "root",
      component: "Collection",
      items: { "@path": "/powers" },
      name: "name",
      fields: [{ key: "damage", label: "Damage", kind: "number" }],
    },
  ],
};

function setUp({
  setupKind = "init",
  working = { "data/powers.json": ["t1"] } as Record<string, string[]>,
} = {}) {
  const path = scratchDir("game-editors-");
  const put = (file: string, text: string) => {
    mkdirSync(dirname(join(path, file)), { recursive: true });
    writeFileSync(join(path, file), text);
  };
  const read = (file: string) => readFileSync(join(path, file), "utf8");
  git(path, "init", "-q", "-b", "main");
  put("data/powers.json", POWERS);
  put(".heygm/editors/powers.json", JSON.stringify(EDITOR));
  git(path, "add", ".");
  git(path, "commit", "-qm", "start");
  const repo = { id: "r1", name: "Moth Post", path, kind: "project", setupKind } as RepoView;
  const told: { taskId: string; facts: EditorChangedFacts }[] = [];
  const editors = new GameEditors({
    repos: { list: () => [repo], get: (id) => (id === repo.id ? repo : undefined) },
    notebook: {
      tellThoseWorkingOn: async ({ files, tell }) => {
        const ids = [...new Set(files.flatMap((file) => working[file] ?? []))];
        for (const id of ids) tell(id);
        return ids;
      },
    },
    steer: { programEvent: (taskId, { facts }) => told.push({ taskId, facts }) },
  });
  const damage = (was: number, now: number) =>
    editors.save({
      repoId: "r1",
      id: "powers",
      edits: [{ at: ["powers", "0", "damage"], was, now }],
    });
  return { path, put, read, editors, told, damage };
}

describe("GameEditors", () => {
  it("lists every editor, and one that is wrong with what is wrong", async () => {
    const { editors, put } = setUp();
    put(".heygm/editors/shop.json", '{"version":1,"title":"Shop"}');
    const [powers, shop] = await editors.list();
    expect(powers).toEqual({
      repoId: "r1",
      game: "Moth Post",
      id: "powers",
      title: "Powers",
      shows: ["data/powers.json"],
    });
    expect(shop).toMatchObject({ id: "shop", title: "Shop", problem: expect.any(String) });
  });

  it("writes an edit into the game's own file, and nothing else in it", async () => {
    const { read, damage } = setUp();
    const { saved, view } = await damage(10, 14);
    expect(saved).toBe(true);
    expect(view.data).toMatchObject({ powers: [{ damage: 14 }, { damage: 0 }] });
    expect(read("data/powers.json")).toBe(POWERS.replace('"damage": 10', '"damage": 14'));
  });

  it("writes into a data script, for a game that opens by a double-click", async () => {
    const { editors, read, put } = setUp();
    const script = `globalThis.POWERS = ${POWERS.trim()};\n`;
    put("data/powers.data.js", script);
    put(
      ".heygm/editors/powers.json",
      JSON.stringify({ ...EDITOR, data: { powers: "data/powers.data.js" } }),
    );
    const { saved, view } = await editors.save({
      repoId: "r1",
      id: "powers",
      edits: [{ at: ["powers", "0", "damage"], was: 10, now: 14 }],
    });
    expect(saved).toBe(true);
    expect(view.problems).toEqual([]);
    expect(read("data/powers.data.js")).toBe(script.replace('"damage": 10', '"damage": 14'));
  });

  it("changes nothing when the game's file moved under the person", async () => {
    const { read, put, damage } = setUp();
    put("data/powers.json", POWERS.replace("10", "99"));
    const { saved, view } = await damage(10, 14);
    expect(saved).toBe(false);
    expect(view.data).toMatchObject({ powers: [{ damage: 99 }, {}] });
    expect(read("data/powers.json")).toContain("99");
  });

  it("applies all edits or none", async () => {
    const { editors, read } = setUp();
    const { saved } = await editors.save({
      repoId: "r1",
      id: "powers",
      edits: [
        { at: ["powers", "0", "damage"], was: 10, now: 14 },
        { at: ["powers", "1", "damage"], was: 5, now: 6 },
      ],
    });
    expect(saved).toBe(false);
    expect(read("data/powers.json")).toBe(POWERS);
  });

  it("refuses a value the editor's own field cannot be", async () => {
    const { editors, read } = setUp();
    const edits = [{ at: ["powers", "0", "damage"], was: 10, now: "lots" }];
    await expect(editors.save({ repoId: "r1", id: "powers", edits })).rejects.toThrow(
      m.editorEditRefused(),
    );
    expect(read("data/powers.json")).toBe(POWERS);
  });

  it("keeps a save in the history and tells each helper at work on that file once", async () => {
    const { editors, told, path } = setUp({
      working: { "data/powers.json": ["t1", "t2"], "data/story.json": ["t3"] },
    });
    await editors.save({
      repoId: "r1",
      id: "powers",
      edits: [
        { at: ["powers", "0", "damage"], was: 10, now: 14 },
        { at: ["powers", "1", "damage"], was: 0, now: 3 },
      ],
    });
    expect(told.map(({ taskId }) => taskId)).toEqual(["t1", "t2"]);
    expect(told[0]?.facts).toMatchObject({ editor: "Powers", files: ["data/powers.json"] });
    expect(told[0]?.facts.lines).toHaveLength(2);
    expect(told[0]?.facts.lines[0]).toMatch(/Fire Ball.*10.*14/);
    expect(told[0]?.facts.commit).toBe(git(path, "rev-parse", "--short", "HEAD"));
    expect(git(path, "status", "--porcelain")).toBe("");
  });

  it("says nothing when a save changes nothing", async () => {
    const { damage, told, path } = setUp();
    const before = git(path, "rev-parse", "HEAD");
    await damage(10, 10);
    expect(told).toEqual([]);
    expect(git(path, "rev-parse", "HEAD")).toBe(before);
  });

  it("saves a new property in the editor and in the game, and says the game does not read it", async () => {
    const { editors, read, told, path } = setUp();
    const fields = EDITOR.components[0]?.fields ?? [];
    const area = { key: "area", label: "Area of effect", kind: "number", optional: true };
    const { saved, view } = await editors.save({
      repoId: "r1",
      id: "powers",
      edits: [
        { at: ["@editor", "components", "0", "fields"], was: fields, now: [...fields, area] },
        { at: ["powers", "0", "area"], now: 5 },
      ],
    });
    expect(saved).toBe(true);
    expect(view.file).toMatchObject({ components: [{ fields: [{}, area] }] });
    expect(JSON.parse(read("data/powers.json"))[0].area).toBe(5);
    expect(git(path, "status", "--porcelain")).toBe("");
    expect(told[0]?.facts.lines).toEqual([
      expect.stringMatching(/Area of effect.*does not read yet.*Fire Ball 5.*without it: Ice Wall/),
    ]);
  });

  it("changes nothing of the editor's own file but its properties", async () => {
    const { editors, read } = setUp();
    const file = read(".heygm/editors/powers.json");
    const edits = [
      { at: ["@editor", "data", "powers"], was: "data/powers.json", now: "package.json" },
    ];
    await expect(editors.save({ repoId: "r1", id: "powers", edits })).rejects.toThrow(
      m.editorEditRefused(),
    );
    expect(read(".heygm/editors/powers.json")).toBe(file);
  });

  it("keeps a save in a folder the person brought, in their name, so a merge still goes in", async () => {
    const { damage, told, path, put } = setUp({ setupKind: "adopt" });
    git(path, "config", "user.name", "Robin");
    git(path, "config", "user.email", "robin@example.com");
    git(path, "checkout", "-qb", "helper");
    put("helper.txt", "work");
    git(path, "add", ".");
    git(path, "commit", "-qm", "work");
    git(path, "checkout", "-q", "main");
    await damage(10, 14);
    expect(git(path, "log", "-1", "--format=%an %h")).toBe(`Robin ${told[0]?.facts.commit}`);
    await expect(requireFolderTakesMerge(path, "main", "helper")).resolves.toBeUndefined();
  });

  it("only writes the files while the game is on no branch, as in a rebase", async () => {
    const { damage, told, path } = setUp({ setupKind: "adopt" });
    git(path, "checkout", "-q", "--detach");
    await damage(10, 14);
    expect(told[0]?.facts.commit).toBeNull();
    expect(git(path, "status", "--porcelain")).toBe("M data/powers.json");
  });

  it("commits only the editor's files, whatever else is waiting", async () => {
    const { damage, put, path } = setUp();
    put("notes.txt", "mine");
    git(path, "add", "notes.txt");
    await damage(10, 14);
    expect(git(path, "show", "--name-only", "--format=", "HEAD")).toBe("data/powers.json");
    expect(git(path, "status", "--porcelain")).toBe("A  notes.txt");
  });

  it("reads no file outside the game, by a path or by a link", async () => {
    const { editors, put, path } = setUp();
    const outside = scratchDir("game-editors-outside-");
    writeFileSync(join(outside, "secret.json"), '[{"id":"a","name":"b"}]');
    writeFileSync(join(outside, "secret.png"), "x");
    symlinkSync(outside, join(path, "linked"));
    symlinkSync(join(outside, "secret.json"), join(path, "data/link.json"));
    for (const file of ["../secret.json", "linked/secret.json", "data/link.json", ".git/x.json"]) {
      put(".heygm/editors/powers.json", JSON.stringify({ ...EDITOR, data: { powers: file } }));
      const { data, problems } = await editors.open("r1", "powers");
      expect(data, file).toEqual({});
      expect(problems, file).not.toEqual([]);
    }
    await expect(editors.picture("r1", "linked/secret.png")).resolves.toBeNull();
    await expect(editors.picture("r1", "../secret.png")).resolves.toBeNull();
  });

  it("shows a picture of the game's", async () => {
    const { editors, put } = setUp();
    put("art/fire.png", "abc");
    await expect(editors.picture("r1", "art/fire.png")).resolves.toBe("data:image/png;base64,YWJj");
    await expect(editors.picture("r1", "data/powers.json")).resolves.toBeNull();
  });
});

describe("the game in its editor", () => {
  const ask = (damage: number) => ({
    repoId: "r1",
    id: "powers",
    data: { powers: [{ id: "fire", name: "Fire Ball", damage }] },
  });
  const textOf = (piece: { data: string } | null) =>
    piece && Buffer.from(piece.data, "base64").toString("utf8");

  it("runs a page that stands beside its numbers, with those on the screen", async () => {
    const { editors, put, read } = setUp();
    expect((await editors.open("r1", "powers")).runs).toBe(false);
    expect(await editors.runFiles(ask(99))).toBeNull();
    put("index.html", "<h1>Moth Post</h1>");
    expect((await editors.open("r1", "powers")).runs).toBe(true);
    const files = await editors.runFiles(ask(99));
    expect(Object.keys(files ?? {})).toEqual(["data/powers.json"]);
    expect(JSON.parse(files?.["data/powers.json"] ?? "")).toEqual(ask(99).data.powers);
    // Playing with a change is not saving it.
    expect(read("data/powers.json")).toBe(POWERS);
  });

  it("changes no file while the numbers on the screen are the game's own", async () => {
    const { editors, put } = setUp();
    put("index.html", "");
    expect(await editors.runFiles({ ...ask(0), data: { powers: JSON.parse(POWERS) } })).toEqual({});
  });

  it("runs a build only where it reads the same numbers from beside its page", async () => {
    const { editors, put } = setUp();
    put("dist/index.html", "");
    expect(await editors.runFiles(ask(99))).toBeNull();
    put("public/data/powers.json", POWERS);
    put("dist/data/powers.json", POWERS);
    put(
      ".heygm/editors/powers.json",
      JSON.stringify({ ...EDITOR, data: { powers: "public/data/powers.json" } }),
    );
    expect(Object.keys((await editors.runFiles(ask(99))) ?? {})).toEqual(["data/powers.json"]);
  });

  it("reads files beside the page in pieces, and nothing hidden or outside", async () => {
    const { editors, put, path } = setUp();
    put("game/index.html", "page");
    put("game/big.bin", "x".repeat(1024 * 1024 + 3));
    put("game/.env", "secret");
    symlinkSync(join(path, "data"), join(path, "game/linked"));
    expect(textOf(await editors.pageFile("r1", "index.html", 0))).toBe("page");
    expect(await editors.pageFile("r1", "big.bin", 1024 * 1024)).toEqual({
      data: Buffer.from("xxx").toString("base64"),
      bytes: 1024 * 1024 + 3,
    });
    for (const file of [".env", "../data/powers.json", "linked/powers.json", "gone.js"])
      expect(await editors.pageFile("r1", file, 0)).toBeNull();
  });
});

describe("the page a helper reads", () => {
  const page = readFileSync("resources/runbooks/game-craft/skills/game-editors/SKILL.md", "utf8");

  it("lists the parts as the app reads them", () => {
    expect(page).toContain(partsPage());
  });

  it("shows an editor the app takes", () => {
    const example = /```json\n([\s\S]*?)```/.exec(page)?.[1] ?? "";
    expect(readEditor(JSON.parse(example))).toHaveProperty("editor");
  });
});
