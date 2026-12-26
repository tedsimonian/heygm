import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { GameCheck } from "@shared/factory/gameCheck";
import { GAME_MAP_FILE, type GameMap } from "@shared/factory/gameMap";
import { afterEach, describe, expect, it } from "vitest";
import type { TypedWake } from "../orchestrator/wakes";
import type { TaskRecord } from "../storage/taskRecords";
import { GameChecks } from "./gameChecks";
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
  const checksOf = (waitMs = 30_000) =>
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
