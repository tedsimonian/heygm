import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { ANDROID_PARTS } from "../scripts/android-test-plan.ts";
import { PHONE_PARTS } from "../scripts/phone-test-plan.ts";
import {
  githubScript,
  loadYamlFile,
  read,
  workflowString,
  workflowValue,
} from "./helpers/releaseWorkflows";
import { scratchDir } from "./helpers/scratchDirs";
import { pickFrom, seededRandom } from "./helpers/seededRandom";

/**
 * An earlier task (the person's direction A, "the workflow files cancel the older
 * run themselves"): a newer request of the same check, on the same task branch
 * and with the same selection, cancels the older run - verify.yml's through
 * the workflow's own group, and journeys.yml's, phone.yml's and android.yml's
 * through their first job, which names the request by a hash.
 * Main, a rerun and every call are never replaced. The requests below are real
 * runs, their inputs read from each run's request job log.
 */
type Concurrency = { group: string; "cancel-in-progress": string | boolean };
const concurrency = (path: string) =>
  (loadYamlFile(path) as { concurrency: Concurrency }).concurrency;

type Run = {
  workflow: string;
  ref: string;
  run_id: string;
  run_attempt?: string;
  inputs: Record<string, unknown>;
};
const reading = (run: Run) => ({
  github: {
    workflow: run.workflow,
    ref: run.ref,
    run_id: run.run_id,
    run_attempt: run.run_attempt ?? "1",
  },
  inputs: run.inputs,
});

/**
 * GitHub failed run 42980703839 at creation, with no job, for a 400-character group
 * and started run 42980783026 for a 399-character one.
 */
const refused = 400;

type Step = {
  id?: string;
  name?: string;
  uses?: string;
  env?: Record<string, string>;
  with?: Record<string, unknown>;
};
type Job = { if?: string; concurrency?: string | { group?: string }; steps?: Step[] };
type Input = { type: string; default?: unknown; options?: string[] };
type Workflow = {
  concurrency?: { group?: string };
  on: { workflow_dispatch: { inputs: Record<string, Input> } };
  jobs: Record<string, Job>;
};
// Read once per file: the property test below reads each workflow and the action thousands of times.
const parsed = new Map<string, Record<string, unknown>>();
const yaml = (path: string) => {
  if (!parsed.has(path)) parsed.set(path, loadYamlFile(path));
  return parsed.get(path) as Record<string, unknown>;
};
const workflow = (file: string) => yaml(`.github/upstream-workflows/${file}`) as Workflow;

/** A request's inputs as GitHub reads a dispatch: each input with a default filled in, one without left out. */
const dispatched = (file: string, sent: Record<string, unknown>) => ({
  ...Object.fromEntries(
    Object.entries(workflow(file).on.workflow_dispatch.inputs)
      .filter(([, input]) => input.default !== undefined)
      .map(([name, input]) => [name, input.default]),
  ),
  ...sent,
});

/** Every concurrency group a run of the workflow names, the run's own and each job's, as GitHub reads them. */
const groupsOf = (file: string, run: Run) => {
  const { concurrency: own, jobs } = workflow(file);
  return [own, ...Object.values(jobs).map((job) => job.concurrency)]
    .map((group) => (typeof group === "string" ? group : group?.group))
    .filter((group): group is string => Boolean(group))
    .map((group) =>
      workflowString(group, { ...reading(run), matrix: { key: "job-1", number: 1 }, needs: {} }),
    );
};

/**
 * The shared step that replaces an older request (.github/actions/replace-older-request): each
 * workflow's replace-older-request job passes it the check's name, the request's inputs and the
 * inputs that never change what the request checks.
 */
const ACTION = "./.github/actions/replace-older-request";
const action = () =>
  yaml(".github/actions/replace-older-request/action.yml") as {
    inputs: Record<string, { default?: string }>;
    runs: { steps: Step[] };
  };
const actionStep = (find: (step: Step) => boolean) => {
  const found = action().runs.steps.find(find);
  if (!found) throw new Error(`${ACTION} lacks a step`);
  return found;
};
const replacing = (file: string) => {
  const job = workflow(file).jobs["replace-older-request"];
  if (!job) throw new Error(`${file} has no replace-older-request job`);
  return job;
};
/** Whether this run's replace-older-request job runs, by its condition. */
const replaces = (file: string) => (run: Run) =>
  workflowValue(String(replacing(file).if), reading(run));

/** The action's inputs as the workflow's job passes them for this run, its defaults filled in. */
const actionInputs = (file: string, run: Run) => {
  const use = replacing(file).steps?.find((step) => step.uses === ACTION);
  if (!use) throw new Error(`${file}'s replace-older-request job does not use ${ACTION}`);
  return Object.fromEntries(
    Object.entries(action().inputs).map(([name, input]) => {
      const passed = use.with?.[name];
      return [
        name,
        passed === undefined ? (input.default ?? "") : workflowString(String(passed), reading(run)),
      ];
    }),
  );
};

let markFolder: string | undefined;
/** The mark step as the runner runs it: its env evaluated, its script with GitHub's helpers. */
const markOf = async (file: string, run: Run) => {
  const marking = actionStep((candidate) => candidate.id === "mark");
  const inputs = actionInputs(file, run);
  const env = Object.fromEntries(
    Object.entries(marking.env ?? {}).map(([name, value]) => [
      name,
      // A local action's folder, from which the mark step loads request-mark.mjs.
      workflowString(value, { inputs, github: { action_path: join(process.cwd(), ACTION) } }),
    ]),
  );
  markFolder ??= scratchDir("replace-older-request-mark-");
  const outputs: Record<string, string> = {};
  await githubScript(String(marking.with?.script), ["core", "context", "process", "require"])(
    {
      setOutput: (name: string, value: unknown) => (outputs[name] = String(value)),
      info: () => undefined,
    },
    { ref: run.ref },
    { env: { ...env, RUNNER_TEMP: markFolder } },
    createRequire(import.meta.url),
  );
  const saved = JSON.parse(readFileSync(join(markFolder, `${inputs.check}-request.json`), "utf8"));
  return { name: outputs.name ?? "", saved };
};

describe("phone.yml's request replacement", () => {
  const FILE = "phone.yml";
  const request = (sent: Record<string, unknown>) => dispatched(FILE, sent);
  // PR #1324: 42692536816 at the older version, then 42698344711 after a push
  // that changed only the test the iPad failed in. Their reasons differ.
  const older: Run = {
    workflow: "phone",
    ref: "refs/heads/heygm/task-10a3f943",
    run_id: "42692536816",
    inputs: request({
      affected: true,
      task: "HGM-3110",
      reason: "Brought up to date with main, whose card thread change overlaps PhoneCards.swift",
    }),
  };
  const newer: Run = {
    ...older,
    run_id: "42698344711",
    inputs: request({
      affected: true,
      task: "HGM-3110",
      reason: "The cards journey now waits for the card's slider after the swipe back",
    }),
  };

  it("lets the next same-selection request on a task branch replace the older run", async () => {
    expect(replaces(FILE)(newer)).toBe(true);
    expect((await markOf(FILE, newer)).name).toBe((await markOf(FILE, older)).name);
  });

  it("lets a request with base main replace one with base origin/main", async () => {
    // Runs 1872 and 1896 of Dec 23, 2026, whose first jobs' logs record these inputs: the older
    // one's 14 jobs stayed in line after the newer one asked for the same parts.
    const line: Run = {
      workflow: "phone",
      ref: "refs/heads/heygm/app-change-cards-read-nearly-full-screen-on-the-a072",
      run_id: "51455973511",
      inputs: request({ affected: true, base: "origin/main" }),
    };
    const again: Run = {
      ...line,
      run_id: "51470666221",
      inputs: request({ affected: true, base: "main" }),
    };
    const mark = (await markOf(FILE, line)).name;
    expect((await markOf(FILE, again)).name).toBe(mark);
    const stacked = request({ affected: true, base: "origin/heygm-batch/1310" });
    expect((await markOf(FILE, { ...again, inputs: stacked })).name).not.toBe(mark);
  });

  it("runs a request of another selection beside the older one", async () => {
    // An earlier task's three requests on one branch at one version: an iPad-only
    // replacement proof and a one-part diagnostic beside the full request.
    const branch = { workflow: "phone", ref: "refs/heads/heygm/task-7071f277" };
    const runs: Run[] = [
      { ...branch, run_id: "42557363881", inputs: request({ affected: true, device: "ipad" }) },
      { ...branch, run_id: "42557369568", inputs: request({ parts: "address", device: "ipad" }) },
      { ...branch, run_id: "42557371746", inputs: request({ affected: true }) },
    ];
    const marks = await Promise.all(runs.map(async (run) => (await markOf(FILE, run)).name));
    expect(new Set(marks).size).toBe(3);
    // Another task's branch never shares PR #1324's mark.
    expect((await markOf(FILE, { ...older, ref: branch.ref })).name).not.toBe(
      (await markOf(FILE, older)).name,
    );
  });

  it("never replaces a request on main, a rerun or the phone release's calls, and no group joins two runs", () => {
    const main: Run = { ...older, ref: "refs/heads/main", inputs: request({}) };
    // A rerun keeps its run's inputs and ref.
    const rerun = { ...older, run_attempt: "2" };
    // The phone release is itself a manual run that calls this workflow,
    // so github.workflow names the caller.
    const call = (ref: string): Run => ({
      workflow: "ios-release",
      ref,
      run_id: "42700000000",
      inputs: { trigger: "Requested TestFlight", source_commit: "c".repeat(40), release: true },
    });
    for (const run of [main, rerun, call("refs/heads/main"), call(older.ref)])
      expect(replaces(FILE)(run), JSON.stringify(run)).toBe(false);
    // Two runs of the same inputs hold no concurrency group in common, so neither cancels the other.
    for (const [one, other] of [
      [main, { ...main, run_id: "42698344711" }],
      [rerun, newer],
      [rerun, { ...rerun, run_attempt: "3" }],
      [call("refs/heads/main"), { ...call("refs/heads/main"), run_id: "42700000001" }],
    ] as [Run, Run][]) {
      const shared = groupsOf(FILE, one).filter((group) => groupsOf(FILE, other).includes(group));
      expect(shared).toEqual([]);
    }
  });

  /**
   * GitHub failed run 49831634718 at creation, in two seconds with no job: its group named fifteen
   * iPad parts on a branch of 52 characters, 417 characters in all. The same request on main's
   * version failed the same way (run 49833465327). Its two halves, runs 49832053738 and 49832061098,
   * started, and their request job logs record the parts.
   */
  const fifteen: Run = {
    workflow: "phone",
    ref: "refs/heads/heygm/a-pasted-picture-can-land-inside-the-iphone-22c2",
    run_id: "49831634718",
    inputs: request({
      device: "ipad",
      parts:
        "join-read cards-swipe cards-secret-bring panels cards-files task-files address project-filter keyboard-pinned keyboard-scrolling settings-pages sample move-reach talk-tasks talk-compose",
    }),
  };

  it("starts a request naming fifteen iPad parts, which a group named for them failed", async () => {
    expect(groupsOf(FILE, fifteen).filter((group) => group.length >= refused)).toEqual([]);
    expect(replaces(FILE)(fifteen)).toBe(true);
    // The mark the run is replaced by never grows with the parts.
    const named = await markOf(FILE, fifteen);
    expect(named.name).toHaveLength(
      (await markOf(FILE, { ...fifteen, inputs: request({ device: "ipad", parts: "address" }) }))
        .name.length,
    );
    expect(named.name.length).toBeLessThan(refused);
    expect(named.saved).toEqual({ ref: fifteen.ref, inputs: fifteen.inputs });
  });
});

describe("android.yml's request replacement", () => {
  const FILE = "android.yml";
  const request = (sent: Record<string, unknown>) => dispatched(FILE, sent);
  /**
   * GitHub failed run 49833541618 at creation, in three seconds with no job: on main's version, on
   * a branch of 52 characters, its group named twenty-five parts, 414 characters in all.
   */
  const long: Run = {
    workflow: "android",
    ref: "refs/heads/tmp/check-phone-request-group-length-on-main-unfixed",
    run_id: "49833541618",
    inputs: request({
      parts:
        "words scene-pen scene-thread join-read join-activity join-away homes address tailscale push widget shortcuts push-doze task-updates-bottom task-updates-middle task-updates-finish task-updates-start task-updates-finish-middle task-updates-open-done task-updates-short task-updates-finish-short pick cards-form talk-tasks cards-media",
    }),
  };

  it("starts a request naming twenty-five parts, which a group named for them failed", async () => {
    expect(groupsOf(FILE, long).filter((group) => group.length >= refused)).toEqual([]);
    expect(replaces(FILE)(long)).toBe(true);
    const named = await markOf(FILE, long);
    expect(named.name).toHaveLength(
      (await markOf(FILE, { ...long, inputs: request({ parts: "words" }) })).name.length,
    );
    expect(named.name.length).toBeLessThan(refused);
    expect(named.saved).toEqual({ ref: long.ref, inputs: long.inputs });
  });

  it("marks a task branch's request the same only when it names the same selection", async () => {
    const older = (await markOf(FILE, long)).name;
    expect((await markOf(FILE, { ...long, run_id: "2", inputs: { ...long.inputs } })).name).toBe(
      older,
    );
    for (const other of [
      { affected: true },
      { journeys: false },
      { parts: "words scene-pen" },
      // An affected request measured from another base reaches other parts.
      { base: "origin/heygm-batch/1310" },
    ])
      expect((await markOf(FILE, { ...long, inputs: { ...long.inputs, ...other } })).name).not.toBe(
        older,
      );
    expect((await markOf(FILE, { ...long, ref: "refs/heads/heygm/task-949a2d1a" })).name).not.toBe(
      older,
    );
  });

  it("never replaces a request on main, a rerun or a call, and no group joins two runs", () => {
    const main: Run = { ...long, ref: "refs/heads/main" };
    const rerun = { ...long, run_attempt: "2" };
    // The swept batch's call, as batch-checks.yml passes its version.
    const call: Run = {
      workflow: "batch pull request",
      ref: "refs/heads/heygm-batch/1310",
      run_id: "48409139967",
      inputs: { trigger: "Merge batch", ref: "e".repeat(40), journeys: false, fill: false },
    };
    for (const run of [main, rerun, call])
      expect(replaces(FILE)(run), JSON.stringify(run)).toBe(false);
    for (const [one, other] of [
      [main, { ...main, run_id: "2" }],
      [rerun, { ...long, run_id: "2" }],
      [call, { ...call, run_id: "48409139968" }],
    ] as [Run, Run][]) {
      const shared = groupsOf(FILE, one).filter((group) => groupsOf(FILE, other).includes(group));
      expect(shared).toEqual([]);
    }
  });
});

/**
 * Formal verification, a property test of the rule the request named, "keep two different requests from sharing a
 * group": two requests of one check reach the same mark, so the newer one replaces the older, exactly when they are
 * on the same branch and every input but the ones the check leaves out is the same, an unset input reading as
 * empty and a base of main as origin/main; and no name GitHub reads grows to its limit, whatever the request names.
 * Each case is a pair of requests built from the check's own dispatch form, its real part names or journey files and
 * real branches; the second is the first with up to three of its inputs or its branch changed, so both outcomes come
 * up.
 */
describe("a request's mark", () => {
  const CASES = 300;
  const UNSET = Symbol("unset");
  const refs = [
    "refs/heads/heygm/task-10a3f943",
    "refs/heads/heygm/task-7071f277",
    "refs/heads/heygm/task-d80816db",
    "refs/heads/heygm/a-pasted-picture-can-land-inside-the-iphone-22c2",
  ];
  const values: Record<string, unknown[]> = {
    base: [
      "origin/main",
      "main",
      "origin/heygm-batch/1310",
      "e428b8647eae56b4bbf3d0e7becd17a9025c63c5",
    ],
    last_pass: ["", "481a5bb3fd7f6c5dc4a1715ad7ea8b7cc11115bc"],
    device: ["", "ipad", "iphone", "duo"],
    evidence_run: [UNSET, "", "49792667110"],
    task: [UNSET, "", "HGM-3110", "HGM-14089"],
    reason: [
      UNSET,
      "",
      "Brought up to date with main, whose card thread change overlaps PhoneCards.swift",
      "The cards journey now waits for the card's slider after the swipe back",
    ],
    mac_runner: [UNSET, "", "mini-mac"],
  };
  // phone.yml's group never named task and reason (docs/testing.md, "What a task branch requests"), and a request at a
  // new priority replaces the waiting one ("A check's place in line").
  const checks: { file: string; name: string; leftOut: string[]; listed: string[] }[] = [
    {
      file: "phone.yml",
      name: "phone",
      leftOut: ["task", "reason", "priority"],
      listed: PHONE_PARTS.map((part) => part.name),
    },
    {
      file: "android.yml",
      name: "android",
      leftOut: [],
      listed: ANDROID_PARTS.map((part) => part.name),
    },
  ];

  for (const { file, name: check, leftOut, listed } of checks) {
    it(`${file}: shares a mark between two requests exactly when they name the same selection`, async () => {
      const form = workflow(file).on.workflow_dispatch.inputs;
      const next = seededRandom(14174);
      const list = (fewest: number) => {
        const count = fewest + Math.floor(next() * (26 - fewest));
        return listed
          .toSorted(() => next() - 0.5)
          .slice(0, count)
          .join(" ");
      };
      const value = (name: string, input: Input): unknown => {
        if (input.type === "boolean") return next() < 0.5;
        if (input.type === "choice") return pickFrom(next, input.options ?? []);
        if (name === "files") return list(1);
        if (name === "parts") {
          const named = list(0);
          return named || pickFrom(next, input.default === undefined ? [UNSET, ""] : [""]);
        }
        const choices = values[name] ?? [input.default ?? UNSET, "", "origin/main"];
        return pickFrom(
          next,
          input.default === undefined ? choices : choices.filter((choice) => choice !== UNSET),
        );
      };
      const sent = (inputs: Record<string, unknown>) =>
        Object.fromEntries(Object.entries(inputs).filter(([, given]) => given !== UNSET));
      const names = Object.keys(form);
      let same = 0;
      let different = 0;
      let respelled = 0;
      for (let at = 0; at < CASES; at++) {
        const first: Record<string, unknown> = Object.fromEntries(
          names.map((name) => [name, value(name, form[name] as Input)]),
        );
        const second = { ...first };
        const firstRef = pickFrom(next, refs);
        const secondRef = next() < 0.1 ? pickFrom(next, refs) : firstRef;
        for (let change = Math.floor(next() * 4); change > 0; change--) {
          const name = pickFrom(next, names);
          const input = form[name] as Input;
          const now = second[name];
          // An input with no default reads the same unset or empty.
          if (input.default === undefined && (now === UNSET || now === "") && next() < 0.3)
            second[name] = now === UNSET ? "" : UNSET;
          else second[name] = value(name, input);
        }
        // Main's two spellings alone, which a random change of the base seldom leaves.
        const spellings = ["main", "origin/main"];
        if (spellings.includes(String(second.base)) && next() < 0.3)
          second.base = spellings.find((spelling) => spelling !== second.base);
        const one: Run = { workflow: check, ref: firstRef, run_id: "1", inputs: sent(first) };
        const other: Run = { ...one, ref: secondRef, run_id: "2", inputs: sent(second) };
        const read = (name: string, given: unknown) => {
          if (given === UNSET) return "";
          return name === "base" && given === "main" ? "origin/main" : given;
        };
        const expected =
          firstRef === secondRef &&
          names
            .filter((name) => !leftOut.includes(name))
            .every((name) => read(name, first[name]) === read(name, second[name]));
        const [oneMark, otherMark] = [
          (await markOf(file, one)).name,
          (await markOf(file, other)).name,
        ];
        const where = JSON.stringify({ case: at, one, other });
        expect(oneMark === otherMark, where).toBe(expected);
        expected ? same++ : different++;
        if (expected && first.base !== second.base) respelled++;
        for (const mark of [oneMark, otherMark]) {
          expect(mark, where).toMatch(new RegExp(`^${check}-request-[0-9a-f]{64}$`));
          expect(mark.length, where).toBeLessThan(refused);
        }
        for (const group of groupsOf(file, one)) expect(group.length, where).toBeLessThan(refused);
      }
      // Both outcomes came up often enough to test the rule either way.
      expect(same).toBeGreaterThan(CASES / 10);
      expect(different).toBeGreaterThan(CASES / 10);
      expect(respelled).toBeGreaterThan(0);
    });
  }
});
