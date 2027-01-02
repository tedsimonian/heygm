import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parts, plan, provesChange } from "../scripts/contribution/prove-tests.mjs";
import { contributionProblems, raceProblems, section } from "../scripts/contribution/rules.mjs";
import { loadYamlFile } from "./helpers/releaseWorkflows";

const template = readFileSync(
  new URL("../.github/pull_request_template.md", import.meta.url),
  "utf8",
);
const table = (...rows: string[]) =>
  [
    "| Job | Runs a side | Tokens | Cost ($) | Checks passed | Blind votes |",
    "| --- | --- | --- | --- | --- | --- |",
    ...rows,
  ].join("\n");
const betterRace = table(
  "| Fix the jump | 3 | 48,000 -> 50,000 | 0.30 -> 0.31 | 30 -> 33 | 1 -> 5 |",
  "| Save progress | 3 | 47000 → 47000 | $0.29 → $0.29 | 36 → 36 | 3 → 3 |",
  "| New cat game | 3 | 75000 -> 74000 | 0.45 -> 0.44 | 20 -> 21 | 2 -> 4 |",
);

/** The template as a careful person fills it in. */
function filled({ race = "" } = {}) {
  return template
    .replace("Fixes #\n", "Fixes #12\n")
    .replace(
      /(## What and why\n)/,
      "$1\nThe wizard forgot the picked engine after a restart. Now it stays.\n",
    )
    .replace("Before:\n", "Before: the new test fails, the engine is empty\n")
    .replace("After:\n", "After: the new test passes, the engine is Godot\n")
    .replace("How to repeat it:\n", "How to repeat it: pnpm test src/core/wizard.test.ts\n")
    .replace(/\| Job[\s\S]*?\n\n/, `${race}\n\n`)
    .replaceAll("- [ ]", "- [x]");
}
const file = (filename: string, more = {}) => ({
  filename,
  status: "modified",
  changes: 10,
  ...more,
});
const codeAndTest = [file("src/core/wizard.ts"), file("src/core/wizard.test.ts")];
const acceptedIssue = { state: "open", labels: [{ name: "accepted" }] };

function problems({
  title = "fix(wizard): keep the picked engine",
  body = filled(),
  files = codeAndTest as ReturnType<typeof file>[],
  issues = [acceptedIssue] as object[],
  user = { login: "stranger", type: "User" },
} = {}) {
  return contributionProblems({
    pull: { title, body, user },
    files,
    issues,
    owner: "tedsimonian",
  }).problems.join("\n");
}

describe("the rules for a stranger's pull request", () => {
  it("passes a careful fix and refuses the untouched template", () => {
    expect(problems()).toBe("");
    const empty = problems({ body: template, issues: [] });
    for (const part of [
      "Accepted issue",
      "What and why",
      "Before",
      "After",
      "How to repeat it",
      "Promises",
    ])
      expect(empty).toContain(part);
  });

  it("needs an open issue that the owner accepted", () => {
    expect(problems({ issues: [] })).toContain("Accepted issue");
    expect(problems({ issues: [{ state: "open", labels: [{ name: "idea" }] }] })).toContain(
      "Accepted issue",
    );
    expect(problems({ issues: [{ ...acceptedIssue, state: "closed" }] })).toContain(
      "Accepted issue",
    );
    expect(problems({ issues: [{ ...acceptedIssue, pull_request: {} }] })).toContain(
      "Accepted issue",
    );
  });

  it("needs a test with a fix or a feature", () => {
    expect(problems({ files: [file("src/core/wizard.ts")] })).toContain("Add or change a test");
    expect(problems({ title: "feat: sound", files: [file("src/core/sound.ts")] })).toContain(
      "Add or change a test",
    );
    expect(problems({ title: "refactor: tidy", files: [file("src/core/wizard.ts")] })).toBe("");
  });

  it("refuses code hidden behind a docs title", () => {
    expect(problems({ title: "docs: typo", files: [file("src/core/wizard.ts")] })).toContain(
      'A "docs" change holds only text',
    );
    expect(problems({ title: "docs: typo", files: [file("docs/usage.md")] })).toBe("");
  });

  it("keeps the gate, the license and existing tests out of a stranger's hands", () => {
    for (const path of [
      ".github/workflows/checks.yml",
      "scripts/contribution/rules.mjs",
      "LICENSE",
      "AGENTS.md",
    ])
      expect(problems({ files: [...codeAndTest, file(path)] })).toContain(
        "Only the owner changes these files",
      );
    expect(
      problems({
        files: [
          ...codeAndTest,
          file("src/x.md", { status: "renamed", previous_filename: ".github/CODEOWNERS" }),
        ],
      }),
    ).toContain(".github/CODEOWNERS");
    expect(
      problems({ files: [...codeAndTest, file("src/core/a.test.ts", { status: "removed" })] }),
    ).toContain("may not delete tests");
    expect(
      problems({
        files: [
          ...codeAndTest,
          file("src/core/a.txt", { status: "renamed", previous_filename: "src/core/a.test.ts" }),
        ],
      }),
    ).toContain("may not delete tests");
  });

  it("refuses bots, large changes and untitled kinds", () => {
    expect(problems({ user: { login: "helper[bot]", type: "Bot" } })).toContain(
      "A person must open",
    );
    expect(
      problems({ files: [...codeAndTest, file("src/core/big.ts", { changes: 1001 })] }),
    ).toContain("Split it");
    expect(problems({ files: [...codeAndTest, file("pnpm-lock.yaml", { changes: 5000 })] })).toBe(
      "",
    );
    expect(problems({ title: "Fixed stuff" })).toContain("Start the title with its kind");
  });

  it("names the files the owner reads first, on the owner's pull request too", () => {
    const pull = { title: "x", body: "", user: { login: "tedsimonian", type: "User" } };
    const result = contributionProblems({
      pull,
      files: [file("package.json"), file("src/a.ts")],
      issues: [],
      owner: "tedsimonian",
    });
    expect(result).toEqual({ problems: [], firstReads: ["package.json"], own: true });
  });

  it("reads no answer out of the template's comments", () => {
    expect(section("## Proof\n<!-- Before: yes -->\n\n## Next\nBefore: no", "Proof")).toBe("");
  });
});

describe("the race for words an AI reads", () => {
  const skill = [file("resources/runbooks/game-craft/skills/game-balance/SKILL.md")];

  it("is asked for skills, guides and prompts, whatever the title says", () => {
    for (const path of [
      "resources/runbooks/game-craft/skills/game-balance/SKILL.md",
      "src/core/prompts/personWait.ts",
      ".claude/skills/new/SKILL.md",
    ])
      expect(problems({ title: "docs: words", files: [file(path)] })).toContain(
        "The race needs at least 3 different jobs",
      );
    expect(
      problems({ title: "docs: words", files: skill, body: filled({ race: betterRace }) }),
    ).toBe("");
  });

  it("passes better work at a fair cost, and equal work for less", () => {
    expect(raceProblems(betterRace)).toEqual([]);
    expect(
      raceProblems(
        table(
          ...["a", "b", "c"].map(
            (job) => `| ${job} | 3 | 100 -> 90 | 1 -> 0.9 | 10 -> 10 | 3 -> 3 |`,
          ),
        ),
      ),
    ).toEqual([]);
  });

  it.each([
    [
      "better work at a high price",
      "100 -> 120 | 1 -> 1 | 10 -> 12 | 1 -> 5",
      "at most 10% more tokens",
    ],
    [
      "better work for much more money",
      "100 -> 100 | 1 -> 2 | 10 -> 12 | 1 -> 5",
      "at most 10% more cost",
    ],
    [
      "equal work for more tokens",
      "100 -> 105 | 1 -> 1 | 10 -> 10 | 3 -> 3",
      "Equal work may not use more tokens",
    ],
    ["no change at all", "100 -> 100 | 1 -> 1 | 10 -> 10 | 3 -> 3", "nothing got better"],
    ["worse work", "100 -> 50 | 1 -> 1 | 10 -> 9 | 3 -> 3", "the result got worse"],
    [
      "work the judges like less",
      "100 -> 50 | 1 -> 0.5 | 10 -> 10 | 5 -> 1",
      "prefer the version before",
    ],
    ["words for numbers", "a lot -> less | 1 -> 1 | 10 -> 10 | 3 -> 3", "two numbers"],
  ])("refuses %s", (_name, cells, said) => {
    const rows = ["a", "b", "c"].map((job) => `| ${job} | 3 | ${cells} |`);
    expect(raceProblems(table(...rows)).join("\n")).toContain(said);
  });

  it("refuses too few runs and a repeated job", () => {
    const row = (job: string, runs: number) =>
      `| ${job} | ${runs} | 100 -> 90 | 1 -> 0.9 | 10 -> 11 | 1 -> 5 |`;
    expect(raceProblems(table(row("a", 1), row("b", 3), row("c", 3))).join()).toContain(
      "at least 3 times",
    );
    expect(raceProblems(table(row("a", 3), row("a", 3), row("c", 3))).join()).toContain(
      "same job twice",
    );
  });
});

describe("the proof that a test tests the change", () => {
  it("puts old code back and keeps the change's tests", () => {
    const diff =
      "M\tsrc/core/wizard.ts\nA\tsrc/core/new.ts\nM\tsrc/core/wizard.test.ts\nA\ttests/helpers/x.ts\nD\tsrc/core/old.test.ts\nM\tdocs/a.md";
    expect(plan(diff)).toEqual({
      tests: ["src/core/wizard.test.ts"],
      changed: ["src/core/wizard.ts"],
      added: ["src/core/new.ts"],
    });
  });

  it("wants a named test to fail for a fix, and takes missing code for a feature", () => {
    const notLoaded = {
      numFailedTests: 0,
      testResults: [{ status: "failed", assertionResults: [] }],
    };
    expect(provesChange({ numFailedTests: 1, testResults: [] }, "fix")).toBe(true);
    expect(provesChange(notLoaded, "fix")).toBe(false);
    expect(provesChange(notLoaded, "feat")).toBe(true);
    expect(provesChange({ numFailedTests: 0, testResults: [] }, "feat")).toBe(false);
  });

  it("splits a big change into parts that together hold every test once", () => {
    const tests = (count: number) =>
      Array.from({ length: count }, (_, index) => `${index}.test.ts`);
    expect(parts([])).toEqual([[]]);
    expect(parts(tests(80))).toEqual([tests(80)]);
    const split = parts(tests(859));
    expect(split).toHaveLength(11);
    expect(Math.max(...split.map((part) => part.length))).toBeLessThanOrEqual(80);
    expect(split.flat().sort()).toEqual(tests(859).sort());
  });

  it("needs every part to pass before one part's proof counts", () => {
    const { jobs } = loadYamlFile(".github/workflows/checks.yml") as {
      jobs: Record<
        string,
        { if?: string; needs?: unknown; steps: { run?: string; env?: object }[] }
      >;
    };
    expect(jobs.all?.needs).toEqual([
      "code",
      "windows",
      "saved-work-on-mac",
      "tests",
      "probes",
      "window",
      "proof",
    ]);
    expect(jobs.proof?.needs).toBe("proof-part");
    // It still runs, and refuses, when a part failed or never started.
    expect(jobs.proof?.if).toContain("always()");
    expect(jobs.proof?.steps[0]).toEqual({
      run: 'test "$RESULT" = success',
      env: { RESULT: "${{ needs.proof-part.result }}" },
    });
  });
});

describe("the GitHub jobs that meet a stranger's code", () => {
  type Workflow = {
    on: Record<string, unknown>;
    permissions: Record<string, string>;
    jobs: Record<
      string,
      {
        permissions?: object;
        steps: { uses?: string; run?: string; with?: Record<string, string> }[];
      }
    >;
  };
  const read = (name: string) => loadYamlFile(`.github/workflows/${name}.yml`) as Workflow;
  const text = (name: string) =>
    readFileSync(new URL(`../.github/workflows/${name}.yml`, import.meta.url), "utf8");

  it.each(["checks", "contribution-rules"])(
    "%s holds no secret and no write permission",
    (name) => {
      const workflow = read(name);
      expect(Object.values(workflow.permissions).every((level) => level === "read")).toBe(true);
      expect(Object.values(workflow.jobs).some((job) => job.permissions)).toBe(false);
      expect(text(name)).not.toContain("secrets.");
      // A stranger's text never becomes part of a command.
      for (const job of Object.values(workflow.jobs))
        for (const step of job.steps) expect(step.run ?? "").not.toContain("${{");
    },
  );

  it("the trusted job reads only main's copy, and the job that runs a change is not trusted", () => {
    const [checkout, ...rest] = read("contribution-rules").jobs.rules?.steps ?? [];
    expect(checkout?.with?.ref).toBe("${{ github.event.repository.default_branch }}");
    expect(rest).toHaveLength(1);
    expect(Object.keys(read("checks").on)).not.toContain("pull_request_target");
  });
});
