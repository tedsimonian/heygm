import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { PlaytestView } from "@shared/playtest";
import { describe, expect, it, vi } from "vitest";
import { scratchDir } from "../../../tests/helpers/scratchDirs";
import { enginesNotChecked } from "../engines/findEngines";
import { NotTested, type StartGame } from "./game";
import { type PlaytestRequest, Playtests, type PlaytestsOptions } from "./playtests";

const plan = {
  name: "Start",
  target: "web",
  start: { folder: "." },
  seed: 1,
  steps: [{ picture: "one" }],
};

function setUp(more: Partial<PlaytestsOptions> = {}) {
  const folder = scratchDir("playtests-");
  const gameDir = join(folder, "Fox Run");
  mkdirSync(gameDir);
  writeFileSync(join(gameDir, "index.html"), "<p>game</p>");
  const start = vi.fn<StartGame>(async () => {
    throw new NotTested("stand-in: started");
  });
  const views: PlaytestView[] = [];
  const options: PlaytestsOptions = {
    file: join(folder, "kept", "playtest.json"),
    changed: (view) => views.push(view),
    start: { web: start },
    look: async () => enginesNotChecked(),
    android: async () => "no-phone",
    platform: "linux",
    ...more,
  };
  const playtests = new Playtests(options);
  const run = (request: Partial<PlaytestRequest> = {}) =>
    playtests.run({ gameDir, plan, ...request });
  const asked = () =>
    vi.waitFor(() => {
      const [ask] = playtests.view().asks;
      if (!ask) throw new Error("Nothing was asked yet.");
      return ask;
    });
  return { playtests, options, gameDir, start, views, run, asked };
}

describe("permission to play a game", () => {
  it("starts nothing before the person's yes, and asks again the next time", async () => {
    const { playtests, start, run, asked } = setUp();
    const first = run();
    const ask = await asked();
    expect(ask).toMatchObject({ game: { name: "Fox Run" }, target: "web" });
    expect(start).not.toHaveBeenCalled();
    playtests.answer(ask.id, "once");
    await first;
    expect(start).toHaveBeenCalledTimes(1);
    const second = run();
    playtests.answer((await asked()).id, "no");
    expect(await second).toMatchObject({
      result: "not-tested",
      reason: "The person said no to playing the game here.",
    });
    expect(start).toHaveBeenCalledTimes(1);
  });

  it("lets a second AI judge until the person turns it off, across restarts", async () => {
    const { playtests, options } = setUp();
    expect(await playtests.judges()).toBe(true);
    expect((await playtests.setJudge(false)).judge).toBe(false);
    expect(await new Playtests(options).judges()).toBe(false);
  });

  it("watches a page without a question, even after a no to playing, and lists no result", async () => {
    const { playtests, views, start, run, asked, gameDir } = setUp();
    const refused = run();
    playtests.answer((await asked()).id, "no");
    await refused;
    const before = playtests.view().runs.length;
    views.length = 0;
    await playtests.watch({ gameDir, folder: ".", page: "index.html" });
    expect(start).toHaveBeenCalledTimes(1);
    expect(start.mock.calls[0]?.[0].plan).toMatchObject({ animated: false, checks: [] });
    expect(views.flatMap((view) => view.asks)).toEqual([]);
    expect(playtests.view().runs).toHaveLength(before);
  });

  it("keeps an always for the project across copies and restarts, until it is taken back", async () => {
    const { playtests, options, start, run, asked } = setUp();
    const game = { id: "project-1", name: "Fox Run" };
    const first = run({ game });
    playtests.answer((await asked()).id, "always");
    await first;
    const later = new Playtests(options);
    await later.ready();
    expect(later.view().games).toEqual([game]);
    const copy = scratchDir("playtests-copy-");
    await later.run({ gameDir: copy, plan, game });
    expect(start).toHaveBeenCalledTimes(2);
    expect((await later.forget("project-1")).games).toEqual([]);
    const last = new Playtests(options);
    await last.ready();
    expect(last.view().games).toEqual([]);
  });

  it("asks before every test on the person's own screen, whatever they said before", async () => {
    const windows = vi.fn<StartGame>(async () => {
      throw new NotTested("stand-in: started");
    });
    const { playtests, run, asked } = setUp({ start: { windows }, platform: "win32" });
    const onWindows = { ...plan, target: "windows", start: { program: "index.html" } };
    for (const times of [1, 2]) {
      const running = run({ plan: onWindows });
      const ask = await asked();
      // The longest it may take is said before the yes.
      expect(ask.holdsMs).toBeGreaterThan(60_000);
      playtests.answer(ask.id, "always");
      await running;
      expect(windows).toHaveBeenCalledTimes(times);
    }
    expect(playtests.view().games).toEqual([]);
  });

  it("plays an Android game out of sight, so a yes for good holds", async () => {
    const android = vi.fn<StartGame>(async () => {
      throw new NotTested("stand-in: started");
    });
    const { playtests, run, asked } = setUp({ start: { android } });
    const start = { apk: "index.html", package: "com.studio.fox" };
    const running = run({ plan: { ...plan, target: "android", start } });
    const ask = await asked();
    expect(ask).toMatchObject({ target: "android", holdsMs: null });
    playtests.answer(ask.id, "always");
    await running;
    await run({ plan: { ...plan, target: "android", start } });
    expect(android).toHaveBeenCalledTimes(2);
  });

  it("looks for the Android emulator only with the person's yes, and never on a Mac", async () => {
    const { playtests } = setUp();
    expect(playtests.view().android).toBeNull();
    expect((await playtests.look(true)).android).toBe("no-phone");
    expect((await playtests.look(false)).android).toBeNull();
    expect((await setUp({ platform: "darwin" }).playtests.look(true)).android).toBeNull();
  });

  it("does not test when nobody answers or the test is stopped", async () => {
    const { start, run } = setUp({ answerWaitMs: 5 });
    expect((await run()).reason).toMatch(/Nobody answered/);
    const stop = new AbortController();
    stop.abort();
    expect((await run({ signal: stop.signal })).reason).toMatch(/stopped before it began/);
    expect(start).not.toHaveBeenCalled();
  });

  it("asks again when what was kept cannot be read", async () => {
    const { options } = setUp();
    mkdirSync(join(options.file, ".."), { recursive: true });
    writeFileSync(options.file, "{ broken");
    const later = new Playtests(options);
    await later.ready();
    expect(later.view()).toMatchObject({ mayLook: false, games: [] });
  });
});

describe("a run", () => {
  it("saves its report beside the game and shows it in the view", async () => {
    const { playtests, gameDir, run, asked } = setUp();
    const running = run({ withoutInput: true });
    playtests.answer((await asked()).id, "once");
    const report = await running;
    const saved = join(gameDir, ".heygm/playtests", report.id, "report.json");
    expect(JSON.parse(readFileSync(saved, "utf8"))).toEqual(report);
    expect(report).toMatchObject({ withoutInput: true, build: { path: expect.any(String) } });
    // It was meant to fail, so the person is not shown it as the game's result.
    expect(playtests.view()).toMatchObject({ playing: null, runs: [] });
    const shown = run();
    playtests.answer((await asked()).id, "once");
    const { id } = await shown;
    expect(playtests.view()).toMatchObject({ playing: null, runs: [{ id }] });
  });

  it("asks once for all the runs of one visit, whether the answer is yes or no", async () => {
    const { playtests, start, run, asked } = setUp();
    const first = run({ visit: "one" });
    playtests.answer((await asked()).id, "once");
    await first;
    await run({ visit: "one", withoutInput: true });
    expect(start).toHaveBeenCalledTimes(2);
    const refused = run({ visit: "two" });
    playtests.answer((await asked()).id, "no");
    expect(await refused).toMatchObject({ result: "not-tested" });
    expect(await run({ visit: "two" })).toMatchObject({
      result: "not-tested",
      reason: "The person said no to playing the game here.",
    });
    const next = run({ visit: "three" });
    playtests.answer((await asked()).id, "no");
    await next;
    expect(start).toHaveBeenCalledTimes(2);
  });

  it("asks again for each play of a Windows program in a visit, until the person says no", async () => {
    const start = vi.fn<StartGame>(async () => {
      throw new NotTested("stand-in: started");
    });
    const { playtests, run, asked } = setUp({ start: { windows: start }, platform: "win32" });
    const play = () =>
      run({
        visit: "one",
        plan: { ...plan, target: "windows", start: { program: "index.html" } },
      });
    const first = play();
    playtests.answer((await asked()).id, "once");
    await first;
    const second = play();
    playtests.answer((await asked()).id, "no");
    await second;
    expect(await play()).toMatchObject({
      reason: "The person said no to playing the game here.",
    });
    expect(start).toHaveBeenCalledTimes(1);
  });

  it("plays one game at a time", async () => {
    let now = 0;
    let most = 0;
    const { playtests, run, asked } = setUp({
      start: {
        web: async () => {
          most = Math.max(most, ++now);
          await new Promise((resolve) => setTimeout(resolve, 10));
          now--;
          throw new NotTested("stand-in");
        },
      },
    });
    const both = [run(), run()];
    playtests.answer((await asked()).id, "always");
    await Promise.all(both);
    expect(most).toBe(1);
  });

  it("says a build for another system was not tested, without asking", async () => {
    const { run, views } = setUp();
    const windows = { ...plan, target: "windows", start: { program: "game.exe" } };
    expect(await run({ plan: windows })).toMatchObject({
      result: "not-tested",
      reason: "A Windows game is tested on a Windows computer.",
    });
    expect(views.every((view) => view.asks.length === 0)).toBe(true);
  });

  it("refuses a plan that cannot be played and still plays the next one", async () => {
    const { run } = setUp({ answerWaitMs: 5 });
    await expect(run({ plan: { ...plan, steps: [] } })).rejects.toThrow(/cannot be played/);
    expect((await run()).result).toBe("not-tested");
  });
});

describe("looking for engines", () => {
  it("looks only after a yes, once in each run of the app", async () => {
    const look = vi.fn(async () => enginesNotChecked());
    const { playtests, options } = setUp({ look });
    await playtests.ready();
    expect(look).not.toHaveBeenCalled();
    await playtests.look(true);
    const later = new Playtests(options);
    await Promise.all([later.ready(), later.ready()]);
    expect(look).toHaveBeenCalledTimes(2);
    expect((await later.look(false)).mayLook).toBe(false);
    expect(look).toHaveBeenCalledTimes(2);
  });

  it("shows nothing found when the person said no while it looked", async () => {
    let finish = () => {};
    const looked = new Promise<void>((resolve) => {
      finish = resolve;
    });
    const look = vi.fn(async () => {
      await looked;
      return enginesNotChecked().map((engine) => ({ ...engine, state: "found" as const }));
    });
    const { playtests, options } = setUp({ look });
    const looking = playtests.look(true);
    await vi.waitFor(() => expect(look).toHaveBeenCalled());
    await playtests.look(false);
    finish();
    await looking;
    expect(playtests.view().engines).toEqual(enginesNotChecked());
    const later = new Playtests(options);
    await later.ready();
    expect(later.view().mayLook).toBe(false);
  });

  it("refuses a folder without the engine's program", async () => {
    const { playtests, gameDir } = setUp();
    await expect(playtests.place("godot", gameDir)).rejects.toThrow(/not in this folder/);
    expect(playtests.view().mayLook).toBe(false);
  });
});
