import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { packageTestJob, requestJobs } from "../scripts/affected-phone";
import { PHONE_PART_TIMES, PHONE_PARTS } from "../scripts/phone-test-plan";
import { hostEnv } from "../src/core/hostEnv";
import {
  loadYamlFile,
  recordedWorkflowCall,
  root,
  workflowString,
  workflowValue,
} from "./helpers/releaseWorkflows";
import { scratchDir } from "./helpers/scratchDirs";

// INF-2267: portable workflow contracts keep the integration cohort and its isolation;
// native executable and bundle checks remain in the Mac-listed release-contract file.

// Preserve the original release-contract budget; discovery keeps its explicit budget.
vi.setConfig({ testTimeout: 10_000 });

// INF-2202: execute the actual gate shell with former overrides still present;
// both devices stay in the placed guest, one simulator at a time, with selection intact.
// INF-4496's fix 2: every gate reads and keeps its run's earlier passes in the file the workflow names.
const PASSES = "/runner/temp/phone-passes/passes.json";

// INF-5387's plan, piece 2: a dealt job's gate runs exactly the passes the chooser dealt it, of one device or several,
// from one build, with every device's evidence in its own folder; only the request's first job runs the phone's Swift
// package tests, since its Mac part reuses their build. The jobs are the chooser's for today's complete request.
it.each(
  requestJobs(
    {
      devices: ["every"],
      kept: PHONE_PARTS.map((part) => part.name),
      iphoneOnly: [],
      ipadParts: [],
      duoParts: [],
      repeats: [],
      repeatTests: {},
      full: true,
      named: false,
    },
    JSON.parse(readFileSync(join(root, PHONE_PART_TIMES), "utf8")),
  ).map((job) => ({ key: job.key, passes: job.passes })),
)("runs exactly the passes of dealt $key", ({ key, passes }) => {
  const phone = loadYamlFile(".github/upstream-workflows/phone.yml") as {
    jobs: Record<string, { steps: { id?: string; run?: string; env?: Record<string, string> }[] }>;
  };
  const gate = phone.jobs["native-phone"]!.steps.find((step) => step.id === "both")!;
  const matrix = { key, passes };
  const env = (name: string) =>
    workflowString(gate.env![name]!, { matrix, runner: { temp: "/runner/temp" } });
  const call = recordedWorkflowCall(gate.run!, {
    PHONE_DEVICE: env("PHONE_DEVICE"),
    PHONE_PLAN: env("PHONE_PLAN"),
    PHONE_FIRST_JOB: env("PHONE_FIRST_JOB"),
    PHONE_PASSES: PASSES,
  });
  // The recorder writes one line an argument, and GitHub's toJSON writes the plan over several.
  const end = call.findIndex((arg) => arg.startsWith("--") && arg !== "--plan");
  expect(call.slice(0, 3)).toEqual(["node", "scripts/test-phone.ts", "--plan"]);
  expect(JSON.parse(call.slice(3, end).join("\n"))).toEqual(passes);
  expect(call.slice(end, -1)).toEqual([
    ...(key === "job-1" ? [] : ["--skip-package-tests"]),
    "--passes",
    PASSES,
    "--evidence",
  ]);
  expect(call.at(-1)).toMatch(/\/phone$/);
});

// INF-16773's fix 2 (the captain's "a change to the words fixture runs the Swift word test alone, with no app build or
// simulator part"): the chooser's job of no passes runs test-phone's package tests alone, with no plan.
it("runs only the named package suites for the chooser's package test job", () => {
  const phone = loadYamlFile(".github/upstream-workflows/phone.yml") as {
    jobs: Record<string, { steps: { id?: string; run?: string; env?: Record<string, string> }[] }>;
  };
  const gate = phone.jobs["native-phone"]!.steps.find((step) => step.id === "both")!;
  const matrix = packageTestJob(["HeyGMKitTests/PhoneWordsTests"]);
  const env = (name: string) =>
    workflowString(gate.env![name]!, { matrix, runner: { temp: "/runner/temp" } });
  const call = recordedWorkflowCall(gate.run!, {
    PHONE_DEVICE: env("PHONE_DEVICE"),
    PHONE_PLAN: env("PHONE_PLAN"),
    PHONE_PACKAGE_TESTS: env("PHONE_PACKAGE_TESTS"),
    PHONE_FIRST_JOB: env("PHONE_FIRST_JOB"),
    PHONE_PASSES: PASSES,
  });
  expect(call.slice(0, -1)).toEqual([
    "node",
    "scripts/test-phone.ts",
    "--package-test",
    "HeyGMKitTests/PhoneWordsTests",
    "--evidence",
  ]);
  expect(call.at(-1)).toMatch(/\/phone$/);
});

// INF-2582 direction A: a call of one device checks every part on that device, with full discovery, its evidence in
// its own folder; an unknown device starts nothing.
it.each([
  { device: "ipad", args: ["--device", "ipad"] },
  { device: "duo", args: ["--device", "duo"] },
  { device: "iphone", args: ["--device", "iphone"] },
])("runs every part on the $device alone for a device call", ({ device, args }) => {
  const phone = loadYamlFile(".github/upstream-workflows/phone.yml") as {
    jobs: Record<string, { steps: { id?: string; run?: string }[] }>;
  };
  const command = phone.jobs["native-phone"]!.steps.find((step) => step.id === "both")!.run!;
  const call = recordedWorkflowCall(command, {
    PHONE_DEVICE: device,
    PHONE_PASSES: PASSES,
  });
  expect(call.slice(0, -1)).toEqual([
    "node",
    "scripts/test-phone.ts",
    ...args,
    "--passes",
    PASSES,
    "--evidence",
  ]);
  expect(call.at(-1)).toMatch(new RegExp(`/phone/${device}$`));
});

// INF-4241 piece 8: the phone release's call names no device, so one gate runs every device from one build and keeps
// each device's evidence in that device's own folder inside the one evidence folder.
it("runs every part on every device in one gate for the job of every device", () => {
  const phone = loadYamlFile(".github/upstream-workflows/phone.yml") as {
    jobs: Record<string, { steps: { id?: string; run?: string }[] }>;
  };
  const command = phone.jobs["native-phone"]!.steps.find((step) => step.id === "both")!.run!;
  const call = recordedWorkflowCall(command, {
    PHONE_DEVICE: "every",
    PHONE_PASSES: PASSES,
  });
  expect(call.slice(0, -1)).toEqual([
    "node",
    "scripts/test-phone.ts",
    "--every-device",
    "--passes",
    PASSES,
    "--evidence",
  ]);
  expect(call.at(-1)).toMatch(/\/phone$/);
});

it("refuses an unknown phone device before the gate starts", () => {
  const phone = loadYamlFile(".github/upstream-workflows/phone.yml") as {
    jobs: Record<string, { steps: { id?: string; run?: string }[] }>;
  };
  const command = phone.jobs["native-phone"]!.steps.find((step) => step.id === "both")!.run!;
  const folder = scratchDir("heygm-phone-device-");
  const bin = join(folder, "bin");
  mkdirSync(bin);
  const started = join(folder, "started");
  writeFileSync(join(bin, "node"), `#!/bin/sh\necho started > "${started}"\n`, { mode: 0o755 });
  const result = spawnSync("bash", ["--noprofile", "--norc", "-e", "-c", command], {
    cwd: folder,
    encoding: "utf8",
    env: {
      ...hostEnv(),
      PATH: `${bin}:${hostEnv().PATH}`,
      RUNNER_TEMP: folder,
      PHONE_DEVICE: "watch",
    },
  });
  expect(result.status).toBe(1);
  expect(result.stderr).toContain("Unknown phone device: watch");
  expect(existsSync(started)).toBe(false);
});

// INF-2576, the captain's choice "A, write the rules and add the phone workflow guard": a
// branch request for every phone part names its task and reason before it waits for a phone
// guest; touched, named and wait-clock requests, main and the release's call pass as before.
describe("the phone check request guard (INF-2576)", () => {
  type Step = { name?: string; run?: string; env?: Record<string, string> };
  type Job = { needs?: string | string[]; "runs-on"?: string; steps?: Step[] };
  const phone = loadYamlFile(".github/upstream-workflows/phone.yml") as {
    on: { workflow_dispatch: { inputs: Record<string, unknown> } };
    jobs: Record<string, Job>;
  };
  const step = phone.jobs.request?.steps?.find(
    (candidate) => candidate.name === "Validate and record the manual phone request",
  );
  const branch = { event_name: "workflow_dispatch", ref: "refs/heads/fm/task-7ccc549e" };
  function runGuard(github: Record<string, string>, inputs: Record<string, unknown>) {
    const dir = scratchDir("heygm-phone-request-");
    const summary = join(dir, "summary");
    const result = spawnSync("bash", ["--noprofile", "--norc", "-e", "-c", step?.run ?? ""], {
      cwd: root,
      env: {
        ...hostEnv(),
        GITHUB_STEP_SUMMARY: summary,
        ...Object.fromEntries(
          Object.entries(step?.env ?? {}).map(([key, value]) => [
            key,
            workflowString(value, { github, inputs }),
          ]),
        ),
      },
      encoding: "utf8",
    });
    return { ...result, summary: existsSync(summary) ? readFileSync(summary, "utf8") : "" };
  }

  it("holds the device gate behind the request check", () => {
    expect(step).toBeDefined();
    expect(phone.jobs["native-phone"]?.needs).toBe("request");
    expect(phone.on.workflow_dispatch.inputs).toHaveProperty("task");
    expect(phone.on.workflow_dispatch.inputs).toHaveProperty("reason");
    expect(phone.on.workflow_dispatch.inputs).toHaveProperty("device");
    // Refused on the fast gate line the journeys' chooser takes (INF-5387's plan, piece 1), never in
    // the phone guests' line; the phone release's call, which passes its resolved source, stays on
    // GitHub's hosted Ubuntu.
    const runner = (inputs: Record<string, string>) =>
      workflowValue(phone.jobs.request?.["runs-on"] ?? "", {
        inputs,
        vars: {
          MAC_QUEUES: JSON.stringify({ phone: "mini-mac-phone" }),
          LINUX_QUEUES: JSON.stringify({ light: "shell-pc-light", gate: "shell-pc-gate" }),
        },
      });
    expect(runner({})).toBe("shell-pc-gate");
    expect(runner({ source_commit: "a".repeat(40) })).toBe("ubuntu-24.04");
  });

  it("refuses a branch request for every part without a task and reason", () => {
    for (const inputs of [
      {},
      { affected: false, parts: "" },
      { recording: true },
      { task: "INF-2576" },
      { reason: "Hero pictures" },
    ]) {
      const result = runGuard(branch, inputs);
      expect(result.status, JSON.stringify(inputs)).not.toBe(0);
      expect(result.stdout).toContain("requires a task and reason");
      expect(result.summary).toBe("");
    }
  });

  it("passes narrower requests, an explained every-part request, main and the release's call", () => {
    for (const [github, inputs] of [
      [branch, { affected: true }],
      [branch, { parts: "cards" }],
      [branch, { waits: true }],
      [branch, { evidence_run: "41700000002" }],
      [branch, { task: "INF-2576", reason: "Shared phone setup changed" }],
      [{ event_name: "workflow_dispatch", ref: "refs/heads/main" }, {}],
      [{ event_name: "workflow_call", ref: "refs/heads/main" }, { source_commit: "a".repeat(40) }],
    ] as const) {
      const result = runGuard(github, inputs);
      expect(result.status, `${JSON.stringify(inputs)} ${result.stdout}`).toBe(0);
    }
    // GitHub fills an unsent boolean input with its default, false.
    const explained = { affected: false, task: "INF-2576", reason: "Shared phone setup changed" };
    expect(runGuard(branch, explained).summary).toBe(
      "Phone request: every_part=true affected=false parts= device=every task=INF-2576 reason=Shared phone setup changed\n",
    );
  });

  // INF-3205: a request may name one device, as the phone release's call does, and every route
  // refuses any other before a phone Mac is taken.
  it("passes a request for one device and records it", () => {
    for (const device of ["ipad", "iphone"]) {
      const result = runGuard(branch, { affected: true, device });
      expect(result.status, result.stdout).toBe(0);
      expect(result.summary).toBe(
        `Phone request: every_part=false affected=true parts= device=${device} task= reason=\n`,
      );
    }
    const call = { event_name: "workflow_call", ref: "refs/heads/main" };
    for (const device of ["ipad", "iphone"])
      expect(runGuard(call, { source_commit: "a".repeat(40), device }).status).toBe(0);
  });

  // Fix 1 of INF-16742's phone queue review, the captain's pick "a tmp/ diagnostic phone run names its parts and
  // device; a full diagnostic sweep must give its task and reason": tmp/ diagnostic runs took 83 of a week's 376 phone
  // Mac-hours. A task's own branch keeps its affected request, as the test above holds.
  describe("on a tmp/ diagnostic branch", () => {
    const diagnostic = {
      event_name: "workflow_dispatch",
      ref: "refs/heads/tmp/cards-read-full-screen",
    };
    const explained = {
      task: "INF-16368",
      reason: "The shared card row changed every part's first screen",
    };

    it("refuses a request that leaves out its parts or its device without a task and reason", () => {
      for (const inputs of [
        { affected: true },
        { affected: true, device: "iphone" },
        { parts: "cards-merge" },
        { parts: "cards-merge join-read", task: explained.task },
        { affected: true, device: "ipad", reason: explained.reason },
      ]) {
        const result = runGuard(diagnostic, inputs);
        expect(result.status, JSON.stringify(inputs)).not.toBe(0);
        expect(result.stdout).toContain("A tmp/ diagnostic request names its parts and device");
        expect(result.summary).toBe("");
      }
    });

    it("passes named parts on one device, wait clocks, tools, evidence and an explained sweep", () => {
      for (const inputs of [
        { parts: "cards-merge", device: "iphone" },
        { parts: "cards-merge join-read", device: "ipad" },
        { waits: true },
        { tools: true },
        { evidence_run: "41700000002" },
        { affected: true, ...explained },
        { parts: "cards-merge", ...explained },
      ]) {
        const result = runGuard(diagnostic, inputs);
        expect(result.status, `${JSON.stringify(inputs)} ${result.stdout}`).toBe(0);
      }
      expect(runGuard(diagnostic, { affected: true, ...explained }).summary).toBe(
        `Phone request: every_part=false affected=true parts= device=every task=${explained.task} reason=${explained.reason}\n`,
      );
    });
  });

  // INF-4071 (the captain's "Only the change's own edits"): a re-run after a pass names that version, which narrows
  // an affected request alone, by its full commit id.
  it("passes an affected request that names its last pass and records it", () => {
    const lastPass = "e6cd7bd67".padEnd(40, "0");
    const result = runGuard(branch, { affected: true, last_pass: lastPass });
    expect(result.status, result.stdout).toBe(0);
    expect(result.summary).toBe(
      `Phone request: every_part=false affected=true parts= device=every last_pass=${lastPass} task= reason=\n`,
    );
    expect(phone.on.workflow_dispatch.inputs).toHaveProperty("last_pass");
  });

  it("refuses a last pass that is not a full commit id or narrows no affected request", () => {
    const lastPass = "e6cd7bd67".padEnd(40, "0");
    for (const [inputs, words] of [
      [{ affected: true, last_pass: "e6cd7bd67" }, "must be a full commit id"],
      [{ affected: true, last_pass: "main" }, "must be a full commit id"],
      [
        { affected: true, parts: "cards-form", last_pass: lastPass },
        "narrows an affected request only",
      ],
      [{ parts: "cards-form", last_pass: lastPass }, "narrows an affected request only"],
    ] as const) {
      const result = runGuard(branch, inputs);
      expect(result.status, JSON.stringify(inputs)).not.toBe(0);
      expect(result.stdout).toContain(words);
      expect(result.summary).toBe("");
    }
  });

  it("refuses an unknown device on every route before a phone Mac is taken", () => {
    for (const [github, inputs] of [
      [branch, { affected: true, device: "watch" }],
      [branch, { affected: true, device: "ipad,iphone" }],
      [{ event_name: "workflow_dispatch", ref: "refs/heads/main" }, { device: "iPad" }],
      [
        { event_name: "workflow_call", ref: "refs/heads/main" },
        { source_commit: "a".repeat(40), device: "both" },
      ],
    ] as const) {
      const result = runGuard(github, inputs);
      expect(result.status, JSON.stringify(inputs)).not.toBe(0);
      expect(result.stdout).toContain(`Unknown phone device: ${inputs.device}`);
      expect(result.summary).toBe("");
    }
  });
});
