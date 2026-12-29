import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { sharesOneApp } from "../scripts/e2e-alone.ts";
import { FAR_LINUX_JOURNEYS } from "./e2e/lanes.ts";
import { loadYamlFile, root, workflowString, workflowValue } from "./helpers/releaseWorkflows";

// INF-2267: portable workflow contracts keep the integration cohort and its isolation;
// native executable and bundle checks remain in the Mac-listed release-contract file.

// Preserve the original release-contract budget; discovery keeps its explicit budget.
vi.setConfig({ testTimeout: 10_000 });

/** Which machine each job runs on: the real Mac, the queues and hosted machines. */

/**
 * The captain's INF-603 answer to question 7: production signing (the TestFlight
 * upload and release) runs on the real Mac through one configured label.
 * INF-643 separately authorizes disposable signing for installer verification,
 * and INF-816 moves its build/arm64 jobs into placement-service virtual Macs.
 * Neither publishes. Until REAL_MAC_RUNNER is set, production signing does not move.
 */
describe("the jobs that ask for the real Mac", () => {
  type Job = { "runs-on"?: string };
  const workflows = readdirSync(join(root, ".github/upstream-workflows")).filter((name) =>
    name.endsWith(".yml"),
  );
  const runsOn = (file: string, id: string) => {
    const jobs = (
      loadYamlFile(`.github/upstream-workflows/${file}`) as { jobs: Record<string, Job> }
    ).jobs;
    return jobs[id]?.["runs-on"] ?? "";
  };

  it("is exactly the TestFlight upload", () => {
    const asking = workflows.flatMap((file) =>
      Object.entries(
        (loadYamlFile(`.github/upstream-workflows/${file}`) as { jobs: Record<string, Job> }).jobs,
      ).flatMap(([id, job]) =>
        (job["runs-on"] ?? "").includes("REAL_MAC_RUNNER") ? [`${file}:${id}`] : [],
      ),
    );
    expect(asking.sort()).toEqual(["ios-release.yml:testflight"]);
  });

  it.each([["ios-release.yml", "testflight", "mini-mac"]])(
    "%s's %s job runs where it did until the switch sets the label",
    (file, id, fallback) => {
      const runner = (vars: Record<string, string>) =>
        workflowValue(runsOn(file, id), {
          vars,
          needs: { resolve: { outputs: { dry_run: "false" } } },
        });
      expect(runner({})).toBe(fallback);
      expect(runner({ MAC_RUNNER: "mini-mac" })).toBe("mini-mac");
      expect(runner({ MAC_RUNNER: "mini-mac-any", REAL_MAC_RUNNER: "mini-mac-real" })).toBe(
        "mini-mac-real",
      );
    },
  );
});

/**
 * INF-2112, the captain's approved design ("design a way for the user to
 * configure how much resource each type of job needs, and the placement
 * service coordinates which ones can go in parallel vs not"): each kind of Mac job
 * asks for the queue the MAC_QUEUES variable names for it, so the placement
 * service can hold each kind to its size. A publishing release asks for the
 * release kinds first. An unset kind keeps the job where it ran before.
 */
describe("each Mac job's kind", () => {
  type Job = {
    "runs-on"?: string;
    with?: Record<string, string>;
    strategy?: { matrix?: Record<string, unknown> };
    steps?: { id?: string; run?: string; env?: Record<string, string> }[];
  };
  const jobs = (file: string) =>
    (loadYamlFile(`.github/upstream-workflows/${file}`) as { jobs: Record<string, Job> }).jobs;
  const queues = {
    check: "q-check",
    split: "q-split",
    journeys: "q-journeys",
    phone: "q-phone",
    testflight: "q-testflight",
    build: "q-build",
    sign: "q-sign",
    light: "q-light",
    release_split: "q-release-split",
    release_build: "q-release-build",
    release_sign: "q-release-sign",
    release_light: "q-release-light",
    release_publish: "q-release-publish",
    native: "q-native",
  };
  const today = {
    MAC_RUNNER: "mini-mac-any",
    REAL_MAC_RUNNER: "mini-mac-real",
    VIRTUAL_MAC_RUNNER: "mini-mac-virtual",
  };
  const publishing = (dryRun: boolean) => ({ resolve: { outputs: { dry_run: String(dryRun) } } });

  it.each([
    ["phone.yml", "scene-evidence", {}, "light", "mini-mac-any"],
    ["ios-release.yml", "testflight", {}, "testflight", "mini-mac-real"],
    ["mac-installer.yml", "build", { inputs: {} }, "build", "mini-mac-virtual"],
    ["mac-installer.yml", "installed", {}, "light", "mini-mac-virtual"],
    ["mac-update.yml", "update", { inputs: {} }, "light", "mini-mac-virtual"],
  ] as const)(
    "%s's %s job asks for the %s kind's queue, else where it ran before",
    (file, id, contexts, kind, before) => {
      const runner = (vars: Record<string, string>) =>
        workflowValue(jobs(file)[id]?.["runs-on"] ?? "", { ...contexts, vars });
      expect(runner({ ...today, MAC_QUEUES: JSON.stringify(queues) })).toBe(queues[kind]);
      expect(runner({ ...today, MAC_QUEUES: JSON.stringify({ [kind]: "" }) })).toBe(before);
      expect(runner(today)).toBe(before);
    },
  );

  it("leaves no Mac job without a kind", () => {
    const labels = new Set(Object.values(queues));
    const macJobs: string[] = [];
    for (const file of readdirSync(join(root, ".github/upstream-workflows"))) {
      if (!file.endsWith(".yml")) continue;
      for (const [id, job] of Object.entries(jobs(file))) {
        if (!job["runs-on"]) continue;
        // Each value of a one-key matrix, such as verify's lanes or the installer's chips.
        // One read from an earlier job's outputs, such as the alpha wait's
        // runs, is known only when the run makes it, so its runner is read
        // without a matrix value.
        const [key, values] = Object.entries(job.strategy?.matrix ?? {})[0] ?? [];
        const known = typeof values !== "string" || !values.includes("needs.");
        // verify's lanes are more on GitHub's Macs: both placements' lanes.
        const listed =
          known && typeof values === "string" && values.includes("${{")
            ? [
                ...new Set(
                  [{}, { MAC_QUEUES: JSON.stringify(queues) }].flatMap(
                    (vars) => workflowValue(values, { inputs: {}, vars }) as unknown[],
                  ),
                ),
              ]
            : values;
        const entries =
          key && known && Array.isArray(listed) ? listed.map((value) => ({ [key]: value })) : [{}];
        for (const matrix of entries) {
          const runner = (vars: Record<string, string>) =>
            workflowString(job["runs-on"] ?? "", {
              // A run of this project itself, never an outside pull request.
              github: {},
              vars,
              matrix,
              inputs: {},
              // A journey request's part bound for the project's Mac; any
              // other part runs on GitHub's macos-15, which needs no kind.
              needs: {
                ...publishing(true),
                "choose-journeys": { outputs: { "project-mac": "true" } },
              },
            });
          const before = runner({ ...today, MAC_QUEUES: "{}" });
          const configured = runner({ ...today, MAC_QUEUES: JSON.stringify(queues) });
          if (!/^(mini-mac|macos-15$)/.test(before) && !labels.has(configured)) continue;
          macJobs.push(`${file}:${id}`);
          expect(
            labels.has(String(runner({ ...today, MAC_QUEUES: JSON.stringify(queues) }))),
            `${file}:${id} ${JSON.stringify(matrix)}`,
          ).toBe(true);
        }
      }
    }
    expect(macJobs.length).toBeGreaterThanOrEqual(5);
  });
});

/**
 * INF-1720's approved plan: every Linux job of every workflow runs where the
 * repository variable LINUX_RUNNER sends it, the PC's shell-pc-linux places,
 * and on GitHub's hosted Ubuntu when it is unset.
 * The package check's Ubuntu 26.04 leg takes the PC's 26.04 image's label.
 * DOP-157's approved plan (direction A): the gate job - the one that opens
 * a request's journeys run - takes the PC's gate label, LINUX_RUNNER plus
 * -gate, whose runners take no other job, so a runner started for one runs
 * one. INF-2430's plan, piece 1: a release's own Linux
 * jobs run on GitHub's hosted Ubuntu whatever the variable says ("a release's
 * hosted machines" below). Each job's runner is evaluated both ways, for
 * every matrix entry, as a request or pull request starts it.
 */
it("sends every Linux job to LINUX_RUNNER, and hosted Ubuntu when it is unset, unless LINUX_QUEUES names its kind", () => {
  // INF-5387's plan, piece 1: the phone request's chooser takes the journeys' chooser's fast line.
  const gate = ["phone.yml:request"];
  const hostedAlways = [
    "ios-release.yml:resolve",
    // The Apple readiness job must not bring its credentials onto the fleet.
    "ios-release.yml:preflight",
    "ios-release.yml:availability",
    "ios-release.yml:external",
    // Its token alone may write, so it never reaches the fleet (INF-7716's plan, part 4).
    "ios-release.yml:tag",
    // The Android app's Play release (docs/android.md, "Releases on Google Play"): the upload key and Play's
    // service account never reach the fleet, and its tag job's token alone may write.
    "android-release.yml:resolve",
    "android-release.yml:bundle",
    "android-release.yml:upload",
    "android-release.yml:internal",
    "android-release.yml:tag",
    "android-release.yml:move",
    "android-play-pictures.yml:build",
    "android-play-pictures.yml:capture",
    "android-play-pictures.yml:listing",
    // The AppImage restart check needs FUSE, which a container has none of.
    "appimage-relaunch.yml:restart",
    // The Android check, on GitHub's free hosted Ubuntu by the approved Android
    // plan (INF-10335): its emulator needs the hosted image's KVM, and the
    // batch's reading of its Android files is plain Node, as the Windows one is.
    "android.yml:replace-older-request",
    "android.yml:checks",
    "android.yml:request",
    "android.yml:sdk",
    // The check images' Android SDK fill, hosted like the emulator that restores it.
    "check-images.yml:android-sdk",
    "android.yml:journeys",
    // The release launch check, which the Android check and the Play release call: its emulator needs the hosted
    // image's KVM, and the release runs it on the signed bundle off the fleet.
    "android-release-launch.yml:build",
    "android-release-launch.yml:launch",
    // The deletion of the Gradle cache a failed Android cache fill, or its second try, saved, which holds an Actions
    // write token (docs/testing.md, "The Android check on request").
    "android-cache.yml:discard",
    "android-cache.yml:discard-refill",
    // The docs site's publish, which holds its publishing key (docs/docs-site.md, "Publishing").
    "docs-site-publish.yml:publish",
    // The check-file flag, which holds a write token for an outside pull
    // request (docs/public-ci.md, "Outside contributors").
    "check-file-flag.yml:flag",
    // The Careful review check, which holds a write token for an outside
    // pull request (docs/public-ci.md, "The Careful review check").
    "careful-review-check.yml:check",
    // The feedback labels, which hold a write token on any new issue
    // (docs/feedback.md, "Triage").
    "feedback-labels.yml:label",
    // The triage mark and the waiting-on-author timer, which hold a write
    // token on any issue or pull request (docs/public-ci.md, "Intake").
    "triage-mark.yml:mark",
    "waiting-on-author.yml:tick",
    // The failed-check note, which holds a write token for an outside pull
    // request (docs/public-ci.md, "Outside contributors").
    "failed-checks.yml:note",
    // The daily phone check's reading and the ask for it, which hold an Actions
    // write token (docs/testing/daily-phone-run.md).
    "phone-daily.yml:result",
    "phone-daily-result.yml:read",
    // Outside intake on GitHub, whose agent jobs hold the intake plan's token
    // and read strangers' words, so none reaches the project's own machines
    // (docs/public-ci.md, "Intake").
    "intake-shadow.yml:list",
    "intake-shadow.yml:read",
    "intake-shadow.yml:draft",
    "intake-shadow.yml:check",
    "intake-shadow.yml:judge",
    "intake-shadow.yml:gate",
    "intake-shadow.yml:keep-cursor",
    // The registry's jobs, which read strangers' submissions, some beside the
    // review's sign-in or a write token (docs/public-ci.md, "The registry").
    "registry.yml:check",
    "registry.yml:reserve",
    "registry.yml:review",
    "registry.yml:settle",
    "registry-upkeep.yml:report",
    "registry-upkeep.yml:appeal",
    "registry-upkeep.yml:sweep",
    "registry-upkeep.yml:gone",
    "intake-shadow.yml:post",
    "intake-shadow.yml:hand-off",
    "intake-handoff.yml:hand-off",
    "intake-lab.yml:read-lab",
  ];
  // INF-9050 (arm64-build-check): ARM64 Linux package jobs always run on
  // GitHub's free ubuntu-24.04-arm runner, never on x64 LINUX_RUNNER.
  const hostedAlwaysArm64 = ["linux-packages.yml:build-arm64", "linux-packages.yml:check-arm64"];
  // The check images' fill: one matrix job fills each chip's images, x64 and ARM64, on GitHub's free hosted runners
  // (an Actions cache entry is restored only by a runner of the same chip, and the fill must reach main's cache).
  const hostedAlwaysEitherChip = ["check-images.yml:linux"];
  // DOP-251's plan: each kind is one stage of moving Linux jobs to the Mac
  // mini's Linux guests (docs/testing.md, "Each Linux job's kind").
  const queues: Record<string, string[]> = {
    light: [
      // The docs site's check builds and browses the site, nothing that needs a desktop.
      "docs-site.yml:build-and-check",
      // INF-7175: a dealt phone check's join of its jobs' part times reads small JSON files with plain Node.
      "phone.yml:part-times",
      // The daily phone check's choice reads run records and git history with plain Node.
      "phone-daily.yml:choose",
    ],
    light_gate: ["phone.yml:replace-older-request", "linux-packages.yml:mark-the-change-proved"],
    gate: ["phone.yml:request"],
  };
  const queued = new Set<string>();
  type Job = { "runs-on"?: string; strategy?: { matrix?: Record<string, unknown> } };
  const evaluate = (value: string, contexts: Record<string, unknown>) =>
    value.includes("${{") ? workflowValue(value, contexts) : value;
  const linux: string[] = [];
  for (const file of readdirSync(join(root, ".github/upstream-workflows")).filter((name) =>
    name.endsWith(".yml"),
  )) {
    const { jobs } = loadYamlFile(`.github/upstream-workflows/${file}`) as {
      jobs: Record<string, Job>;
    };
    for (const [id, job] of Object.entries(jobs)) {
      if (!job["runs-on"]) continue;
      const matrix = job.strategy?.matrix ?? {};
      const include = Array.isArray(matrix.include) ? (matrix.include as object[]) : [];
      const lanes =
        typeof matrix.lane === "string" ? evaluate(matrix.lane, { inputs: {}, vars: {} }) : [];
      const entries: object[] = include.length
        ? include
        : Array.isArray(lanes) && lanes.length
          ? lanes.map((lane) => ({ lane }))
          : [{}];
      for (const entry of entries) {
        const runner = (vars: Record<string, string>) =>
          evaluate(job["runs-on"] ?? "", {
            // INF-2202: phone is required, even while this inventory varies Linux labels.
            vars: { MAC_QUEUES: '{"phone":"mini-mac-phone"}', ...vars },
            // A run of this project itself; an outside pull request takes
            // hosted machines first (release-workflows-pr-checks.test.ts).
            github: {},
            matrix: entry,
            inputs: {},
            needs: {},
          });
        const hosted = runner({});
        if (typeof hosted !== "string" || !hosted.startsWith("ubuntu-")) continue;
        const name = `${file}:${id} ${JSON.stringify(entry)}`;
        linux.push(name);
        if (hostedAlways.includes(`${file}:${id}`)) {
          expect(hosted, name).toBe("ubuntu-24.04");
          expect(runner({ LINUX_RUNNER: "shell-pc-linux" }), name).toBe("ubuntu-24.04");
          continue;
        }
        if (hostedAlwaysEitherChip.includes(`${file}:${id}`)) {
          expect(hosted, name).toMatch(/^ubuntu-24\.04(-arm)?$/);
          expect(runner({ LINUX_RUNNER: "shell-pc-linux" }), name).toBe(hosted);
          continue;
        }
        if (hostedAlwaysArm64.includes(`${file}:${id}`)) {
          expect(hosted, name).toBe("ubuntu-24.04-arm");
          expect(runner({ LINUX_RUNNER: "shell-pc-linux" }), name).toBe("ubuntu-24.04-arm");
          continue;
        }
        // INF-2539's audit: one hosted image everywhere, never the moving `ubuntu-latest`.
        expect(hosted, name).toMatch(/^ubuntu-2\d\.04$/);
        expect(runner({ LINUX_RUNNER: "shell-pc-linux" }), name).toBe(
          gate.includes(`${file}:${id}`)
            ? "shell-pc-linux-gate"
            : hosted === "ubuntu-26.04"
              ? "shell-pc-linux-2604"
              : "shell-pc-linux",
        );
        // DOP-251's plan: LINUX_QUEUES moves a kind's jobs to its queue, and
        // every job of another kind, or none, stays where it was, with or
        // without LINUX_RUNNER. An empty variable changes nothing.
        for (const base of [{}, { LINUX_RUNNER: "shell-pc-linux" }] as Record<string, string>[]) {
          expect(runner({ ...base, LINUX_QUEUES: "{}" }), name).toBe(runner(base));
          for (const kind of Object.keys(queues)) {
            const moved = runner({
              ...base,
              LINUX_QUEUES: JSON.stringify({ [kind]: `q-${kind}` }),
            });
            if (queues[kind]?.includes(`${file}:${id}`)) {
              expect(moved, name).toBe(`q-${kind}`);
              queued.add(`${kind} ${file}:${id}`);
            } else expect(moved, name).toBe(runner(base));
          }
        }
      }
    }
  }
  expect([...queued].toSorted()).toEqual(
    Object.entries(queues)
      .flatMap(([kind, jobs]) => jobs.map((job) => `${kind} ${job}`))
      .toSorted(),
  );
  // The jobs the plan named, so a job the check could not read is not missed.
  for (const job of [
    "linux-packages.yml:build",
    "linux-packages.yml:check",
    ...hostedAlwaysArm64,
    ...gate,
    ...hostedAlways,
  ])
    expect(
      linux.some((name) => name.startsWith(`${job} `)),
      job,
    ).toBe(true);
});

/**
 * INF-5171: a requested fresh-start sweep (suite alone) runs alone only the
 * later tests of a spec file that shares one app (scripts/e2e-alone.ts), and
 * no journey whose far computer is this one shares one, so its four jobs
 * hold none and may take the journeys kind's queue. A far journey that comes
 * to share one app needs its fresh-start job kept on LINUX_RUNNER as the full
 * sweep's group is.
 */
it("leaves every journey whose far computer is this one out of the fresh-start sweep", () => {
  const shared = FAR_LINUX_JOURNEYS.filter((file) =>
    sharesOneApp(readFileSync(join(root, "tests/e2e", file), "utf8")),
  );
  expect(shared).toEqual([]);
});

/**
 * INF-2430's plan, piece 1 (captain: "move the linux jobs to hosted now"):
 * a caller that passes `hosted` runs the Linux package jobs on GitHub's hosted
 * ubuntu-24.04, and the Ubuntu 26.04 package check on ubuntu-26.04, whatever
 * LINUX_RUNNER says, and one that names a release runner runs them there. A
 * request passes neither and keeps today's labels.
 */
describe("the Linux package jobs' machines", () => {
  type Job = {
    "runs-on"?: string;
    strategy?: { matrix?: { include?: Array<Record<string, string>> } };
  };
  const { jobs, on } = loadYamlFile(".github/upstream-workflows/linux-packages.yml") as {
    jobs: Record<string, Job>;
    on: Record<string, { inputs?: Record<string, unknown> } | null>;
  };
  const pc = { LINUX_RUNNER: "shell-pc-linux" };
  const placed = (inputs: Record<string, unknown>, vars: Record<string, string>) => ({
    build: workflowValue(jobs.build?.["runs-on"] ?? "", { inputs, vars }),
    packages: (jobs.check?.strategy?.matrix?.include ?? []).map((matrix) =>
      workflowValue(jobs.check?.["runs-on"] ?? "", { matrix, inputs, vars }),
    ),
  });
  const everyCheck = (label: (runner: string) => string) =>
    (jobs.check?.strategy?.matrix?.include ?? []).map((matrix) => label(matrix.runner ?? ""));
  const hosted = { build: "ubuntu-24.04", packages: everyCheck((runner) => runner) };

  it("runs a hosted call's jobs on GitHub's hosted Ubuntu, whatever the variable says", () => {
    for (const vars of [pc, {}]) expect(placed({ hosted: true }, vars)).toEqual(hosted);
    expect(hosted.packages).toContain("ubuntu-26.04");
  });

  it("runs a call that names a release runner there", () => {
    const release_runner = "shell-pc-linux-release";
    expect(placed({ hosted: true, release_runner }, pc)).toEqual({
      build: release_runner,
      packages: everyCheck((runner) =>
        runner === "ubuntu-26.04" ? `${release_runner}-2604` : release_runner,
      ),
    });
  });

  it("keeps a request's jobs on today's labels, and offers it no hosted input", () => {
    expect(placed({}, pc)).toEqual({
      build: "shell-pc-linux",
      packages: everyCheck((runner) =>
        runner === "ubuntu-26.04" ? "shell-pc-linux-2604" : "shell-pc-linux",
      ),
    });
    expect(placed({}, {})).toEqual(hosted);
    expect(on.workflow_dispatch?.inputs ?? {}).not.toHaveProperty("hosted");
  });
});

/**
 * INF-6155's answer: the unsigned Windows installer reads no secret, so its build
 * runs on GitHub's hosted Windows, while the fresh Windows 11 check stays on the
 * project's own machine.
 */
describe("windows.yml's runners", () => {
  type Job = { "runs-on"?: string; with?: Record<string, string> };
  const { jobs } = loadYamlFile(".github/upstream-workflows/windows.yml") as {
    jobs: Record<string, Job>;
  };
  const runner = (
    id: string,
    vars: Record<string, string>,
    hosted = false,
    inputs: Record<string, unknown> = {},
  ) => workflowValue(jobs[id]?.["runs-on"] ?? "", { vars, inputs: { hosted, ...inputs } });

  it("builds on hosted Windows unless a place is named, and always when hosted", () => {
    expect(runner("build", {})).toBe("windows-2025");
    expect(runner("build", { WINDOWS_RUNNER: "shell-pc-windows" })).toBe("shell-pc-windows");
    expect(runner("build", { WINDOWS_RUNNER: "shell-pc-windows" }, true)).toBe("windows-2025");
  });

  it.each(["check", "update"])(
    "runs %s on the clean Windows 11 machine whatever else is set",
    (id) => {
      expect(runner(id, {})).toBe("shell-pc-win11");
      expect(runner(id, { WINDOWS_CLEAN_RUNNER: "clean" })).toBe("clean");
    },
  );

  /**
   * The PC's placement service starts a release's fresh Windows 11 jobs first,
   * then a merge batch's, then every other run's, and each needs a label of its
   * own, since GitHub gives a new runner the oldest job of its label.
   */
  it.each(["check", "update"])(
    "asks for %s's own label for a publishing release and a merge batch",
    (id) => {
      const at = (passed: string) => runner(id, {}, false, { queue: passed });
      expect(at("release")).toBe("shell-pc-win11-release");
      expect(at("batch")).toBe("shell-pc-win11-batch");
      // A request names no queue.
      expect(runner(id, {})).toBe("shell-pc-win11");
      // The variable still names the one place every queue's job goes.
      for (const passed of ["release", "batch"])
        expect(runner(id, { WINDOWS_CLEAN_RUNNER: "clean" }, false, { queue: passed })).toBe(
          "clean",
        );
    },
  );

  // The captain's "i want the full priority order to be respected, not just one urgent lane": a request names its
  // task's priority, and each priority but normal has a queue of its own.
  it.each(["check", "update"])("sends %s to its request's own priority queue", (id) => {
    const MAC_QUEUES = JSON.stringify({
      windows_11_urgent: "shell-pc-win11-urgent",
      windows_11_high: "shell-pc-win11-high",
      windows_11_low: "shell-pc-win11-low",
    });
    const at = (inputs: Record<string, unknown>, vars: Record<string, string> = { MAC_QUEUES }) =>
      runner(id, vars, false, inputs);
    expect(at({ priority: "urgent" })).toBe("shell-pc-win11-urgent");
    expect(at({ priority: "high" })).toBe("shell-pc-win11-high");
    expect(at({ priority: "normal" })).toBe("shell-pc-win11");
    expect(at({ priority: "low" })).toBe("shell-pc-win11-low");
    expect(at({})).toBe("shell-pc-win11");
    // A priority no queue is named for waits in the ordinary queue, with the variable set or not.
    for (const vars of [{}, { MAC_QUEUES: "{}" }] as Record<string, string>[])
      expect(at({ priority: "urgent" }, vars)).toBe("shell-pc-win11");
    // A release's and a merge batch's calls keep their own queues.
    expect(at({ queue: "release" })).toBe("shell-pc-win11-release");
    expect(at({ queue: "batch" })).toBe("shell-pc-win11-batch");
  });

  it("offers a Windows request the four priorities, normal unless it names one, and a call none", () => {
    const { on } = loadYamlFile(".github/upstream-workflows/windows.yml") as {
      on: Record<"workflow_dispatch" | "workflow_call", { inputs: Record<string, unknown> }>;
    };
    expect(on.workflow_dispatch.inputs.priority).toMatchObject({
      type: "choice",
      options: ["urgent", "high", "normal", "low"],
      default: "normal",
    });
    expect(on.workflow_call.inputs).not.toHaveProperty("priority");
  });
});
