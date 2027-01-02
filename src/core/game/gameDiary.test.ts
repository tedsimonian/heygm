import { mkdir, mkdtemp, rm, utimes, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import type { GameDiary } from "@shared/game/diary";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { HostPlaytestPages } from "../host";
import { decodePng, type Picture } from "../playtest/picture";
import type { TaskRecord } from "../storage/taskRecords";
import { GameDiaries } from "./gameDiary";

let root: string;
let clock: number;
beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), "heygm-diary-"));
  clock = 1_000_000;
});
afterEach(() => rm(root, { recursive: true, force: true }));

let saves = 0;
const put = async (path: string, text = "") => {
  const file = join(root, path);
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, text);
  saves += 1;
  await utimes(file, saves, saves);
};
const painted = (shade: number): Picture => ({
  width: 2,
  height: 2,
  rgb: Buffer.alloc(12, shade),
});

/** An engine that holds its picture back until the test lets it go. */
function engineStandIn() {
  const waits: ((picture: Picture | null) => void)[] = [];
  const forgotten: string[] = [];
  const engines: NonNullable<ConstructorParameters<typeof GameDiaries>[0]["engines"]> = {
    opens: async (engine) => engine === "godot",
    gameIn: async (folder) =>
      folder.endsWith("copy") ? { engine: "godot", program: "godot", folder } : null,
    take: () => new Promise((done) => waits.push(done)),
    forget: async (id) => void forgotten.push(id),
    dispose: () => {},
  };
  return { engines, waits, forgotten };
}

function diary(
  over: Partial<TaskRecord> = {},
  engines?: ReturnType<typeof engineStandIn>["engines"],
) {
  const job = {
    id: "job",
    repoId: "ferry",
    worktreeDir: join(root, "copy"),
    deviceId: null,
    activity: "running",
    ...over,
  } as TaskRecord;
  const jobs = [job];
  const heard: GameDiary[][] = [];
  const photographed: string[] = [];
  let changed = () => {};
  const shows = { next: painted(50) as Picture | null };
  const diaries = new GameDiaries({
    tasks: {
      listActive: () => [...jobs],
      onChange: (listener) => {
        changed = () => listener({} as never);
        return () => {};
      },
    },
    repoPath: () => join(root, "project"),
    pages: {} as HostPlaytestPages,
    ...(engines ? { engines } : {}),
    changed: (view) => heard.push(view),
    now: () => clock,
    every: () => () => {},
    picture: async (_pages, folder) => {
      photographed.push(folder);
      return shows.next;
    },
  });
  /** Looks as the app does, every five seconds. */
  const pass = async (seconds: number) => {
    for (let gone = 0; gone < seconds; gone += 5) {
      clock += 5_000;
      await diaries.look();
    }
  };
  const set = (change: Partial<TaskRecord> | "closed") => {
    if (change === "closed") jobs.length = 0;
    else jobs[0] = { ...jobs[0]!, ...change };
    changed();
  };
  return { diaries, pass, set, shows, photographed, heard };
}

describe("the picture diary", () => {
  it("takes a picture once the first page is whole, and not again while nothing changes", async () => {
    const { diaries, pass, photographed } = diary();
    await pass(10);
    expect(diaries.view()).toEqual([]);
    await put("copy/game/index.html", "<p>half");
    await pass(5);
    // Still being written: the files were different at the look before.
    await put("copy/game/index.html", "<p>whole</p>");
    await pass(5);
    expect(photographed).toEqual([]);
    await pass(60);
    expect(photographed).toEqual([join(root, "copy/game")]);
    const [{ taskId, shots } = { taskId: "", shots: [] }] = diaries.view();
    expect(taskId).toBe("job");
    expect(shots).toHaveLength(1);
    const png = diaries.picture("job", shots[0]!.id);
    expect(decodePng(Buffer.from(png!, "base64"))).toEqual(painted(50));
    expect(diaries.picture("job", 999)).toBeNull();
  });

  it("leaves a version that does not run out, and shows the next one that does", async () => {
    const { diaries, pass, shows } = diary();
    shows.next = null;
    await put("copy/index.html", "broken");
    await pass(60);
    expect(diaries.view()).toEqual([]);
    shows.next = painted(90);
    await put("copy/game.js", "fixed");
    await pass(40);
    expect(diaries.view()[0]?.shots).toHaveLength(1);
  });

  it("shows nothing of an older game until the job changes it", async () => {
    await put("project/index.html");
    await put("copy/index.html");
    const { diaries, pass, photographed } = diary();
    await pass(60);
    expect(photographed).toEqual([]);
    await put("copy/index.html", "a new level");
    await put("copy/notes.md", "no part of the game");
    await pass(10);
    expect(diaries.view()[0]?.shots).toHaveLength(1);
  });

  it("does not keep the same picture twice, and lets a quick fix replace its picture", async () => {
    const { diaries, pass, shows } = diary();
    const save = async (text: string, shade: number, wait: number) => {
      shows.next = painted(shade);
      await put("copy/index.html", text);
      await pass(wait);
    };
    await save("one", 50, 90);
    await save("same look", 50, 90);
    expect(diaries.view()[0]?.shots).toHaveLength(1);
    await save("two", 100, 35);
    await save("two, better", 150, 35);
    const shots = diaries.view()[0]?.shots ?? [];
    expect(shots).toHaveLength(2);
    expect(decodePng(Buffer.from(diaries.picture("job", shots[1]!.id)!, "base64"))).toEqual(
      painted(150),
    );
  });

  it("keeps the first picture and the newest ones when there are many", async () => {
    const { diaries, pass, shows } = diary();
    for (let version = 0; version < 15; version++) {
      shows.next = painted(version * 16);
      await put("copy/index.html", `version ${version}`);
      await pass(70);
    }
    const shots = diaries.view()[0]?.shots ?? [];
    expect(shots).toHaveLength(12);
    const shade = (id: number) =>
      decodePng(Buffer.from(diaries.picture("job", id)!, "base64")).rgb[0];
    expect([shade(shots[0]!.id), shade(shots.at(-1)!.id)]).toEqual([0, 224]);
  });

  it("announces a first version before its first picture, counting from the answers", async () => {
    const { diaries, pass, set, heard } = diary({ activity: "idle" });
    await diaries.expect("job", "ferry");
    const asked = clock;
    expect(heard.at(-1)).toEqual([{ taskId: "job", repoId: "ferry", since: asked, shots: [] }]);
    await pass(300);
    set({ activity: "running" });
    await pass(5);
    expect(heard.at(-1)).toEqual([{ taskId: "job", repoId: "ferry", since: clock, shots: [] }]);
  });

  it("photographs what was saved last when the work stops, then rests", async () => {
    const { diaries, pass, set, photographed } = diary();
    await pass(5);
    await put("copy/index.html", "done");
    set({ activity: "idle" });
    await pass(60);
    expect(diaries.view()[0]?.shots).toHaveLength(1);
    expect(photographed).toHaveLength(1);
  });

  it("forgets the pictures when the job closes", async () => {
    const { diaries, pass, set, heard } = diary();
    await put("copy/index.html");
    await pass(20);
    expect(diaries.view()).toHaveLength(1);
    set("closed");
    await pass(5);
    expect(heard.at(-1)).toEqual([]);
  });

  it("takes no picture of a job on another computer", async () => {
    await put("copy/index.html");
    const { pass, photographed } = diary({ deviceId: "laptop" });
    await pass(30);
    expect(photographed).toEqual([]);
  });

  it("asks the engine for the picture of a game with no page, one at a time", async () => {
    const { engines, waits, forgotten } = engineStandIn();
    const { diaries, pass, set } = diary({}, engines);
    await put("copy/project.godot");
    await put("copy/main.gd", "one");
    await pass(60);
    await put("copy/main.gd", "two");
    await pass(60);
    expect(waits).toHaveLength(1);
    waits[0]?.(painted(70));
    await pass(60);
    expect(diaries.view()[0]?.shots).toHaveLength(1);
    // The change that came meanwhile gets its own.
    expect(waits).toHaveLength(2);
    set("closed");
    await pass(5);
    expect(forgotten).toEqual(["job"]);
    waits[1]?.(painted(90));
    await pass(5);
    expect(diaries.view()).toEqual([]);
  });

  it("says a picture will come only when this computer can take one", async () => {
    const { diaries } = diary({}, engineStandIn().engines);
    await diaries.expect("job", "ferry", "gamemaker");
    expect(diaries.view()).toEqual([]);
    await diaries.expect("job", "ferry", "godot");
    expect(diaries.view()).toHaveLength(1);
  });
});
