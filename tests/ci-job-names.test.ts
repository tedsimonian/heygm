import { readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import releaseConfig from "../packaging/release-source.json" with { type: "json" };
import { legacyJobName, splitLevel, TRIGGERS } from "../scripts/ci-job-names.mjs";
import { runJobNames, type Scenario } from "./helpers/ciJobNames";
import { loadYamlFile } from "./helpers/releaseWorkflows";

// INF-2410's approved scheme (the captain: "i want to distinguish what
// triggered the job and what they check"; scheme "A. Trigger first"): every
// job's name is `Trigger · Purpose (platform or device; group or round)`, and
// a called workflow's jobs carry their caller's trigger on every level.
// Names are evaluated from the workflow files for each trigger that starts them.

const pass = { result: "success" };
const docsPublisher = {
  repository: releaseConfig.repository,
  ref: "refs/heads/main",
  actor: "kunchenguid",
};
const SCENARIOS: { file: string; trigger: string; scenario: Scenario }[] = [
  {
    file: "ios-release.yml",
    trigger: "Requested TestFlight",
    scenario: {
      github: { event_name: "workflow_dispatch" },
      inputs: { version: "0.2.0" },
      needs: {
        resolve: { ...pass, outputs: { mode: "release" } },
        phone: pass,
        testflight: pass,
        availability: pass,
      },
    },
  },
  {
    file: "ios-release.yml",
    trigger: "Requested TestFlight status",
    scenario: {
      github: { event_name: "workflow_dispatch" },
      inputs: { version: "0.2.0", check_build: "41.1" },
      needs: { resolve: { ...pass, outputs: { mode: "status" } }, availability: pass },
    },
  },
  ...[{}, { waits: true }, { evidence_run: "41700000002" }].map((inputs) => ({
    file: "phone.yml",
    trigger: "Manual request",
    scenario: {
      github: { event_name: "workflow_dispatch" },
      inputs,
    },
  })),
  {
    file: "linux-packages.yml",
    trigger: "Manual request",
    scenario: { github: { event_name: "workflow_dispatch" } },
  },
  // One round, and three side by side on the one installer.
  ...["[1]", "[1,2,3]"].map((rounds) => ({
    file: "windows.yml",
    trigger: "Manual request",
    scenario: {
      github: { event_name: "workflow_dispatch" },
      needs: {
        build: {
          result: "success",
          outputs: {
            rounds,
            round_count: String(JSON.parse(rounds).length),
            checks: '["card-overlay-windows","installed-windows"]',
          },
        },
      },
    },
  })),
  // The Android check on request: its build job, its chooser and two dealt emulator jobs.
  {
    file: "android.yml",
    trigger: "Manual request",
    scenario: {
      github: { event_name: "workflow_dispatch" },
      inputs: { journeys: true },
      needs: {
        request: {
          result: "success",
          outputs: {
            count: "2",
            jobs: JSON.stringify([
              {
                number: 1,
                parts: "words",
                classes: "com.heygm.app.journeys.WordsOnDeviceJourney",
              },
              {
                number: 2,
                parts: "join-read",
                classes: "com.heygm.app.journeys.JoinAndReadJourney",
              },
            ]),
          },
        },
      },
    },
  },
  // The Android check's cache refill on main (android-cache.yml): a push that changes what Gradle downloads, its weekly
  // run and a request, each calling android.yml's build job alone, here a fill that failed, whose Gradle cache the
  // last job discards.
  ...(
    [
      ["Main push", "push"],
      ["Weekly", "schedule"],
      ["Manual request", "workflow_dispatch"],
    ] as const
  ).map(([trigger, event_name]) => ({
    file: "android-cache.yml",
    trigger,
    scenario: {
      github: { event_name, sha: "a".repeat(40) },
      needs: { fill: { result: "failure" } },
    },
  })),
  // The check images' fill (check-images.yml, docs/linux-packages.md "The images"): a push that changes what a check
  // installs, its daily run and a request.
  ...(
    [
      ["Main push", "push"],
      ["Daily", "schedule"],
      ["Manual request", "workflow_dispatch"],
    ] as const
  ).map(([trigger, event_name]) => ({
    file: "check-images.yml",
    trigger,
    scenario: { github: { event_name } },
  })),
  {
    file: "android.yml",
    trigger: "Manual request",
    scenario: { github: { event_name: "workflow_dispatch" }, inputs: { parts: "play-listing" } },
  },
  // The Android app's Play release (android-release.yml, docs/android.md "Releases on Google Play"): an upload, whose
  // call of android.yml runs every journey part, and a move.
  {
    file: "android-release.yml",
    trigger: "Requested Play upload",
    scenario: {
      github: { event_name: "workflow_dispatch" },
      inputs: { version: "0.1.0", move: "none" },
      needs: {
        resolve: { result: "success", outputs: { mode: "upload" } },
        lane: { result: "success" },
        bundle: { result: "success" },
        internal: { result: "success" },
        request: {
          result: "success",
          outputs: {
            count: "1",
            jobs: JSON.stringify([
              {
                number: 1,
                parts: "words",
                classes: "com.heygm.app.journeys.WordsOnDeviceJourney",
              },
            ]),
          },
        },
      },
    },
  },
  {
    file: "android-release.yml",
    trigger: "Requested Play move",
    scenario: {
      github: { event_name: "workflow_dispatch" },
      inputs: { version: "0.1.0", move: "closed", build: "3" },
      needs: { resolve: { result: "success", outputs: { mode: "closed" } } },
    },
  },
  {
    file: "appimage-relaunch.yml",
    trigger: "Manual request",
    scenario: { github: { event_name: "workflow_dispatch" } },
  },
  {
    file: "wsl.yml",
    trigger: "Manual request",
    scenario: { github: { event_name: "workflow_dispatch" } },
  },
  // The docs site's check (docs/docs-site.md, "The check").
  {
    file: "docs-site.yml",
    trigger: "Pull request",
    scenario: { github: { event_name: "pull_request" } },
  },
  {
    file: "docs-site.yml",
    trigger: "Branch push",
    scenario: { github: { event_name: "push" }, inputs: { trigger: "Branch push" } },
  },
  // The docs site's publish run (docs/docs-site.md, "Publishing"), on main
  // by the operator it is limited to.
  {
    file: "docs-site-publish.yml",
    trigger: "Main push",
    scenario: { github: { event_name: "push", ...docsPublisher } },
  },
  {
    file: "docs-site-publish.yml",
    trigger: "Manual request",
    scenario: { github: { event_name: "workflow_dispatch", ...docsPublisher } },
  },
  {
    file: "docs-site-publish.yml",
    trigger: "Requested stable",
    scenario: {
      github: {
        event_name: "workflow_run",
        ...docsPublisher,
        event: { workflow_run: { conclusion: "success", head_branch: "main" } },
      },
    },
  },
  // The check-file flag (check-file-flag.yml, docs/public-ci.md "Outside
  // contributors"): an outside pull request, and a run started by hand.
  {
    file: "check-file-flag.yml",
    trigger: "Pull request",
    scenario: { github: { event_name: "pull_request_target" } },
  },
  {
    file: "check-file-flag.yml",
    trigger: "Manual request",
    scenario: { github: { event_name: "workflow_dispatch" } },
  },
  // The failed-check note (failed-checks.yml, docs/public-ci.md "Outside
  // contributors"): a check workflow finishing for an outside pull request,
  // and a dry run started by hand.
  {
    file: "failed-checks.yml",
    trigger: "Pull request",
    scenario: {
      github: {
        event_name: "workflow_run",
        repository: "tedsimonian/heygm",
        event: {
          workflow_run: {
            event: "pull_request",
            head_repository: { full_name: "octo-contributor/heygm" },
          },
        },
      },
    },
  },
  {
    file: "failed-checks.yml",
    trigger: "Manual request",
    scenario: { github: { event_name: "workflow_dispatch" } },
  },
  // The Careful review check (careful-review-check.yml, docs/public-ci.md
  // "The Careful review check"): an outside pull request, and a run started by hand.
  {
    file: "careful-review-check.yml",
    trigger: "Pull request",
    scenario: { github: { event_name: "pull_request_target" } },
  },
  {
    file: "careful-review-check.yml",
    trigger: "Manual request",
    scenario: { github: { event_name: "workflow_dispatch" } },
  },
  // The triage mark (triage-mark.yml, docs/public-ci.md "Intake"): any new
  // comment but the bot's own.
  {
    file: "triage-mark.yml",
    trigger: "New comment",
    scenario: {
      github: { event_name: "issue_comment", event: { comment: { user: { login: "someone" } } } },
    },
  },
  // GitHub's side of intake (intake-shadow.yml, docs/public-ci.md "Intake"): a
  // new issue, a new comment, its 30-minute timer and a run started by hand,
  // each with one listed batch, sending on and an issue handed over, so the
  // batch, posting and hand-off jobs are named too.
  ...(
    [
      ["New issue", "issues"],
      ["New comment", "issue_comment"],
      ["Every 30 minutes", "schedule"],
      ["Manual request", "workflow_dispatch"],
    ] as const
  ).map(([trigger, event_name]) => ({
    file: "intake-shadow.yml",
    trigger,
    scenario: {
      github: { event_name, ref: "refs/heads/main" },
      needs: {
        list: { ...pass, outputs: { batches: '[{"index":1,"items":"330,350"}]', posts: "true" } },
        post: { ...pass, outputs: { owed: "true" } },
      },
    },
  })),
  // The registry (registry.yml and registry-upkeep.yml, docs/public-ci.md "The
  // registry"): a listing pull request and a run by hand, each with a listing
  // to review, and the upkeep's issue, comment, timers and start by hand.
  ...(
    [
      ["Pull request", "pull_request_target"],
      ["Manual request", "workflow_dispatch"],
    ] as const
  ).map(([trigger, event_name]) => ({
    file: "registry.yml",
    trigger,
    scenario: {
      github: { event_name },
      needs: {
        check: { ...pass, outputs: { action: "review" } },
        reserve: { ...pass, outputs: { go: "review" } },
        review: pass,
      },
    },
  })),
  ...(
    [
      [
        "New issue",
        { event_name: "issues", event: { issue: { labels: [{ name: "listing report" }] } } },
      ],
      [
        "New comment",
        {
          event_name: "issue_comment",
          event: { issue: { pull_request: { url: "u" } }, comment: { body: "/appeal" } },
        },
      ],
      ["Hourly", { event_name: "schedule", event: { schedule: "41 * * * *" } }],
      ["Daily", { event_name: "schedule", event: { schedule: "17 10 * * *" } }],
      [
        "Agreement check",
        { event_name: "workflow_run", event: { workflow_run: { conclusion: "success" } } },
      ],
      ["Manual request", { event_name: "workflow_dispatch" }],
    ] as const
  ).map(([trigger, github]) => ({ file: "registry-upkeep.yml", trigger, scenario: { github } })),
  // The list of handed-over issues (intake-handoff.yml, docs/public-ci.md
  // "Intake"): intake-shadow.yml starts it on main.
  {
    file: "intake-handoff.yml",
    trigger: "Handed over",
    scenario: { github: { event_name: "workflow_dispatch", ref: "refs/heads/main" } },
  },
  // The reproduce lab's reader (intake-lab.yml, docs/public-ci.md "Intake"):
  // its 30-minute timer, and a run started by hand.
  ...(
    [
      ["Every 30 minutes", "schedule"],
      ["Manual request", "workflow_dispatch"],
    ] as const
  ).map(([trigger, event_name]) => ({
    file: "intake-lab.yml",
    trigger,
    scenario: { github: { event_name, ref: "refs/heads/main" } },
  })),
  // The waiting-on-author timer (waiting-on-author.yml, docs/public-ci.md
  // "Intake"): its daily run, and a run started by hand.
  {
    file: "waiting-on-author.yml",
    trigger: "Daily",
    scenario: { github: { event_name: "schedule" } },
  },
  {
    file: "waiting-on-author.yml",
    trigger: "Manual request",
    scenario: { github: { event_name: "workflow_dispatch" } },
  },
  // The daily phone check of main (docs/testing/daily-phone-run.md): its daily run, a run started by hand, and the
  // reading its last job asks for.
  ...(
    [
      ["Daily", "schedule"],
      ["Manual request", "workflow_dispatch"],
    ] as const
  ).map(([trigger, event_name]) => ({
    file: "phone-daily.yml",
    trigger,
    scenario: {
      github: { event_name },
      needs: { choose: { ...pass, outputs: { run: "true" } }, phone: pass },
    },
  })),
  {
    file: "phone-daily-result.yml",
    trigger: "Manual request",
    scenario: { github: { event_name: "workflow_dispatch" } },
  },
  // The feedback labels (feedback-labels.yml, docs/feedback.md "Triage"): a
  // new issue whose body carries the app's feedback mark.
  {
    file: "feedback-labels.yml",
    trigger: "New issue",
    scenario: {
      github: {
        event_name: "issues",
        event: {
          issue: { body: "Words\n\n<!-- heygm-feedback v1 kind=bug version=1.0.0 -->" },
        },
      },
    },
  },
];

describe("CI job names (INF-2410 scheme A, trigger first)", () => {
  const workflows = readdirSync(
    fileURLToPath(new URL("../.github/upstream-workflows/", import.meta.url)),
  ).filter((file) => file.endsWith(".yml"));
  type Workflow = {
    on: Record<string, { inputs?: Record<string, { required?: boolean; default?: unknown }> }>;
    jobs: Record<
      string,
      {
        name?: string;
        uses?: string;
        with?: Record<string, unknown>;
        outputs?: Record<string, string>;
      }
    >;
  };
  const workflow = (file: string) => loadYamlFile(`.github/upstream-workflows/${file}`) as Workflow;

  it("covers every workflow", () => {
    const called = new Set([
      "android-play-pictures.yml",
      "android-release-launch.yml",
      "mac-installer.yml",
      "mac-update.yml",
    ]);
    const files = workflows.filter((file) => !called.has(file));
    expect(new Set(SCENARIOS.map((each) => each.file))).toEqual(new Set(files));
  });

  // INF-2539's audit: a called workflow's trigger is its caller's to say, on
  // one path. A workflow only a caller starts requires it, with no fallback
  // of its own to drift from the caller's; every call passes it.
  it("takes a called workflow's trigger from its caller alone", () => {
    const callOnly: string[] = [];
    for (const file of workflows) {
      const { on, jobs } = workflow(file);
      const input = on.workflow_call?.inputs?.trigger;
      if (input && Object.keys(on).length === 1) {
        callOnly.push(file);
        expect(input, file).toMatchObject({ required: true });
        expect(input.default, file).toBeUndefined();
      }
      for (const [id, job] of Object.entries(jobs)) {
        if (!job.uses) continue;
        const child = job.uses.replace(/^\.\/\.github\/upstream-workflows\//, "");
        expect(workflow(child).on.workflow_call?.inputs?.trigger, `${file}:${id}`).toBeDefined();
        expect(job.with?.trigger, `${file}:${id}`).toEqual(expect.any(String));
      }
    }
    expect(callOnly.toSorted()).toEqual([
      "android-play-pictures.yml",
      "android-release-launch.yml",
      "mac-installer.yml",
      "mac-update.yml",
    ]);
  });

  it.each(
    SCENARIOS.map(
      (each) =>
        [
          `${each.file}: ${each.trigger} ${JSON.stringify(each.scenario.inputs ?? {})}`,
          each,
        ] as const,
    ),
  )(
    "%s leads every level of every job's name with the trigger that started it",
    (_label, { file, trigger, scenario }) => {
      const names = runJobNames(file, scenario);
      expect(names.length).toBeGreaterThan(0);
      expect(TRIGGERS).toContain(trigger);
      for (const name of names) {
        for (const level of name.split(" / ")) {
          expect(splitLevel(level), name).toMatchObject({ trigger });
        }
      }
      expect(new Set(names).size, names.join("\n")).toBe(names.length);
    },
  );

  it("reads a name from before the scheme as it was, and a partly renamed one as no known job", () => {
    expect(legacyJobName("verify / linux-e2e / journeys (desktop 3/4)")).toBe(
      "verify / linux-e2e / journeys (desktop 3/4)",
    );
    expect(legacyJobName("sweep / mac")).toBe("verify / mac");
    expect(legacyJobName("verify / Main push · Code, build and all test groups (Linux)")).toBe(
      "verify / Main push · Code, build and all test groups (Linux)",
    );
    expect(
      legacyJobName("Someone · Desktop checks / Someone · Code, build and all test groups (Linux)"),
    ).toBe("Someone · Desktop checks / Someone · Code, build and all test groups (Linux)");
  });
});
