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

/** A desk that holds its picture back until the test lets it go. */
function windowStandIn() {
  const waits: ((picture: Picture | null) => void)[] = [];
  const forgotten: string[] = [];
  const at = { can: true, allowed: true, quiet: true };
  const windows: NonNullable<ConstructorParameters<typeof GameDiaries>[0]["windows"]> = {
    everyMs: 30_000,
    canTake: async () => at.can,
    allowed: () => at.allowed,
    quiet: () => at.quiet,
    ask: async () => {},
    gameIn: async (folder) =>
      folder.endsWith("copy") ? { folder: ".", run: { command: "play" }, stamp: "play" } : null,
    take: () => new Promise((done) => waits.push(done)),
    forget: async (id) => void forgotten.push(id),
    dispose: () => {},
  };
  return { windows, waits, forgotten, at };
}

function diary(
  over: Partial<TaskRecord> = {},
  windows?: ReturnType<typeof windowStandIn>["windows"],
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
  const answer = { pictures: true as boolean | undefined };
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
    ...(windows ? { windows } : {}),
    wanted: () => answer.pictures,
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
  return { diaries, pass, set, shows, photographed, heard, answer };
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

  it("opens the window of a game with no page, one at a time", async () => {
    const { windows, waits, forgotten } = windowStandIn();
    const { diaries, pass, set } = diary({}, windows);
    await put("copy/level.any", "one");
    await pass(60);
    expect(diaries.view()).toEqual([]);
    await put("copy/level.any", "two");
    await pass(60);
    expect(waits).toHaveLength(1);
    waits[0]?.(painted(70));
    await pass(60);
    expect(diaries.view()[0]?.shots).toHaveLength(1);
    // The change that came meanwhile gets its own, and the person is told it is being taken.
    expect(waits).toHaveLength(2);
    expect(diaries.view()[0]?.taking).toBe(true);
    set("closed");
    await pass(5);
    expect(forgotten).toEqual(["job"]);
    waits[1]?.(painted(90));
    await pass(5);
    expect(diaries.view()).toEqual([]);
  });

  it("opens no window while the person types, or before their Mac said yes", async () => {
    const { windows, waits, at } = windowStandIn();
    const { diaries, pass, heard } = diary({}, windows);
    await diaries.expect("job", "ferry", "any engine");
    Object.assign(at, { quiet: false, allowed: false });
    await put("copy/level.any");
    await pass(30);
    expect(heard.at(-1)?.[0]?.systemAsks).toBe(true);
    at.allowed = true;
    await pass(30);
    expect(heard.at(-1)?.[0]?.systemAsks).toBeUndefined();
    expect(waits).toHaveLength(0);
    at.quiet = true;
    await pass(5);
    expect(waits).toHaveLength(1);
  });

  it("takes nothing before the person was asked, and asks when a picture would come", async () => {
    const { diaries, pass, answer, photographed } = diary();
    answer.pictures = undefined;
    await pass(30);
    expect(diaries.view()).toEqual([]);
    await put("copy/index.html");
    await pass(60);
    expect(photographed).toEqual([]);
    expect(diaries.view()).toHaveLength(1);
    answer.pictures = true;
    await pass(5);
    expect(diaries.view()[0]?.shots).toHaveLength(1);
  });

  it("stops at once when the person turns pictures off, and keeps those it has", async () => {
    const { windows, waits, forgotten } = windowStandIn();
    const { diaries, pass, answer } = diary({}, windows);
    await put("copy/level.any", "one");
    await pass(10);
    waits[0]?.(painted(70));
    await pass(5);
    await put("copy/level.any", "two");
    await pass(40);
    expect(waits).toHaveLength(2);
    answer.pictures = false;
    diaries.wantedChanged();
    expect(forgotten).toEqual(["job"]);
    waits[1]?.(painted(90));
    await put("copy/level.any", "three");
    await pass(90);
    expect(waits).toHaveLength(2);
    expect(diaries.view()[0]?.shots).toHaveLength(1);
  });

  it("says a picture will come only when this computer can take one", async () => {
    const { windows, at } = windowStandIn();
    const { diaries } = diary({}, windows);
    at.can = false;
    await diaries.expect("job", "ferry", "my own engine");
    expect(diaries.view()).toEqual([]);
    at.can = true;
    await diaries.expect("job", "ferry", "my own engine");
    expect(diaries.view()).toHaveLength(1);
  });
});
