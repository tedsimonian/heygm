import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import type { GameCheck } from "@shared/factory/gameCheck";
import { GAME_MAP_FILE, type GameMap } from "@shared/factory/gameMap";
import type { PlaytestReport, PlaytestResult } from "@shared/playtest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { chromePages, chromeProgram } from "../../../tests/helpers/playtestPages";
import { scratchDir } from "../../../tests/helpers/scratchDirs";
import { firstVersionTask } from "../game/firstVersion";
import type { TypedWake } from "../orchestrator/wakes";
import { type PlaytestRequest, Playtests } from "../playtest/playtests";
import type { TaskDelivery, TaskRecord } from "../storage/taskRecords";
import { GameChecks, type GameChecksHost } from "./gameChecks";
import { gameCheckRefusal } from "./gameCheckWords";

const TASK = "ab12cd34";
const dirs: string[] = [];
afterEach(() => {
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

/** A real game folder in Git: `game.js` holds the rule its checks read. */
function game(checks: GameMap["checks"], rule = "exports.jump = () => 1;") {
  const dir = mkdtempSync(join(tmpdir(), "game-check-"));
  dirs.push(dir);
  const git = (...args: string[]) => execFileSync("git", args, { cwd: dir, encoding: "utf8" });
  const commit = (files: Record<string, string>) => {
    for (const [name, text] of Object.entries(files)) writeFileSync(join(dir, name), text);
    git("add", "-A");
    git("-c", "user.name=T", "-c", "user.email=t@example.invalid", "commit", "-qm", "change");
    return git("rev-parse", "HEAD").trim();
  };
  git("init", "-q");
  mkdirSync(join(dir, ".heygm"));
  const map = JSON.stringify({ version: 1, checks });
  let head = commit({ "game.js": rule, [GAME_MAP_FILE]: map });
  const record = {
    id: TASK,
    repoId: "game",
    worktreeDir: dir,
    intent: null as TaskRecord["intent"],
    delivery: undefined as
      | Pick<TaskDelivery, "gameCheck" | "gameMapAsked" | "override">
      | undefined,
  };
  const wakes: TypedWake[] = [];
  const checksOf = (
    waitMs = 30_000,
    playtests?: GameChecksHost["playtests"],
    more: Pick<GameChecksHost, "isGame" | "teachesMaps"> = {},
  ) =>
    new GameChecks({
      ...more,
      tasks: {
        get: () => record as unknown as TaskRecord,
        delivery: {
          recordChangeEvidence: (_id, facts) => {
            record.delivery = { ...record.delivery, ...facts };
          },
        },
      },
      projectDir: () => dir,
      head: async () => {
        if (git("status", "--porcelain", "--untracked-files=no").trim()) throw new Error("dirty");
        return git("rev-parse", "HEAD").trim();
      },
      steer: (_id, wake) => wakes.push(wake),
      now: Date.now,
      waitMs,
      playtests,
    });
  return {
    dir,
    record,
    wakes,
    checksOf,
    head: () => head,
    commit: (files: Record<string, string>) => {
      head = commit(files);
      return head;
    },
    refusal: () => gameCheckRefusal(record as unknown as TaskRecord, head, "crewmate"),
    results: () =>
      Object.fromEntries((record.delivery?.gameCheck?.rows ?? []).map((r) => [r.id, r.result])),
  };
}

const JUMPS = `node -e "process.exit(require('./game.js').jump() === 1 ? 0 : 1)"`;
const rules = { id: "jump", kind: "rules", what: "The hero jumps one block", run: JUMPS } as const;
const play = { id: "round", kind: "play", what: "A round", run: `node -e "0"` } as const;

describe("HeyGM's own check of a game", () => {
  it("runs the checks cheapest first, keeps them on that commit, and lets the merge go on", async () => {
    const at = game([play, rules]);
    const step = await at.checksOf().step(TASK, at.head());
    expect(step).toHaveProperty("did", expect.stringContaining("jump: passed. round: passed."));
    expect(at.record.delivery?.gameCheck?.rows.map((row) => row.id)).toEqual(["jump", "round"]);
    expect(at.refusal()).toBeUndefined();
  });

  it("holds the merge on a failure with what the check printed, and skips the dearer checks", async () => {
    const at = game([
      { ...rules, run: `node -e "console.error('the hero stayed on the ground');process.exit(1)"` },
      play,
    ]);
    const step = await at.checksOf().step(TASK, at.head());
    expect(step).toMatchObject({
      by: "crewmate",
      missing: expect.stringContaining("the hero stayed on the ground"),
    });
    expect(at.results()).toEqual({ jump: "failed", round: "not-tested" });
    expect(at.refusal()).toContain("Soft hold game-check");
  });

  it("holds a later commit until it is checked itself", async () => {
    const at = game([rules, play]);
    const checks = at.checksOf();
    await checks.step(TASK, at.head());
    at.commit({ "game.js": "exports.jump = () => 0;" });
    expect(at.refusal()).toContain("has not checked the game at this version");
    expect(await checks.step(TASK, at.head())).toHaveProperty("missing");
    at.commit({ "game.js": "exports.jump = () => 1; // fixed" });
    expect(await checks.step(TASK, at.head())).toHaveProperty("did");
  });

  it("never counts as a pass a check that also passes on the broken game", async () => {
    const at = game([
      { ...rules, mustFail: `node -e "0"` },
      { ...play, mustFail: `node -e "process.exit(1)"` },
    ]);
    await at.checksOf().step(TASK, at.head());
    expect(at.results()).toEqual({ jump: "could-not-tell", round: "passed" });
  });

  it("says not tested for a missing program, another system, and a game nobody plays", async () => {
    const other = process.platform === "win32" ? "linux" : "windows";
    const at = game([
      { ...rules, run: "no-such-engine-here --test" },
      { ...rules, id: "export", os: [other] },
    ]);
    const step = await at.checksOf().step(TASK, at.head());
    expect(step).toHaveProperty("did");
    expect(at.results()).toEqual({
      jump: "not-tested",
      export: "not-tested",
      "nobody-played": "not-tested",
    });
  });

  it("proves nothing when a check fails and then passes on the same version", async () => {
    const at = game([
      {
        ...rules,
        run: `node -e "const f=require('fs');if(!f.existsSync('ran')){f.writeFileSync('ran','');process.exit(1)}"`,
      },
      play,
    ]);
    const checks = at.checksOf();
    await checks.step(TASK, at.head());
    expect(at.results().jump).toBe("failed");
    await checks.step(TASK, at.head());
    expect(at.results().jump).toBe("could-not-tell");
  });

  it("throws the result away when the checks changed the game's own files", async () => {
    const at = game([
      { ...rules, run: `node -e "require('fs').writeFileSync('game.js','changed')"` },
    ]);
    expect(await at.checksOf().step(TASK, at.head())).toMatchObject({
      by: "crewmate",
      missing: expect.stringContaining("files changed while HeyGM checked it"),
    });
    expect(at.record.delivery?.gameCheck).toBeUndefined();
  });

  it("goes on without a crewmate that waited, and wakes it once with the result", async () => {
    const at = game([{ ...rules, run: `node -e "setTimeout(()=>{},400)"` }, play]);
    const checks = at.checksOf(10);
    expect(await checks.step(TASK, at.head())).toMatchObject({ by: "checks" });
    expect(checks.running(TASK)).toBe(true);
    await expect.poll(() => at.wakes.length, { timeout: 10_000 }).toBe(1);
    expect(at.wakes[0]).toMatchObject({ facts: { kind: "job-exit", exitCode: 0 } });
    expect(checks.running(TASK)).toBe(false);
    expect(await checks.step(TASK, at.head())).toEqual({});
  });

  it("stops the programs it started, and records and says nothing", async () => {
    const at = game([{ ...rules, run: `node -e "setTimeout(()=>{},60000)"` }]);
    const checks = at.checksOf(10);
    await checks.step(TASK, at.head());
    checks.stop(TASK);
    await expect.poll(() => checks.running(TASK), { timeout: 10_000 }).toBe(false);
    expect(at.wakes).toEqual([]);
    expect(at.record.delivery?.gameCheck).toBeUndefined();
  });

  it("asks for the map back when the change lost it, and names what is wrong in a bad one", async () => {
    const at = game([rules]);
    at.commit({
      [GAME_MAP_FILE]: JSON.stringify({ version: 1, checks: [{ ...rules, kind: "fun" }] }),
    });
    expect(await at.checksOf().step(TASK, at.head())).toMatchObject({
      missing: expect.stringContaining("kind"),
    });
    execFileSync("git", ["rm", "-q", "--cached", GAME_MAP_FILE], { cwd: at.dir });
    at.commit({ ".gitignore": ".heygm" });
    expect(await at.checksOf().step(TASK, at.head())).toMatchObject({
      missing: expect.stringContaining("has no .heygm/game-map.json"),
    });
  });

  it("leaves a project with no map alone", async () => {
    const at = game([rules]);
    rmSync(join(at.dir, ".heygm"), { recursive: true });
    expect(await at.checksOf().applies(TASK)).toBe(false);
    expect(await at.checksOf().step(TASK, at.head())).toEqual({});
  });
});

const PLAN = "play/first-round.json";
const planned = {
  id: "first-round",
  kind: "play",
  what: "The basket follows the keys",
  plan: PLAN,
} as const;

/** A playtester that answers each play in turn, first with the keys and then without. */
function playsAs(...results: PlaytestResult[]) {
  const asked: PlaytestRequest[] = [];
  const run = async (request: PlaytestRequest) => {
    asked.push(request);
    const result = results[asked.length - 1] ?? "not-tested";
    return {
      id: `run-${asked.length}`,
      result,
      reason: `it was ${result}`,
      checks: [{ id: "moves-left", result, detail: "the basket moved 0 px left" }],
      pictures: ["start.png"],
    } as PlaytestReport;
  };
  // A map's plans are played, never only watched.
  const watch = () => Promise.reject(new Error("only watched"));
  return { asked, run, watch };
}

describe("a play plan", () => {
  const withPlan = (text = "{}") => {
    const at = game([planned]);
    mkdirSync(join(at.dir, "play"));
    at.commit({ [PLAN]: text });
    return at;
  };

  it("passes when the keys make the difference, for one yes per project", async () => {
    const at = withPlan('{ "name": "Catch" }');
    const plays = playsAs("passed", "failed");
    expect(await at.checksOf(30_000, plays).step(TASK, at.head())).toHaveProperty("did");
    expect(at.results()).toEqual({ "first-round": "passed" });
    expect(plays.asked).toMatchObject([
      { gameDir: at.dir, plan: { name: "Catch" }, game: { id: "game" }, withoutInput: false },
      { withoutInput: true },
    ]);
  });

  it("is no proof when it passes with no keys pressed", async () => {
    const at = withPlan();
    await at.checksOf(30_000, playsAs("passed", "passed")).step(TASK, at.head());
    expect(at.results()).toEqual({ "first-round": "could-not-tell" });
  });

  it("holds a failed play with its reason and where the pictures are", async () => {
    const at = withPlan();
    const plays = playsAs("failed");
    const step = await at.checksOf(30_000, plays).step(TASK, at.head());
    expect(step).toMatchObject({
      missing: expect.stringMatching(
        /\.heygm\/playtests\/run-1\.\nmoves-left: the basket moved 0 px/,
      ),
    });
    expect(plays.asked).toHaveLength(1);
  });

  it("holds nothing when the person says no to playing", async () => {
    const at = withPlan();
    await at.checksOf(30_000, playsAs("not-tested")).step(TASK, at.head());
    expect(at.results()).toEqual({ "first-round": "not-tested" });
    expect(at.refusal()).toBeUndefined();
  });

  it("fails a plan that is missing or not JSON, naming the file", async () => {
    const bad = withPlan("not a plan");
    expect(await bad.checksOf(30_000, playsAs()).step(TASK, bad.head())).toMatchObject({
      missing: expect.stringContaining(`${PLAN} is not JSON`),
    });
    const missing = game([planned]);
    expect(await missing.checksOf(30_000, playsAs()).step(TASK, missing.head())).toMatchObject({
      missing: expect.stringContaining(`This version has no ${PLAN}`),
    });
  });

  it("refuses a check with both a command and a plan, or a plan outside the game", async () => {
    for (const check of [
      { ...planned, run: "true" },
      { ...planned, plan: "../other/plan.json" },
      { ...planned, kind: "rules" as const },
    ]) {
      const at = game([check]);
      expect(await at.checksOf().step(TASK, at.head())).toMatchObject({
        missing: expect.stringContaining(GAME_MAP_FILE),
      });
    }
  });

  const chrome = chromeProgram();
  it.skipIf(!chrome)(
    "plays a real web game, and catches it when it stops hearing the keys",
    async () => {
      const at = game([planned]);
      const fixture = resolve(import.meta.dirname, "../../../tests/fixtures/playtest/web");
      cpSync(fixture, join(at.dir, "web"), { recursive: true });
      mkdirSync(join(at.dir, "play"));
      const plan = {
        name: "Catch",
        target: "web",
        start: { folder: "web" },
        seed: 7,
        screen: { width: 640, height: 360 },
        steps: [
          { forMs: 300, picture: "start" },
          { key: "ArrowLeft", forMs: 700, picture: "left" },
          { key: "ArrowRight", forMs: 700 },
          { forMs: 3_000 },
        ],
        checks: [
          {
            kind: "moves",
            id: "moves-left",
            before: "start",
            after: "left",
            color: [0, 255, 0],
            direction: "left",
            atLeastPx: 40,
          },
        ],
        limits: { firstPictureMs: 30_000, minFps: 10, frozenMs: 1_500 },
      };
      at.commit({ [PLAN]: JSON.stringify(plan) });
      const playtests = new Playtests({
        file: join(scratchDir("heygm-game-plan-"), "playtest.json"),
        pages: chromePages(chrome),
        changed: (view) => {
          const ask = view.asks[0];
          if (ask) queueMicrotask(() => playtests.answer(ask.id, "always"));
        },
      });
      const checks = at.checksOf(80_000, playtests);
      expect(await checks.step(TASK, at.head())).toHaveProperty("did");
      expect(at.results()).toEqual({ "first-round": "passed" });

      at.commit({
        "web/index.html":
          '<script>globalThis.FAULT = "deaf";</script><canvas id="c" width="640" height="360"></canvas><script src="game.js"></script>',
      });
      const { missing } = (await checks.step(TASK, at.head())) as { missing: string };
      expect(missing).toContain("moves-left");
      const folder = /\.heygm\/playtests\/[\w-]+/.exec(missing)?.[0] ?? "";
      expect(existsSync(join(at.dir, folder, "left.png"))).toBe(true);
      // The person's yes covers the next copy too, and no key-less run reads as a result.
      expect(playtests.view()).toMatchObject({
        games: [{ id: "game" }],
        runs: [{ result: "failed" }, { result: "passed" }],
      });
    },
    90_000,
  );
});

/** A game's own folder with no map: whatever `files` holds, and HeyGM told that it is a game. */
function plainGame(files: Record<string, string>) {
  const at = game([rules]);
  execFileSync("git", ["rm", "-qr", ".heygm"], { cwd: at.dir });
  at.commit(files);
  return at;
}

const PAGE = { "index.html": "<h1>Moth Post</h1>" };
const IS_GAME = { isGame: async () => true };

/** A playtester that watches every page and answers this. */
function watches(checks: PlaytestReport["checks"], more: Partial<PlaytestReport> = {}) {
  const seen: Parameters<Playtests["watch"]>[0][] = [];
  return {
    seen,
    run: () => Promise.reject(new Error("asked the person")),
    watch: async (request: (typeof seen)[number]) => {
      seen.push(request);
      return {
        id: "run-1",
        reason: "",
        checks,
        pictures: ["open.png"],
        machine: { system: "", drawnBy: "", graphicsCard: false },
        ...more,
      } as PlaytestReport;
    },
  };
}
const saw = (...odd: [string, PlaytestResult, string?][]): PlaytestReport["checks"] => {
  const usual = [
    "first-picture",
    "stays-open",
    "steps-done",
    "not-blank",
    "clean-log",
    "own-files",
  ];
  const all = new Map(
    usual.map((id) => [id, { id, result: "passed" as PlaytestResult, detail: id }]),
  );
  for (const [id, result, detail = id] of odd) all.set(id, { id, result, detail });
  return [...all.values()];
};

describe("a game with no map", () => {
  it("is opened by HeyGM itself, with no question and no tokens, and goes on", async () => {
    const at = plainGame(PAGE);
    const plays = watches(saw());
    const step = await at.checksOf(30_000, plays, IS_GAME).step(TASK, at.head(), { plain: true });
    expect(step).toHaveProperty("did", expect.stringContaining("opens: passed."));
    expect(plays.seen).toMatchObject([{ gameDir: at.dir, folder: ".", page: "index.html" }]);
    expect(at.record.delivery?.gameCheck?.basic).toBe("ran");
    expect(new Set(Object.values(at.results()))).toEqual(new Set(["passed"]));
  });

  it.each([
    ["clean-log", "failed", "clean-log", "failed"],
    ["no-freeze", "failed", "answers", "failed"],
    ["not-blank", "failed", "shows", "failed"],
    ["stays-open", "failed", "opens", "failed"],
    ["own-files", "could-not-tell", "own-files", "could-not-tell"],
  ] as const)("reads %s %s as %s %s", async (id, result, row, answer) => {
    const at = plainGame(PAGE);
    const step = await at
      .checksOf(30_000, watches(saw([id, result, "what it saw"])), IS_GAME)
      .step(TASK, at.head(), { plain: true });
    expect(at.results()[row]).toBe(answer);
    const { missing = "", did = "" } = step as { missing?: string; did?: string };
    expect(missing || did).toContain("what it saw");
    // Only a failure goes back, with the soft hold every failed check has.
    expect(Boolean(missing)).toBe(answer === "failed");
    expect(Boolean(at.refusal())).toBe(answer === "failed");
    if (missing) expect(missing).toMatch(/\.heygm\/playtests\/run-1[\s\S]*Soft hold game-check/);
  });

  it("never blames the game for what the hidden page keeps from it", async () => {
    const at = plainGame(PAGE);
    const broken = saw(["clean-log", "failed", "Uncaught error: THREE is not defined"]);
    const from = (outside: string[]) =>
      at.checksOf(30_000, watches(broken, { outside }), IS_GAME).step(TASK, at.head(), {
        plain: true,
      });
    await from(["https://cdn.example"]);
    expect(at.results()["clean-log"]).toBe("could-not-tell");
    at.commit({ "index.html": "<h1>Letters</h1>" });
    // Letters from outside break nothing, so the error is the game's own.
    await from(["https://fonts.googleapis.com"]);
    expect(at.results()["clean-log"]).toBe("failed");
  });

  it.each([
    ["an engine's files", { "project.godot": "" }],
    ["a page a build made", { "package.json": "{}", ".gitignore": "dist" }],
  ])("says not checked for %s, and holds nothing", async (_name, files) => {
    const at = plainGame(files as Record<string, string>);
    mkdirSync(join(at.dir, "dist"));
    writeFileSync(join(at.dir, "dist/index.html"), "old");
    if (!(".gitignore" in files)) rmSync(join(at.dir, "dist"), { recursive: true });
    const plays = watches(saw());
    const step = await at.checksOf(30_000, plays, IS_GAME).step(TASK, at.head(), { plain: true });
    expect(step).toHaveProperty("did", expect.stringContaining("opens: not tested"));
    expect(plays.seen).toEqual([]);
    expect(at.record.delivery?.gameCheck?.basic).toBe("no-page");
    expect(at.refusal()).toBeUndefined();
  });

  it("tells a helper once to add a map, and goes on at the next call", async () => {
    const at = plainGame(PAGE);
    const checks = at.checksOf(30_000, watches(saw()), IS_GAME);
    expect(await checks.step(TASK, at.head())).toMatchObject({
      by: "crewmate",
      missing: expect.stringContaining("game-map skill"),
    });
    expect(await checks.step(TASK, at.head())).toEqual({});
    at.commit({ "index.html": "<h1>Next</h1>" });
    expect(await checks.step(TASK, at.head())).toHaveProperty("did");
  });

  it("asks nothing of the first version, of a helper without the skill, or past the person's words", async () => {
    const asks = async (at: ReturnType<typeof plainGame>, teaches = true) =>
      at
        .checksOf(30_000, watches(saw()), { ...IS_GAME, teachesMaps: () => teaches })
        .step(TASK, at.head());
    const first = plainGame(PAGE);
    first.record.intent = firstVersionTask({ name: "Moth", folder: "game" })
      .intent as TaskRecord["intent"];
    expect(await asks(first)).toHaveProperty("did");
    expect(await asks(plainGame(PAGE), false)).toHaveProperty("did");
    const told = plainGame(PAGE);
    told.record.delivery = {
      override: { words: "Ship it.", holds: ["game-check"], until: "task", at: 1 },
    } as typeof told.record.delivery;
    expect(await asks(told)).toEqual({});
    expect(told.record.delivery?.gameMapAsked).toBeUndefined();
  });

  it("waits a plain job's check out, whose helper hears nothing of it", async () => {
    const at = plainGame(PAGE);
    const plays = watches(saw());
    const slow = {
      ...plays,
      watch: async (request: Parameters<Playtests["watch"]>[0]) => {
        await new Promise((resolve) => setTimeout(resolve, 200));
        return plays.watch(request);
      },
    };
    expect(
      await at.checksOf(10, slow, IS_GAME).step(TASK, at.head(), { plain: true }),
    ).toHaveProperty("did");
    expect(at.wakes).toEqual([]);
  });

  it("leaves a project that is no game alone", async () => {
    const at = plainGame(PAGE);
    const checks = at.checksOf(30_000, watches(saw()), { isGame: async () => false });
    expect(await checks.applies(TASK)).toBe(false);
    expect(await checks.step(TASK, at.head())).toEqual({});
  });

  const chrome = chromeProgram();
  it.skipIf(!chrome)(
    "opens a real web game, and catches it broken, frozen, blank and closed off",
    async () => {
      const at = plainGame({});
      const fixture = resolve(import.meta.dirname, "../../../tests/fixtures/playtest/web");
      cpSync(fixture, join(at.dir, "game"), { recursive: true });
      const page = (fault: string) => ({
        "game/index.html": `<script>globalThis.FAULT = "${fault}";</script><canvas id="c" width="640" height="360"></canvas><script src="game.js"></script>`,
      });
      const asked = vi.fn();
      const playtests = new Playtests({
        file: join(scratchDir("heygm-game-basic-"), "playtest.json"),
        pages: chromePages(chrome),
        changed: (view) => {
          if (view.asks.length > 0) asked();
        },
      });
      const checks = at.checksOf(80_000, playtests, IS_GAME);
      const seen = async (fault: string) => {
        at.commit(page(fault));
        await checks.step(TASK, at.head(), { plain: true });
        return Object.entries(at.results()).filter(([, result]) => result !== "passed");
      };
      expect(await seen("")).toEqual([]);
      expect(await seen("throw")).toEqual([["clean-log", "failed"]]);
      expect(await seen("outside")).toEqual([["own-files", "could-not-tell"]]);
      expect(Object.fromEntries(await seen("freeze"))).toMatchObject({ answers: "failed" });
      expect(Object.fromEntries(await seen("blank"))).toMatchObject({ opens: "failed" });
      // Nobody was asked, and the list of the person's own tests stays theirs.
      expect(asked).not.toHaveBeenCalled();
      expect(playtests.view().runs).toEqual([]);
    },
    120_000,
  );
});
