import { execFileSync } from "node:child_process";
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import type { RiskDeclaration, RiskDimension } from "@shared/cards";
import { RISK_DIMENSIONS } from "@shared/cards";
import type { GameCheck } from "@shared/factory/gameCheck";
import { describe, expect, it, vi } from "vitest";
import { chromePages, chromeProgram } from "../../../tests/helpers/playtestPages";
import { scratchDir } from "../../../tests/helpers/scratchDirs";
import { firstVersionTask } from "../game/firstVersion";
import { Playtests } from "../playtest/playtests";
import type { TaskRecord } from "../storage/taskRecords";
import type { OldSaveHost } from "./oldSave";
import { ReviewTrial, type TrialNote } from "./reviewTrial";

const GAME = resolve(import.meta.dirname, "../../../scripts/bench/race/jobs/save/game");
const SAVING = `import { game, loadLevel } from "./game.js";
const KEY = "lamp-hopper";
export function keep() {
  const { level, coins, lives } = game;
  localStorage.setItem(KEY, JSON.stringify({ level, coins, lives }));
}
export function resume() {
  const old = JSON.parse(localStorage.getItem(KEY) ?? "null");
  if (old) { Object.assign(game, old); loadLevel(old.level); }
}
`;

const rated = (high?: RiskDimension): RiskDeclaration =>
  Object.fromEntries(
    RISK_DIMENSIONS.map((each) => [each, { level: each === high ? "high" : "low", why: "x" }]),
  ) as RiskDeclaration;

const played = (result: "passed" | "failed" | "could-not-tell" = "passed") =>
  [{ id: "round", kind: "play", what: "A round", result }] as GameCheck["rows"];

/** Lamp Hopper, which saves where its player is, on a main branch of its own. */
function lampHopper({ saves = true } = {}) {
  const dir = scratchDir("review-trial-");
  const git = (...args: string[]) => execFileSync("git", args, { cwd: dir, encoding: "utf8" });
  const commit = () => {
    git("add", "-A");
    git("-c", "user.name=T", "-c", "user.email=t@example.invalid", "commit", "-qm", "change");
    return git("rev-parse", "HEAD").trim();
  };
  const edit = (path: string, from: string, to: string) => {
    const text = readFileSync(join(dir, path), "utf8");
    if (!text.includes(from)) throw new Error(`${path} does not hold ${from}`);
    writeFileSync(join(dir, path), text.replaceAll(from, to));
  };
  const write = (path: string, text: string) => {
    mkdirSync(dirname(join(dir, path)), { recursive: true });
    writeFileSync(join(dir, path), text);
  };
  git("init", "-q", "-b", "main");
  cpSync(GAME, dir, { recursive: true });
  if (saves) {
    write("src/progress.js", SAVING);
    edit("src/main.js", "loadLevel(0);", "loadLevel(0);\nresume();\nsetInterval(keep, 500);");
    edit(
      "src/main.js",
      'import { levels } from "./levels.js";',
      'import { levels } from "./levels.js";\nimport { keep, resume } from "./progress.js";',
    );
    // A player who has been here: a fresh game counts from something, so a loss shows.
    edit("src/game.js", "coins: 0,\n", "coins: 4,\n");
  }
  commit();
  git("switch", "-qc", "work");
  const file = join(scratchDir("review-trial-notes-"), "logs", "review-trial.jsonl");
  const note = async (
    change: () => void,
    {
      rows = played(),
      risk = rated(),
      plainJob = false,
      today = [] as RiskDimension[],
      playtests = undefined as OldSaveHost["playtests"],
      intent = null as TaskRecord["intent"],
    } = {},
  ): Promise<TrialNote> => {
    change();
    const head = commit();
    const trial = new ReviewTrial({
      file,
      projectDir: () => dir,
      baseRef: async () => "refs/heads/main",
      head: async () => head,
      playtests,
      now: () => 1,
    });
    const record = {
      id: "ab12cd34",
      repoId: "lamp",
      intent,
      delivery: { gameCheck: { head, at: 1, rows } },
    };
    const found = await trial.note({
      record: record as unknown as TaskRecord,
      head: undefined,
      risk: plainJob ? undefined : risk,
      today,
      rigor: "default" as never,
    });
    git("reset", "-q", "--hard", "main");
    if (!found) throw new Error("Nothing was noted");
    return found;
  };
  return { dir, file, edit, write, git, note, remove: (path: string) => rmSync(join(dir, path)) };
}

describe("the review rule on trial", () => {
  const at = lampHopper({ saves: false });
  const levels = () => readFileSync(join(at.dir, "src/levels.js"), "utf8");

  it.each<[string, () => void, string[]]>([
    ["another color", () => at.edit("src/main.js", "#e8744f", "#4fe874"), []],
    ["a word on the screen", () => at.edit("src/main.js", "You win!", "Well done!"), []],
    [
      "a new level at the end",
      () =>
        at.edit(
          "src/levels.js",
          "  },\n];",
          "  },\n  {\n    start: [60, 280],\n    platforms: [[0, 320, 640, 20]],\n    coins: [[99, 99]],\n    lamp: [580, 300],\n  },\n];",
        ),
      [],
    ],
    [
      "a key for jumping",
      () => at.edit("src/game.js", "keys.Space &&", "(keys.Space || keys.KeyW) &&"),
      [],
    ],
    [
      "a canvas that keeps its pen, and words about saving",
      () => {
        at.edit("src/main.js", "ctx.clearRect(0, 0, 640, 360);", "ctx.save();\n  ctx.restore();");
        at.write("NOTES.md", "Progress is saved at each checkout. See https://example.com\n");
      },
      [],
    ],
    ["progress kept", () => at.write("src/progress.js", SAVING), ["saves"]],
    [
      "a sign-in",
      () => at.write("src/player.js", "export const signIn = (password) => password;\n"),
      ["sign-in-or-keys"],
    ],
    [
      "a shop that takes money",
      () => at.write("src/shop.js", "export const pay = () => checkout('hat');\n"),
      ["payments"],
    ],
    ["a store upload", () => at.write("steam/app_build.vdf", '"appbuild" {}\n'), ["release"]],
    [
      "a score sent away",
      () => at.write("src/score.js", 'fetch("https://scores.example/add");\n'),
      ["website"],
    ],
    ["a package", () => at.write("package.json", "{}\n"), ["package"]],
    ["its own checks", () => at.write("tests/jump.js", "jump();\n"), ["own-checks"]],
    ["a file taken away", () => at.remove("README.md"), ["deleted-file"]],
    [
      "levels in another order",
      () => {
        const text = levels();
        const parts = text.match(/ {2}\{[\s\S]*?\n {2}\},\n/g) ?? [];
        at.write(
          "src/levels.js",
          text.replace(parts.join(""), [parts[1], parts[0], parts[2]].join("")),
        );
      },
      ["order"],
    ],
    [
      "a list on one line in another order",
      () =>
        at.edit(
          "src/levels.js",
          "[[225, 240], [375, 195], [525, 240]]",
          "[[375, 195], [225, 240], [525, 240]]",
        ),
      ["order"],
    ],
    ["a large change", () => at.write("src/story.js", "hello();\n".repeat(300)), ["large"]],
  ])("%s", async (_name, change, reasons) => {
    const note = await at.note(change);
    expect(note.trial).toMatchObject({ review: reasons.length > 0, reasons });
    expect(note.oldSave).toEqual({ result: "no-saves" });
  });

  it("does not see a jump made too weak while the check passed", async () => {
    // A known limit: no plain fact tells this number from a wanted one (docs/review-trial.md).
    const note = await at.note(() => at.edit("src/game.js", "JUMP = -9", "JUMP = -5"));
    expect(note.trial.review).toBe(false);
  });

  it("asks for a review when the check failed, could not tell or did not play", async () => {
    const color = () => at.edit("src/main.js", "#e8744f", "#4fe874");
    const reasons = async (rows: GameCheck["rows"]) =>
      (await at.note(color, { rows })).trial.reasons;
    expect(await reasons(played("failed"))).toEqual(["check-failed"]);
    expect(await reasons(played("could-not-tell"))).toEqual(["check-unsure", "not-played"]);
    expect(
      await reasons([{ id: "opens", kind: "look", what: "It opens", result: "passed" }]),
    ).toEqual(["not-played"]);
  });

  it("lets a helper's rating add a review and never cancel one", async () => {
    const color = () => at.edit("src/main.js", "#e8744f", "#4fe874");
    expect((await at.note(color, { risk: rated("undo") })).trial.reasons).toEqual(["rated-high"]);
    // Today's rule reviews this one; the trial says it need not.
    const blast = await at.note(color, { risk: rated("blast"), today: ["blast"] });
    expect(blast).toMatchObject({
      today: { review: true, risks: ["blast"] },
      trial: { review: false },
    });
    expect((await at.note(() => at.remove("README.md"), { plainJob: true })).rated).toBe(false);
  });

  it("names a first version's reasons and asks for no review of it", async () => {
    const { intent } = firstVersionTask({ name: "Lamp", folder: "game" });
    const note = await at.note(() => at.remove("README.md"), {
      intent: intent as unknown as TaskRecord["intent"],
    });
    expect(note).toMatchObject({
      firstVersion: true,
      trial: { review: false, reasons: ["deleted-file"] },
    });
  });

  it("writes one line for each card version, with no text of the game", async () => {
    const own = lampHopper({ saves: false });
    await own.note(() => own.write("src/score.js", 'fetch("https://scores.example/add");\n'));
    const text = readFileSync(own.file, "utf8");
    expect(text.trim().split("\n")).toHaveLength(1);
    expect(JSON.parse(text)).toMatchObject({ v: 1, task: "ab12cd34", files: 1, lines: 1 });
    expect(text).not.toContain("scores.example");
  });

  it("says review where the change cannot be read, and throws at nobody", async () => {
    const trial = new ReviewTrial({
      file: join(scratchDir("review-trial-none-"), "notes.jsonl"),
      projectDir: () => at.dir,
      baseRef: async () => "refs/heads/main",
      head: async () => "0".repeat(40),
      now: () => 1,
    });
    const record = { id: "ab12cd34" } as TaskRecord;
    const card = { record, head: undefined, risk: undefined, today: [], rigor: undefined };
    expect((await trial.note(card))?.trial).toMatchObject({
      review: true,
      reasons: ["not-played", "old-save-unsure", "unreadable"],
    });
    expect(await trial.note(card)).toBeUndefined();
  });
});

const chrome = chromeProgram();
describe.skipIf(!chrome)("an old save in the new version", () => {
  it("comes through a change of color, and shows what a change lost", async () => {
    const at = lampHopper();
    const changed = vi.fn();
    const playtests = new Playtests({
      file: join(scratchDir("review-trial-plays-"), "playtest.json"),
      pages: chromePages(chrome),
      changed,
    });
    const oldSave = async (change: () => void) => (await at.note(change, { playtests })).oldSave;
    expect(await oldSave(() => at.edit("src/main.js", "#e8744f", "#4fe874"))).toEqual({
      result: "kept",
    });
    // The old counter still comes through, laid over the new game by Object.assign, and nobody reads it.
    const renamed = () => {
      at.edit("src/game.js", "coins: 4,", "gold: 0,");
      at.edit("src/game.js", "game.coins +=", "game.gold +=");
      at.edit("src/progress.js", "level, coins, lives", "level, gold, lives");
    };
    expect(await oldSave(renamed)).toEqual({ result: "lost", why: ["lamp-hopper.coins"] });
    const neverSaves = () => at.edit("src/main.js", "setInterval(keep, 500);", "");
    expect(await oldSave(neverSaves)).toMatchObject({ result: "unsure" });
    // Nobody was asked or shown anything.
    expect(changed).not.toHaveBeenCalled();
  }, 150_000);

  it("makes way for a test someone waits for", async () => {
    const dir = lampHopper().dir;
    const playtests = new Playtests({
      file: join(scratchDir("review-trial-plays-"), "playtest.json"),
      pages: chromePages(chrome),
      changed: () => {},
    });
    const page = { folder: ".", page: "index.html" };
    const signal = new AbortController().signal;
    const visit = playtests.visitSaves({ gameDir: dir, page, game: "lamp", saves: {}, signal });
    await new Promise((resolve) => setTimeout(resolve, 1_500));
    const watched = playtests.watch({ gameDir: dir, ...page });
    expect(await visit).toBeUndefined();
    expect((await watched).result).toBe("passed");
  }, 60_000);
});
