import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import type { GameCheck } from "@shared/factory/gameCheck";
import { type GameStart, newJourney } from "@shared/game/path";
import { fencedSpans } from "@shared/outsideData";
import { describe, expect, it } from "vitest";
import { scratchDir } from "../../../tests/helpers/scratchDirs";
import type { TypedWake } from "../orchestrator/wakes";
import type { QuestionTurn, QuestionUsage } from "../session/questionTurns";
import type { TaskDelivery, TaskRecord } from "../storage/taskRecords";
import { cutDiff, GameJudge, type JudgeModel, judgeModel, visionLines } from "./gameJudge";

const TASK = "ab12cd34";
const VISION = `# What it must be
- Falling never sends you far back
- The night is quiet

2. One button is enough
`;
const model = (id: string, slot: string): JudgeModel => ({ provider: "stand-in", id, slot });
const answer = (...lines: unknown[]) => JSON.stringify({ lines });
const BREAK = { line: 1, verdict: "breaks", shows: "A fall now starts the whole level again." };

type Turn = { text: string; instruction: string; named?: { id: string } };

/** A game in real Git with a vision page on main, and one task's branch in its own folder. */
function game(answers: (string | QuestionTurn)[], models = [model("judge", "medium")]) {
  const dir = scratchDir("game-judge-");
  const git = (...args: string[]) =>
    execFileSync("git", ["-C", dir, ...args], { encoding: "utf8" }).trim();
  const commit = (files: Record<string, string>) => {
    for (const [name, text] of Object.entries(files)) {
      mkdirSync(dirname(join(dir, name)), { recursive: true });
      writeFileSync(join(dir, name), text);
    }
    git("add", "-A");
    git("-c", "user.name=T", "-c", "user.email=t@example.invalid", "commit", "-qm", "change");
    return git("rev-parse", "HEAD");
  };
  git("init", "-q", "--initial-branch=main");
  const base = commit({ "game/vision.md": VISION, "fall.js": "respawn(here);\n" });
  git("checkout", "-qb", "task");
  const record = {
    id: TASK,
    repoId: "game",
    title: "Harder falls",
    model: "builder",
    intent: { goal: "", userWords: "Make falling scarier" },
    delivery: {} as TaskDelivery,
  };
  const asked: Turn[] = [];
  const paid: string[] = [];
  const wakes: TypedWake[] = [];
  const on = { judge: true, waitMs: 20_000, slowMs: 0 };
  const judge = () =>
    new GameJudge(
      {
        tasks: {
          get: () => record as unknown as TaskRecord,
          delivery: {
            recordChangeEvidence: (_id, facts) => {
              record.delivery = { ...record.delivery, ...facts };
            },
          },
        },
        projectDir: () => dir,
        baseRef: async () => "refs/heads/main",
        steer: (_id, wake) => wakes.push(wake),
        now: () => 1_000,
        waitMs: on.waitMs,
      },
      () => ({
        on: async () => on.judge,
        slotted: () => models,
        recordUsage: ({ taskId }) => void paid.push(taskId),
        turns: {
          pinState: () => "ready",
          turn: async (turn) => {
            asked.push(turn as Turn);
            await new Promise((resolve) => setTimeout(resolve, on.slowMs));
            const said = answers.shift() ?? answer();
            return typeof said === "string"
              ? { text: said, source: "", usage: {} as unknown as QuestionUsage }
              : said;
          },
        },
      }),
    );
  /** A new version that HeyGM's own check let through, or not. */
  const offer = (files: Record<string, string>, result: "passed" | "failed" = "passed") => {
    const head = commit(files);
    record.delivery.gameCheck = {
      head,
      at: 1,
      rows: [{ id: "opens", kind: "look", what: "It opens", result }],
    } satisfies GameCheck;
    return head;
  };
  return { dir, git, commit, base, record, asked, paid, wakes, on, judge, offer };
}

describe("the judge", () => {
  it("reads the change against the person's lines, on the job's own bill", async () => {
    const at = game([answer({ line: 2, verdict: "holds", shows: "No sound was added." })]);
    const head = at.offer({
      "fall.js": "respawn(start);\n",
      "package-lock.json": '{"left-pad":"1"}\n',
      ".heygm/notes.txt": "kept for the app\n",
    });
    const step = await at.judge().step(TASK, head, at.base);
    expect(step).toHaveProperty("did", expect.stringContaining("found nothing against it"));
    const [turn] = at.asked;
    expect(turn?.text).toContain("1. Falling never sends you far back");
    expect(turn?.text).toContain("Make falling scarier");
    // Whatever the helper wrote is data between marks, and the person's lines are not.
    const outside = fencedSpans(turn?.text ?? "")
      .map(({ words }) => words)
      .join("\n");
    expect(outside).toContain("+respawn(start);");
    expect(outside).toContain("M\tfall.js");
    expect(outside).toContain("opens: passed");
    // The list of files is whole; the lines nobody plays are left out.
    expect(outside).toContain("package-lock.json");
    expect(outside).not.toMatch(/left-pad|kept for the app/);
    expect(outside).not.toContain("Falling never");
    expect(at.paid).toEqual([TASK]);
    expect(at.record.delivery.gameJudgement).toMatchObject({
      head,
      answered: true,
      lines: [{ line: "The night is quiet", verdict: "holds" }],
      model: { id: "judge" },
    });
    expect(at.record.delivery.gameVersions).toMatchObject([{ head, judge: "holds" }]);
  });

  it("also reads what the person said must always stay true", async () => {
    const at = game([answer(BREAK)]);
    const journey = {
      ...newJourney({ name: "Moth" } as GameStart, "2027-01-02"),
      answers: { promises: "Nobody ever dies.\nThe night is quiet" },
    };
    const head = at.offer({
      "fall.js": "die();\n",
      "game/journey.json": JSON.stringify(journey),
    });
    expect(await at.judge().step(TASK, head, at.base)).toMatchObject({
      missing: expect.stringContaining('"Nobody ever dies."'),
    });
    // A line on both pages is asked once.
    expect(at.asked[0]?.text.match(/^\d+\. The night is quiet/gm)).toHaveLength(1);
  });

  it("sends a break back once, then goes on with what still stands", async () => {
    const at = game([answer(BREAK), answer(BREAK)]);
    const judge = at.judge();
    const first = at.offer({ "fall.js": "restart();\n" });
    expect(await judge.step(TASK, first, at.base)).toMatchObject({
      by: "helper",
      missing: expect.stringMatching(/"Falling never sends you far back" \(A fall now starts/),
    });
    // The same version again is the helper's word against the judge's, and holds nothing.
    expect(await judge.step(TASK, first, at.base)).toEqual({});
    const second = at.offer({ "fall.js": "restart(); // scary\n" });
    expect(await judge.step(TASK, second, at.base)).toHaveProperty(
      "did",
      expect.stringContaining("Breaks:"),
    );
    expect(at.asked).toHaveLength(2);
    expect(at.record.delivery.gameVersions).toMatchObject([
      { head: first, judge: "breaks", sentBack: ["judge"] },
      { head: second, judge: "breaks" },
    ]);
    expect(at.record.delivery.gameVersions?.[1]?.sentBack).toBeUndefined();
  });

  it("goes by the page as the base branch holds it, and says when the change edits it", async () => {
    const at = game([answer(BREAK)]);
    const head = at.offer({ "game/vision.md": "- Falling restarts everything\n" });
    await at.judge().step(TASK, head, at.base);
    expect(at.asked[0]?.text).toContain("Falling never sends you far back");
    expect(at.asked[0]?.text).not.toContain("Falling restarts everything");
    expect(at.record.delivery.gameJudgement?.editsVision).toBe(true);
  });

  it.each([
    ["no model", "", []],
    ["a refusal", { failed: "provider" } as QuestionTurn, undefined],
    ["words and no answer", "I would rather not say.", undefined],
    ["only made-up lines", answer({ line: 99, verdict: "breaks", shows: "x" }), undefined],
  ])("says quietly that it could not judge: %s", async (_name, said, models) => {
    const at = game([said], models);
    const head = at.offer({ "fall.js": "restart();\n" });
    expect(await at.judge().step(TASK, head, at.base)).toHaveProperty(
      "did",
      expect.stringContaining("gave no answer"),
    );
    expect(at.record.delivery.gameJudgement).toMatchObject({ answered: false, lines: [] });
    expect(at.record.delivery.gameVersions).toMatchObject([{ judge: "no-answer" }]);
    // It is not asked again about the same version.
    expect(await at.judge().step(TASK, head, at.base)).toEqual({});
  });

  it("takes a break that nothing shows for a doubt", async () => {
    const at = game([answer({ line: 1, verdict: "breaks" })]);
    const head = at.offer({ "fall.js": "restart();\n" });
    expect(await at.judge().step(TASK, head, at.base)).toHaveProperty("did");
    expect(at.record.delivery.gameJudgement?.lines[0]?.verdict).toBe("cannot-tell");
  });

  it("asks nothing where it is off, the check failed, or the game has no page", async () => {
    const off = game([]);
    off.on.judge = false;
    expect(await off.judge().step(TASK, off.offer({ "a.js": "1" }), off.base)).toEqual({});
    const failed = game([]);
    const head = failed.offer({ "a.js": "1" }, "failed");
    expect(await failed.judge().step(TASK, head, failed.base)).toEqual({});
    const none = game([]);
    none.git("checkout", "-q", "main");
    none.git("rm", "-q", "game/vision.md");
    const base = none.commit({ "a.js": "0" });
    expect(await none.judge().step(TASK, none.offer({ "a.js": "1" }), base)).toEqual({});
    expect([...off.asked, ...failed.asked, ...none.asked]).toEqual([]);
  });

  it("goes on without a helper that waited and wakes it, but waits a plain job out", async () => {
    const at = game([answer(), answer()]);
    Object.assign(at.on, { waitMs: 10, slowMs: 200 });
    const judge = at.judge();
    const head = at.offer({ "a.js": "1" });
    expect(await judge.step(TASK, head, at.base)).toMatchObject({ by: "checks" });
    expect(judge.running(TASK)).toBe(true);
    await expect.poll(() => at.wakes.length).toBe(1);
    expect(await judge.step(TASK, head, at.base)).toEqual({});
    const next = at.offer({ "a.js": "2" });
    expect(await judge.step(TASK, next, at.base, { plain: true })).toHaveProperty("did");
    expect(at.wakes).toHaveLength(1);
  });
});

describe("what the judge is given", () => {
  it("numbers the person's lines, with no headings, list marks or blank lines", () => {
    expect(visionLines(VISION)).toEqual([
      "Falling never sends you far back",
      "The night is quiet",
      "One button is enough",
    ]);
  });

  it("cuts a long file and a long line, and says how much is not shown", () => {
    const file = (name: string, text: string) => `diff --git a/${name} b/${name}\n${text}\n`;
    const cut = cutDiff(file("a.js", `+${"x".repeat(900)}`) + file("b.js", "+y\n".repeat(9_000)));
    expect(cut).toContain("…");
    expect(cut).toContain("[cut here]");
    expect(cut).toContain("b/b.js");
    expect(cut.length).toBeLessThan(8_000);
    const many = cutDiff(
      Array.from({ length: 40 }, (_, at) => file(`${at}.js`, "+z\n".repeat(3_000))).join(""),
    );
    expect(many.length).toBeLessThan(45_000);
    expect(many).toMatch(/\[\d+ more files are not shown\]$/);
  });

  it("prefers a strong model that did not build the version, then the builder's own", () => {
    const pick = (...models: JudgeModel[]) =>
      judgeModel({ turns: { pinState: () => "ready" } as never, slotted: () => models }, "builder")
        ?.id;
    expect(pick(model("builder", "medium"), model("other", "high"))).toBe("other");
    expect(pick(model("builder", "high"), model("small", "low"))).toBe("builder");
    expect(pick(model("small", "low"))).toBe("small");
    expect(pick(model("dear", "premium"))).toBeUndefined();
    expect(pick()).toBeUndefined();
  });
});
