import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import type { GameCheck } from "@shared/factory/gameCheck";
import { GAME_MAP_FILE, type GameMap } from "@shared/factory/gameMap";
import type { PlaytestReport, PlaytestResult } from "@shared/playtest";
import { afterEach, describe, expect, it } from "vitest";
import { chromePages, chromeProgram } from "../../../tests/helpers/playtestPages";
import { scratchDir } from "../../../tests/helpers/scratchDirs";
import type { TypedWake } from "../orchestrator/wakes";
import { type PlaytestRequest, Playtests } from "../playtest/playtests";
import type { TaskRecord } from "../storage/taskRecords";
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
    delivery: undefined as { gameCheck?: GameCheck } | undefined,
  };
  const wakes: TypedWake[] = [];
  const checksOf = (waitMs = 30_000, playtests?: GameChecksHost["playtests"]) =>
    new GameChecks({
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
  return { asked, run };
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
