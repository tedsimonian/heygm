import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { RepoView } from "@shared/repos";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { scratchDir } from "../../../tests/helpers/scratchDirs";
import { type AppDatabase, openDatabase } from "../storage/db";
import { GameNotebook } from "./gameNotebook";
import { GameNotebookReads } from "./gameNotebookReads";
import type { GameNotebookInput } from "./gameNotebookTool";

const GAME = "game";
let db: AppDatabase;
let game: string;
let working: { id: string; key: string; worktreeDir?: string }[];
let told: { taskId: string; lines: string[] }[];
let memory: GameNotebook;

const git = (cwd: string, ...args: string[]) =>
  execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@localhost", ...args], {
    cwd,
    encoding: "utf8",
  });
const as = (taskId: string, input: GameNotebookInput) =>
  memory.answer({ repoId: GAME, taskId }, input);
const sword = (says: string, from: "person" | "helper" = "helper") => [
  { id: "sword-damage", says, from },
];

beforeEach(() => {
  db = openDatabase(scratchDir("heygm-game-notebook-db-"));
  game = scratchDir("heygm-game-notebook-");
  git(game, "init", "-q");
  mkdirSync(join(game, "data"));
  writeFileSync(join(game, "data/weapons.json"), "{}\n");
  git(game, "add", ".");
  git(game, "commit", "-qm", "start");
  told = [];
  working = ["combat", "menu", "writer"].map((id) => ({ id, key: `MOTH-${id}` }));
  const repo = { id: GAME, name: "Moth", path: game, kind: "project", setupKind: "init" };
  memory = new GameNotebook({
    repos: { get: (id) => (id === GAME ? (repo as RepoView) : undefined) },
    reads: new GameNotebookReads(db),
    atWork: () => working,
    tell: (taskId, { lines }) => told.push({ taskId, lines }),
    now: () => Date.UTC(2026, 11, 27),
  });
});
afterEach(() => db.close());

describe("one newest version", () => {
  it("keeps a page in the game's own folder and history, with whose folder it is", async () => {
    await as("writer", { action: "write", area: "combat", revision: 0, facts: sword("10.") });
    const page = JSON.parse(readFileSync(join(game, ".heygm/notebook/combat.json"), "utf8"));
    expect(page.facts[0]).toMatchObject({ says: "10.", from: "helper", task: "MOTH-writer" });
    expect(readFileSync(join(game, ".heygm/notebook/README.md"), "utf8")).toContain("HeyGM");
    expect(git(game, "status", "--porcelain")).toBe("");
    expect(await memory.areas(GAME)).toEqual(["combat"]);
  });

  it("refuses a change made from an older page and shows the newest", async () => {
    await as("writer", { action: "write", area: "combat", revision: 0, facts: sword("10.") });
    await as("writer", { action: "write", area: "combat", revision: 1, facts: sword("14.") });
    const late = await as("menu", {
      action: "write",
      area: "combat",
      revision: 1,
      facts: sword("9."),
    });
    expect(late).toContain("Nothing written");
    expect(late).toContain("sword-damage: 14.");
    expect(await as("menu", { action: "read", areas: ["combat"] })).toContain("revision 2");
  });

  it("lets two writers at once lose nothing", async () => {
    const answers = await Promise.all(
      ["a", "b"].map((id) =>
        as("writer", {
          action: "write",
          area: "combat",
          revision: 0,
          facts: [{ id, says: id, from: "helper" }],
        }),
      ),
    );
    expect(answers.filter((answer) => answer.startsWith("Written"))).toHaveLength(1);
  });

  it("keeps the person's decision until the person changes it", async () => {
    const write = (input: Partial<GameNotebookInput>) =>
      as("writer", { action: "write", area: "combat", ...input });
    await write({ revision: 0, facts: sword("14.", "person") });
    expect(await write({ revision: 1, facts: sword("20.") })).toContain("the person decided");
    expect(await write({ revision: 1, drop: ["sword-damage"] })).toContain("the person decided");
    expect(await write({ revision: 1, facts: sword("20.", "person") })).toContain("revision 2");
  });

  it("never writes over a page it cannot read", async () => {
    mkdirSync(join(game, ".heygm/notebook"), { recursive: true });
    writeFileSync(join(game, ".heygm/notebook/combat.json"), "{ half");
    const answer = await as("writer", {
      action: "write",
      area: "combat",
      revision: 0,
      facts: sword("10."),
    });
    expect(answer).toContain("cannot be read");
    expect(readFileSync(join(game, ".heygm/notebook/combat.json"), "utf8")).toBe("{ half");
  });
});

describe("which projects have one", () => {
  it("is held only where the project is a game", async () => {
    await memory.look([GAME]);
    expect(memory.isGame(GAME)).toBe(false);
    mkdirSync(join(game, "game"));
    writeFileSync(join(game, "game/vision.md"), "Calm.\n");
    await memory.look([GAME]);
    expect(memory.isGame(GAME)).toBe(true);
  });
});

describe("who hears of a change", () => {
  it("tells the helper that read the page, and nobody else", async () => {
    await as("writer", { action: "write", area: "combat", revision: 0, facts: sword("10.") });
    await as("writer", { action: "write", area: "menu", revision: 0, facts: sword("Blue.") });
    await as("combat", { action: "read", areas: ["combat"] });
    await as("menu", { action: "read", areas: ["menu"] });
    told = [];
    await as("writer", { action: "write", area: "combat", revision: 1, facts: sword("14.") });
    expect(told).toEqual([{ taskId: "combat", lines: ["sword-damage: 14. (was: 10.)"] }]);
  });

  it("tells a helper whose working copy changed a file the page covers", async () => {
    const copies = scratchDir("heygm-game-notebook-copies-");
    for (const task of working) {
      task.worktreeDir = join(copies, task.id);
      git(game, "worktree", "add", "-q", "-b", task.id, task.worktreeDir);
    }
    writeFileSync(join(copies, "combat/data/weapons.json"), '{ "sword": 10 }\n');
    writeFileSync(join(copies, "menu/menu.txt"), "Play\n");
    const files = ["data/"];
    await as("writer", {
      action: "write",
      area: "combat",
      revision: 0,
      files,
      facts: sword("14."),
    });
    expect(told.map(({ taskId }) => taskId)).toEqual(["combat"]);
  });

  it("finds those at work on a data file another part of the app changed", async () => {
    const files = ["data/weapons.json"];
    await as("writer", {
      action: "write",
      area: "combat",
      revision: 0,
      files,
      facts: sword("10."),
    });
    await as("combat", { action: "read", areas: ["combat"] });
    const heard: string[] = [];
    await memory.tellThoseWorkingOn({ repoId: GAME, files, tell: (id) => heard.push(id) });
    expect(heard.sort()).toEqual(["combat", "writer"]);
  });
});
