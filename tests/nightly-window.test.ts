import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  failed,
  judge,
  KNOWN_FILE,
  type Known,
  type Report,
  words,
} from "../scripts/nightly-window.ts";
import { loadYamlFile, root } from "./helpers/releaseWorkflows";

const report = (tests: Record<string, string>, file = "a.spec.ts"): Report => ({
  suites: [
    {
      title: file,
      specs: Object.entries(tests).map(([title, status]) => ({
        title,
        file,
        tests: [{ projectName: "desktop", status }],
      })),
    },
  ],
});
const known: Known = { "tests/e2e/a.spec.ts": ["old break"] };

describe("the night's verdict", () => {
  it("fails for a new break and names it", () => {
    const night = judge(
      new Map([["result-1", report({ works: "expected", breaks: "unexpected" })]]),
      1,
      known,
    );
    expect(failed(night)).toBe(true);
    expect(night.broken).toEqual(["tests/e2e/a.spec.ts › breaks"]);
    expect(words(night)).toContain("1 passed, 1 newly broken");
  });

  it("passes when only a listed test failed, and still names it", () => {
    const night = judge(new Map([["result-1", report({ "old break": "unexpected" })]]), 1, known);
    expect(failed(night)).toBe(false);
    expect(words(night)).toContain("### Known to be broken\n\n- tests/e2e/a.spec.ts › old break");
  });

  it("holds a listed title to its own file", () => {
    const night = judge(
      new Map([["result-1", report({ "old break": "unexpected" }, "b.spec.ts")]]),
      1,
      known,
    );
    expect(night.broken).toEqual(["tests/e2e/b.spec.ts › old break"]);
  });

  it("asks for a listed test that passed to come off, but not one that needed a second try", () => {
    const mended = judge(new Map([["result-1", report({ "old break": "expected" })]]), 1, known);
    expect(mended.mended).toEqual(["tests/e2e/a.spec.ts › old break"]);
    const unsteady = judge(new Map([["result-1", report({ "old break": "flaky" })]]), 1, known);
    expect(unsteady).toMatchObject({ mended: [], unsteady: ["tests/e2e/a.spec.ts › old break"] });
    expect(failed(unsteady)).toBe(false);
  });

  it("fails when a part left no result or stopped early", () => {
    const whole = report({ works: "expected" });
    expect(failed(judge(new Map([["result-1", whole]]), 2, known))).toBe(true);
    const early = { ...whole, errors: [{ message: "Timed out waiting 7200s\nfor the run" }] };
    expect(judge(new Map([["result-1", early]]), 1, known).cut).toEqual([
      "result-1: Timed out waiting 7200s",
    ]);
  });
});

it("counts as many parts as the workflow plays", () => {
  const { jobs } = loadYamlFile(".github/workflows/nightly-window.yml") as {
    jobs: {
      play: { strategy: { matrix: { include: { lane: string; part: number; parts: number }[] } } };
      result: { steps: { run?: string }[] };
    };
  };
  const { include } = jobs.play.strategy.matrix;
  for (const lane of ["desktop", "parallel"]) {
    const parts = include.filter((each) => each.lane === lane);
    expect(parts.map(({ part }) => part)).toEqual(parts.map((_, at) => at + 1));
    for (const { parts: count } of parts) expect(count).toBe(parts.length);
  }
  expect(jobs.result.steps.at(-1)?.run).toContain(`--parts ${include.length}`);
});

it("lists only files that exist, each with its titles", () => {
  const listed = JSON.parse(readFileSync(KNOWN_FILE, "utf8")) as Known;
  const wrong = Object.entries(listed).filter(
    ([file, titles]) => titles.length === 0 || !existsSync(join(root, file)),
  );
  expect(wrong).toEqual([]);
});
