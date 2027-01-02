import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { SIGNED_BUILD_STEP } from "../scripts/installer-reuse";
import { SIGNING_TEAMS } from "../scripts/release-signing-team.ts";
import { loadYamlFile, read, workflowString, workflowValue } from "./helpers/releaseWorkflows";

// INF-2267: portable workflow contracts keep the integration cohort and its isolation;
// native executable and bundle checks remain in the Mac-listed release-contract file.

// Preserve the original release-contract budget; discovery keeps its explicit budget.
vi.setConfig({ testTimeout: 10_000 });

// Captain's "Prepare reuse": selecting old copies must skip the signing job,
// not skip either installed-check job or silently select a fresh build.
it("selects only the complete installed checks for reuse, without a signing job", () => {
  type Job = {
    if?: string;
    with?: Record<string, string>;
    steps?: { id?: string; name?: string; if?: string; run?: string; uses?: string }[];
  };
  const installer = loadYamlFile(".github/upstream-workflows/mac-installer.yml") as {
    jobs: Record<string, Job>;
  };
  const selected = (job: Job | undefined, contexts: Record<string, unknown>) => {
    if (!job) throw new Error("The verification job is missing");
    return Boolean(workflowValue(job.if ?? "${{ true }}", contexts));
  };
  // A fresh build checks its own copies in its job; reused copies get the
  // installed job, with the same check.
  const checks = (job: Job | undefined) =>
    (job?.steps ?? []).filter((step) => step.run?.includes("scripts/check-installed-updates.mjs"));
  expect(checks(installer.jobs.build)).toHaveLength(1);
  expect(checks(installer.jobs.installed)).toHaveLength(1);
  for (const reuse of ["", "reviewed declaration"]) {
    const inputs = { reuse };
    const github = { repository: "tedsimonian/heygm-archive", ref: "refs/heads/heygm/rehearsal" };
    expect(selected(installer.jobs.build, { inputs, github })).toBe(!reuse);
    expect(
      selected(installer.jobs.installed, {
        inputs,
        needs: { build: { result: reuse ? "skipped" : "success" } },
      }),
    ).toBe(Boolean(reuse));
    expect(
      selected(installer.jobs.installed, { inputs, needs: { build: { result: "failure" } } }),
    ).toBe(false);
  }
  // The reuse check reads the build's signing step by this name.
  expect(installer.jobs.build?.steps?.find((step) => step.id === "fixtures")).toMatchObject({
    name: SIGNED_BUILD_STEP,
  });
  const source = "28114f4d9a20fee71369281701e2601315a24601";
  const github = {
    repository: "tedsimonian/heygm",
    sha: source,
    ref: "refs/heads/main",
  };
  expect(selected(installer.jobs.build, { github, inputs: { reuse: "", ref: source } })).toBe(true);
  expect(
    selected(installer.jobs.build, { github, inputs: { reuse: "", ref: "heygm/rehearsal" } }),
  ).toBe(false);
  expect(
    selected(installer.jobs.build, {
      github: { ...github, ref: "refs/heads/heygm/rehearsal" },
      inputs: { reuse: "", ref: source },
    }),
  ).toBe(false);
  expect(
    selected(installer.jobs.build, { github, inputs: { reuse: "verified artifact", ref: source } }),
  ).toBe(false);
  const workflow_ref = `${github.repository}/.github/workflows/release.yml@refs/heads/main`;
  expect(
    selected(installer.jobs.build, {
      github: { ...github, sha: "newer main", workflow_ref },
      inputs: { reuse: "", ref: source },
    }),
  ).toBe(true);
  expect(
    selected(installer.jobs.build, {
      github: {
        ...github,
        sha: "newer main",
        workflow_ref: workflow_ref.replace("release.yml", "verify.yml"),
      },
      inputs: { reuse: "", ref: source },
    }),
  ).toBe(false);
});

// DOP-42 supplies the virtual-only label for INF-643's approved signed rerun.
// A real-Mac setting cannot redirect these.
it("keeps installer verification on the selected disposable runners", () => {
  const { jobs } = loadYamlFile(".github/upstream-workflows/mac-installer.yml") as {
    jobs: {
      build: { "runs-on": string };
      installed: { name: string; "runs-on": string };
    };
  };
  const vars = { MAC_RUNNER: "mini-mac-real", REAL_MAC_RUNNER: "mini-mac-real" };
  expect(workflowString(jobs.build["runs-on"], { vars, inputs: {} })).toBe("mini-mac-virtual");
  expect(workflowString(jobs.installed["runs-on"], { vars })).toBe("mini-mac-virtual");
  // The check name PR readings and diagnoses are keyed to, with its caller's
  // trigger (docs/testing.md, "CI job names").
  expect(workflowString(jobs.installed.name, { inputs: { trigger: "Manual request" } })).toBe(
    "Manual request · Install and update (Mac; Apple silicon)",
  );
});

// INF-1900 direction D: the release's update check runs in a disposable
// Apple silicon Mac. The captain: Intel is a best-effort side effect, with no
// hosted Mac runs.
it("runs the update check on Apple silicon only", () => {
  const { jobs } = loadYamlFile(".github/upstream-workflows/mac-update.yml") as {
    jobs: Record<string, { name: string; "runs-on": string; strategy?: unknown }>;
  };
  expect(
    Object.values(jobs).map((job) => [
      workflowString(job.name, { inputs: { trigger: "Automatic alpha" } }),
      workflowValue(job["runs-on"], { inputs: {}, vars: {} }),
      job.strategy,
    ]),
  ).toEqual([
    [
      "Automatic alpha · Apply published-alpha update (Mac; Apple silicon)",
      "mini-mac-virtual",
      undefined,
    ],
  ]);
});

// INF-5571: the captain chose "Apple silicon only" for the signed installer
// check, so every caller - a release and a request alike - runs one installed
// check, on Apple silicon, and no Intel Mac.
it("runs the installed check on Apple silicon only, for every caller", () => {
  type Job = { "runs-on"?: string; strategy?: unknown; steps?: { run?: string }[] };
  const installer = loadYamlFile(".github/upstream-workflows/mac-installer.yml") as {
    on: { workflow_call: { inputs: Record<string, unknown> } };
    jobs: Record<string, Job>;
  };
  expect(Object.keys(installer.jobs)).toEqual(["build", "installed"]);
  const installed = installer.jobs.installed;
  expect(installed?.strategy).toBeUndefined();
  const queues = { MAC_QUEUES: JSON.stringify({ light: "q-light" }) };
  expect(workflowString(installed?.["runs-on"] ?? "", { vars: queues })).toBe("q-light");
  for (const job of [installed, installer.jobs.build])
    expect(job?.steps?.some((step) => step.run?.includes('process.arch !== "arm64"'))).toBe(true);
  // No caller can ask for a chip any more.
  expect(installer.on.workflow_call.inputs).not.toHaveProperty("chip");
});

describe("the Linux packages", () => {
  // INF-2163's retention change, which the captain started: a failed phone
  // check keeps its result bundles 1 day, a recording run 3.
  it("keeps a failed phone check's bundles 1 day", () => {
    type Step = { if?: string; uses?: string; with?: Record<string, unknown> };
    const phone = loadYamlFile(".github/upstream-workflows/phone.yml") as {
      jobs: Record<string, { steps?: Step[] }>;
    };
    // A device's job may name its uploads by its matrix device (INF-2970's fix 1), and the shared
    // app build by its run attempt, so each name is read as the iPhone's first attempt reads it;
    // the bundles are the upload the gathering job's phone-results* pattern collects.
    const bundles = Object.values(phone.jobs)
      .flatMap((job) => job.steps ?? [])
      .find(
        (step) =>
          step.uses?.startsWith("actions/upload-artifact") &&
          workflowString(String(step.with?.name ?? ""), {
            inputs: {},
            matrix: { device: "iphone" },
            github: { run_attempt: 1 },
          }).startsWith("phone-results"),
      );
    const days = (recording: boolean) =>
      workflowValue(String(bundles?.with?.["retention-days"]), { inputs: { recording } });
    expect([days(false), days(true)]).toEqual([1, 3]);
  });

  // INF-2834's chosen fix: every push to a pull request re-ran every package
  // check, so no pull request starts it; a task requests it once, at its
  // final version, as it requests its edited journeys.
  it("runs only on request or inside a release, never on a pull request", () => {
    const workflow = loadYamlFile(".github/upstream-workflows/linux-packages.yml") as {
      on: Record<string, unknown>;
    };
    expect(Object.keys(workflow.on).toSorted()).toEqual(["workflow_call", "workflow_dispatch"]);
  });

  it("checks each package on a clean copy of its system and keeps the files on the run alone", () => {
    const workflow = loadYamlFile(".github/upstream-workflows/linux-packages.yml") as {
      permissions: Record<string, string>;
      jobs: Record<
        string,
        {
          strategy?: { matrix: { include: Array<Record<string, string>> } };
          steps: Array<{ uses?: string; run?: string; with?: Record<string, unknown> }>;
        }
      >;
    };
    expect(workflow.permissions).toEqual({ contents: "read" });
    const text = read(".github/upstream-workflows/linux-packages.yml");
    expect(text).not.toMatch(/gh release|softprops|--publish always|publish-release-asset/);
    const upload = workflow.jobs.build?.steps.find((step) =>
      step.uses?.startsWith("actions/upload-artifact"),
    );
    // INF-1838: keep the same-run package handoff, not weeks of large binaries.
    // INF-2163's retention change: a pull request's packages 1 day, a release's 3.
    // Since INF-2834 a pull request's packages come from its task's request.
    expect(upload?.with?.name).toBe("linux-packages");
    const kept = (inputs: Record<string, string>) =>
      workflowValue(String(upload?.with?.["retention-days"]), { inputs });
    const { version } = JSON.parse(read("package.json")) as { version: string };
    // A request names no version; a release names the version it publishes.
    expect([kept({}), kept({ version })]).toEqual([1, 3]);
    const systems = (workflow.jobs.check?.strategy?.matrix.include ?? []).map(
      (entry) => `${entry.system} ${entry.image ?? entry.runner}`,
    );
    expect(systems).toEqual([
      "ubuntu-host ubuntu-24.04",
      "ubuntu-host ubuntu-26.04",
      "ubuntu ubuntu:24.04",
      "ubuntu ubuntu:26.04",
      "fedora fedora:latest",
      "opensuse opensuse/tumbleweed:latest",
      "opensuse opensuse/leap:16.0",
      "arch archlinux:latest",
      "appimage fedora:latest",
      "nix ubuntu-24.04",
    ]);
    const arm64Upload = workflow.jobs["build-arm64"]?.steps.find((step) =>
      step.uses?.startsWith("actions/upload-artifact"),
    );
    expect(arm64Upload?.with?.name).toBe("linux-packages-arm64");
    const arm64Kept = (inputs: Record<string, string>) =>
      workflowValue(String(arm64Upload?.with?.["retention-days"]), { inputs });
    expect([arm64Kept({}), arm64Kept({ version })]).toEqual([1, 3]);
    const arm64Systems = (workflow.jobs["check-arm64"]?.strategy?.matrix.include ?? []).map(
      (entry) => `${entry.system} ${entry.image ?? entry.runner}`,
    );
    expect(arm64Systems).toEqual([
      "ubuntu-host ubuntu-24.04-arm",
      "ubuntu ubuntu:24.04",
      "ubuntu ubuntu:26.04",
      "fedora fedora:latest",
      "opensuse opensuse/tumbleweed:latest",
      "arch menci/archlinuxarm:latest",
      "appimage fedora:latest",
      "nix ubuntu-24.04-arm",
    ]);
  });
});

// The trial release in the new project found the signing step's credentials
// empty: a called workflow reads its job environment's credentials only when
// its caller hands its secrets on, and the release passed none. The build reads
// its credentials from mac-installer-signing (docs/public-ci.md), the
// certificate of the team releases sign with.
it("signs the installer test copies with its own environment's credentials", () => {
  const installer = loadYamlFile(".github/upstream-workflows/mac-installer.yml") as {
    on: { workflow_call: { secrets?: unknown } };
    jobs: {
      build: {
        environment?: string;
        env: Record<string, string>;
        steps: { env?: Record<string, string> }[];
      };
    };
  };
  expect(installer.on.workflow_call.secrets).toBeUndefined();
  expect(installer.jobs.build.environment).toBe("mac-installer-signing");
  const read = installer.jobs.build.steps.flatMap((step) =>
    Object.values(step.env ?? {}).flatMap((value) =>
      [...value.matchAll(/secrets\.(\w+)/g)].map((m) => m[1]),
    ),
  );
  const team =
    SIGNING_TEAMS[
      (JSON.parse(readFileSync("packaging/release-identity.json", "utf8")) as { teamId: string })
        .teamId
    ];
  expect(read).toContain(`${team?.secrets}MAC_DEVELOPER_ID_CERT_P12`);
  expect(installer.jobs.build.env.SIGN_IDENTITY).toBe(team?.identity);
});
