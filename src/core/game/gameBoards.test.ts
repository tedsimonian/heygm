import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, symlinkSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { readBoard } from "@shared/boards/board";
import { partsPage } from "@shared/boards/parts";
import * as m from "@shared/i18n/messages.generated";
import type { RepoView } from "@shared/repos";
import { afterEach, describe, expect, it, vi } from "vitest";
import { scratchDir } from "../../../tests/helpers/scratchDirs";
import type { BoardChangedFacts } from "./boardWakes";
import { BOARD_REST_MS, GameBoards } from "./gameBoards";

/** Intent: docs/game-boards.md, "Edits", "The game's files" and "Who hears of a change". */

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
const BOARD = {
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
  const path = scratchDir("game-boards-");
  const put = (file: string, text: string) => {
    mkdirSync(dirname(join(path, file)), { recursive: true });
    writeFileSync(join(path, file), text);
  };
  const read = (file: string) => readFileSync(join(path, file), "utf8");
  git(path, "init", "-q", "-b", "main");
  put("data/powers.json", POWERS);
  put(".heygm/boards/powers.json", JSON.stringify(BOARD));
  git(path, "add", ".");
  git(path, "commit", "-qm", "start");
  const repo = { id: "r1", name: "Moth Post", path, kind: "project", setupKind } as RepoView;
  const told: { taskId: string; facts: BoardChangedFacts }[] = [];
  const boards = new GameBoards({
    repos: { list: () => [repo], get: (id) => (id === repo.id ? repo : undefined) },
    notebook: {
      tellThoseWorkingOn: async ({ files, tell }) => {
        const ids = [...new Set(files.flatMap((file) => working[file] ?? []))];
        for (const id of ids) tell(id);
        return ids;
      },
    },
    tell: (taskId, facts) => told.push({ taskId, facts }),
  });
  const damage = (was: number, now: number) =>
    boards.save({
      repoId: "r1",
      id: "powers",
      edits: [{ at: ["powers", "0", "damage"], was, now }],
    });
  return { path, put, read, boards, told, damage };
}

afterEach(() => vi.useRealTimers());

describe("GameBoards", () => {
  it("lists every board, and one that is wrong with what is wrong", async () => {
    const { boards, put } = setUp();
    put(".heygm/boards/shop.json", '{"version":1,"title":"Shop"}');
    const [powers, shop] = await boards.list();
    expect(powers).toEqual({ repoId: "r1", game: "Moth Post", id: "powers", title: "Powers" });
    expect(shop).toMatchObject({ id: "shop", title: "Shop", problem: expect.any(String) });
  });

  it("writes an edit into the game's own file, and nothing else in it", async () => {
    const { read, damage } = setUp();
    const { saved, view } = await damage(10, 14);
    expect(saved).toBe(true);
    expect(view.data).toMatchObject({ powers: [{ damage: 14 }, { damage: 0 }] });
    expect(read("data/powers.json")).toBe(POWERS.replace('"damage": 10', '"damage": 14'));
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
    const { boards, read } = setUp();
    const { saved } = await boards.save({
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

  it("refuses a value the board's own field cannot be", async () => {
    const { boards, read } = setUp();
    const edits = [{ at: ["powers", "0", "damage"], was: 10, now: "lots" }];
    await expect(boards.save({ repoId: "r1", id: "powers", edits })).rejects.toThrow(
      m.boardEditRefused(),
    );
    expect(read("data/powers.json")).toBe(POWERS);
  });

  it("keeps a rested change in the history and tells each helper at work on that file once", async () => {
    const { boards, damage, told, path } = setUp({
      working: { "data/powers.json": ["t1", "t2"], "data/story.json": ["t3"] },
    });
    await damage(10, 12);
    await damage(12, 14);
    expect(told).toEqual([]);
    await boards.done("r1", "powers");
    expect(told.map(({ taskId }) => taskId)).toEqual(["t1", "t2"]);
    expect(told[0]?.facts).toMatchObject({ board: "Powers", files: ["data/powers.json"] });
    expect(told[0]?.facts.lines).toHaveLength(1);
    expect(told[0]?.facts.lines[0]).toMatch(/Fire Ball.*10.*14/);
    expect(told[0]?.facts.commit).toBe(git(path, "rev-parse", "--short", "HEAD"));
    expect(git(path, "status", "--porcelain")).toBe("");
    await boards.done("r1", "powers");
    expect(told).toHaveLength(2);
  });

  it("rests by itself", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    const { damage, told } = setUp();
    await damage(10, 14);
    vi.advanceTimersByTime(BOARD_REST_MS);
    vi.useRealTimers();
    await vi.waitFor(() => expect(told).toHaveLength(1));
  });

  it("says nothing when a change was undone", async () => {
    const { boards, damage, told, path } = setUp();
    const before = git(path, "rev-parse", "HEAD");
    await damage(10, 14);
    await damage(14, 10);
    await boards.done("r1", "powers");
    expect(told).toEqual([]);
    expect(git(path, "rev-parse", "HEAD")).toBe(before);
  });

  it("leaves the history of a folder the person brought to them", async () => {
    const { boards, damage, told, path } = setUp({ setupKind: "path" });
    await damage(10, 14);
    await boards.done("r1", "powers");
    expect(told[0]?.facts.commit).toBeNull();
    expect(git(path, "status", "--porcelain")).toBe("M data/powers.json");
  });

  it("commits only the board's files, whatever else is waiting", async () => {
    const { boards, damage, put, path } = setUp();
    put("notes.txt", "mine");
    git(path, "add", "notes.txt");
    await damage(10, 14);
    await boards.done("r1", "powers");
    expect(git(path, "show", "--name-only", "--format=", "HEAD")).toBe("data/powers.json");
    expect(git(path, "status", "--porcelain")).toBe("A  notes.txt");
  });

  it("reads no file outside the game, by a path or by a link", async () => {
    const { boards, put, path } = setUp();
    const outside = scratchDir("game-boards-outside-");
    writeFileSync(join(outside, "secret.json"), '[{"id":"a","name":"b"}]');
    writeFileSync(join(outside, "secret.png"), "x");
    symlinkSync(outside, join(path, "linked"));
    symlinkSync(join(outside, "secret.json"), join(path, "data/link.json"));
    for (const file of ["../secret.json", "linked/secret.json", "data/link.json", ".git/x.json"]) {
      put(".heygm/boards/powers.json", JSON.stringify({ ...BOARD, data: { powers: file } }));
      const { data, problems } = await boards.open("r1", "powers");
      expect(data, file).toEqual({});
      expect(problems, file).not.toEqual([]);
    }
    await expect(boards.picture("r1", "linked/secret.png")).resolves.toBeNull();
    await expect(boards.picture("r1", "../secret.png")).resolves.toBeNull();
  });

  it("shows a picture of the game's", async () => {
    const { boards, put } = setUp();
    put("art/fire.png", "abc");
    await expect(boards.picture("r1", "art/fire.png")).resolves.toBe("data:image/png;base64,YWJj");
    await expect(boards.picture("r1", "data/powers.json")).resolves.toBeNull();
  });
});

describe("the page a helper reads", () => {
  const page = readFileSync("resources/runbooks/game-craft/skills/game-boards/SKILL.md", "utf8");

  it("lists the parts as the app reads them", () => {
    expect(page).toContain(partsPage());
  });

  it("shows a board the app takes", () => {
    const example = /```json\n([\s\S]*?)```/.exec(page)?.[1] ?? "";
    expect(readBoard(JSON.parse(example))).toHaveProperty("board");
  });
});
