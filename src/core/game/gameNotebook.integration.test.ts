import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import * as m from "@shared/i18n/messages.generated";
import type { RepoView } from "@shared/repos";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { scratchDir } from "../../../tests/helpers/scratchDirs";
import { type AppDatabase, openDatabase } from "../storage/db";
import { GameNotebook } from "./gameNotebook";
import { GameNotebookReads } from "./gameNotebookReads";
import type { GameNotebookInput } from "./gameNotebookTool";
import { GameNotebookWaiting } from "./gameNotebookWaiting";
import { type GameNotebookChangedFacts, renderGameNotebookChanged } from "./gameNotebookWakes";

const GAME = "game";
let db: AppDatabase;
let game: string;
let working: { id: string; key: string; worktreeDir?: string; activity?: "running" | "idle" }[];
let told: { taskId: string; lines: string[] }[];
/** Each whole notice, and the versions around the work of each job that landed. */
let notices: { taskId: string; facts: GameNotebookChangedFacts }[];
let ranges: Map<string, { from: string; to: string }>;
let memory: GameNotebook;
/** The jobs that closed with their work in the game. */
let landed: Set<string>;
/** The notebook as the app opens it, over the same saved data. */
let open: () => GameNotebook;
let clock = Date.UTC(2026, 11, 27);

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

/** Every job builds in a copy of its own, as the app starts it. */
const inCopies = () => {
  const copies = scratchDir("heygm-game-notebook-copies-");
  for (const task of working) task.worktreeDir = join(copies, task.id);
};
/** The job's work went into the game and the job closed. */
const lands = async (taskId: string) => {
  landed.add(taskId);
  working = working.filter(({ id }) => id !== taskId);
  await memory.settle([taskId]);
};
const facts = async () =>
  (await memory.open(GAME)).flatMap(({ page }) => page?.facts.map(({ says }) => says) ?? []);

beforeEach(() => {
  notices = [];
  ranges = new Map();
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
  landed = new Set();
  open = () =>
    new GameNotebook({
      repos: { get: (id) => (id === GAME ? (repo as RepoView) : undefined) },
      reads: new GameNotebookReads(db),
      waiting: new GameNotebookWaiting(db),
      inGame: (taskId) => landed.has(taskId),
      atWork: () => working,
      landed: (taskId) => ({ repoId: GAME, key: `MOTH-${taskId}`, ...ranges.get(taskId) }),
      tell: (taskId, facts) => {
        told.push({ taskId, lines: facts.lines });
        notices.push({ taskId, facts });
      },
      now: () => (clock += 1),
    });
  memory = open();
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

describe("until the work is in the game", () => {
  const write = (task: string, input: Partial<GameNotebookInput>) =>
    as(task, { action: "write", area: "combat", revision: 0, ...input });

  it("keeps a job's words out of the notebook, and for good when the job is discarded", async () => {
    inCopies();
    expect(await write("writer", { facts: sword("14.") })).toContain("Kept with your work");
    expect(await memory.open(GAME)).toEqual([]);
    // Dropped: it closes, and nothing says its work is in the game.
    working = working.filter(({ id }) => id !== "writer");
    await memory.settle(["writer"]);
    await open().settle();
    expect(await memory.open(GAME)).toEqual([]);
    expect(await as("menu", { action: "read", areas: ["combat"] })).not.toContain("14.");
    expect(git(game, "log", "--oneline").trim().split("\n")).toHaveLength(1);
  });

  it("writes them once the work is in the game, also after a restart, and only once", async () => {
    inCopies();
    await write("writer", { facts: sword("14."), files: ["data/"] });
    landed.add("writer");
    memory = open();
    await memory.settle();
    await memory.settle(["writer"]);
    expect((await memory.open(GAME))[0]?.page).toMatchObject({
      revision: 1,
      files: ["data/"],
      facts: [{ says: "14.", from: "helper", task: "MOTH-writer" }],
    });
    expect(git(game, "status", "--porcelain")).toBe("");
  });

  it("shows a job's waiting words to the others as not in the game yet", async () => {
    inCopies();
    await write("writer", { facts: sword("14.") });
    expect(await as("menu", { action: "read" })).toContain("combat: no page yet");
    const read = await as("menu", { action: "read", areas: ["combat"] });
    expect(read).toContain("not in the game yet");
    expect(read).toContain("- sword-damage: 14. (MOTH-writer)");
    expect(await as("writer", { action: "read", areas: ["combat"] })).toContain("14. (yours)");
  });

  it("lets a job reword and take back its own words before they land", async () => {
    inCopies();
    await write("writer", {
      facts: [...sword("14."), { id: "bow", says: "Slow.", from: "helper" }],
    });
    await write("writer", { facts: sword("16."), drop: ["bow"] });
    await lands("writer");
    expect(await facts()).toEqual(["16."]);
  });

  it("keeps what the person changed or removed while the job was under way", async () => {
    await write("menu", { facts: [...sword("10."), { id: "bow", says: "Slow.", from: "helper" }] });
    inCopies();
    await write("writer", {
      revision: 1,
      facts: [...sword("14."), { id: "bow", says: "Fast.", from: "helper" }],
    });
    await memory.decide(GAME, { area: "combat", id: "sword-damage", revision: 1, says: "12." });
    await memory.decide(GAME, { area: "combat", id: "bow", revision: 2 });
    await lands("writer");
    expect(await facts()).toEqual(["12."]);
  });

  it("joins the words of two jobs on one page", async () => {
    inCopies();
    await write("writer", { facts: sword("14."), files: ["data/"] });
    await write("menu", { facts: [{ id: "bow", says: "Slow.", from: "helper" }], files: ["src/"] });
    await lands("menu");
    await lands("writer");
    expect(await facts()).toEqual(["Slow.", "14."]);
    expect((await memory.open(GAME))[0]?.page?.files).toEqual(["src/", "data/"]);
  });
});

describe("the person's own page", () => {
  const change = { area: "combat", id: "sword-damage" };

  it("rewords a helper's fact, makes it the person's and tells those at work on it", async () => {
    await as("writer", { action: "write", area: "combat", revision: 0, facts: sword("10.") });
    const [page] = await memory.decide(GAME, { ...change, revision: 1, says: "14.", why: "Slow." });
    expect(page?.page).toMatchObject({
      revision: 2,
      facts: [{ says: "14.", why: "Slow.", from: "person" }],
    });
    expect(told).toEqual([{ taskId: "writer", lines: ["sword-damage: 14. (was: 10.)"] }]);
    expect(git(game, "status", "--porcelain")).toBe("");
    const helper = await as("writer", {
      action: "write",
      area: "combat",
      revision: 2,
      facts: sword("20."),
    });
    expect(helper).toContain("the person decided");
  });

  it("removes a fact, the person's own too", async () => {
    const facts = sword("10.", "person");
    await as("writer", { action: "write", area: "combat", revision: 0, facts });
    const [page] = await memory.decide(GAME, { ...change, revision: 1 });
    expect(page?.page?.facts).toEqual([]);
    expect(told).toEqual([{ taskId: "writer", lines: ["sword-damage: removed (was: 10.)"] }]);
  });

  it("writes nothing over a page that moved on", async () => {
    await as("writer", { action: "write", area: "combat", revision: 0, facts: sword("10.") });
    await as("writer", { action: "write", area: "combat", revision: 1, facts: sword("12.") });
    await expect(memory.decide(GAME, { ...change, revision: 1, says: "14." })).rejects.toThrow(
      m.gameDecisionMoved(),
    );
    expect((await memory.open(GAME))[0]?.page?.facts[0]?.says).toBe("12.");
    expect(told).toEqual([]);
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
    expect(told).toEqual([]);
    await lands("writer");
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

describe("where a landed job changed the game", () => {
  /** A job's copy of the game on its own branch, with one file changed there. */
  const copyWith = (id: string, file: string, text: string) => {
    const copy = join(scratchDir("heygm-game-notebook-landed-"), id);
    git(game, "worktree", "add", "-q", "-b", `heygm/${id}`, copy);
    writeFileSync(join(copy, file), text);
    const task = working.find((each) => each.id === id);
    if (task) Object.assign(task, { worktreeDir: copy, activity: "running" });
    return copy;
  };
  const swing = (damage: number) =>
    `function swing() {\n  // one\n  // two\n  // three\n  return ${damage};\n}\n`;
  /** The writer's work on the sword goes into the game by a local merge. */
  const writerLands = async () => {
    const copy = copyWith("writer", "sword.js", swing(14));
    git(copy, "commit", "-qam", "A stronger sword");
    const from = git(game, "rev-parse", "HEAD").trim();
    git(game, "merge", "-q", "--no-ff", "-m", "merge", "heygm/writer");
    ranges.set("writer", { from, to: git(game, "rev-parse", "HEAD").trim() });
    landed.add("writer");
    working = working.filter(({ id }) => id !== "writer");
    await memory.cameIn(GAME, "writer");
  };
  beforeEach(async () => {
    writeFileSync(join(game, "sword.js"), swing(10));
    git(game, "add", ".");
    git(game, "commit", "-qm", "A sword");
    mkdirSync(join(game, ".heygm/notebook"), { recursive: true });
    await memory.look([GAME]);
  });

  it("tells a running helper that changed the same file, and no other", async () => {
    copyWith("combat", "sword.js", swing(11));
    copyWith("menu", "data/weapons.json", "{ }\n");
    await writerLands();
    expect(notices.map(({ taskId }) => taskId)).toEqual(["combat"]);
    const words = notices[0] && renderGameNotebookChanged(notices[0].facts);
    expect(words).toContain("MOTH-writer's work is in the game now: sword.js (swing).");
    expect(words).toContain("You changed a file it changed too");
  });

  it("leaves a helper that waits for the person alone", async () => {
    copyWith("combat", "sword.js", swing(11));
    for (const task of working) task.activity = "idle";
    await writerLands();
    expect(notices).toEqual([]);
  });

  it("says the place in the one notice of a changed page, under the landed job's name", async () => {
    copyWith("combat", "sword.js", swing(11));
    const writer = working.find(({ id }) => id === "writer");
    if (writer) writer.worktreeDir = scratchDir("heygm-game-notebook-writer-");
    await as("writer", {
      action: "write",
      area: "combat",
      revision: 0,
      facts: sword("14."),
      files: ["sword.js"],
    });
    await writerLands();
    expect(notices).toHaveLength(1);
    expect(notices[0]).toMatchObject({
      taskId: "combat",
      facts: { area: "combat", by: "MOTH-writer", where: "sword.js (swing)" },
    });
  });
});
