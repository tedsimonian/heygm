import { describe, expect, it } from "vitest";
import { loadYamlFile, workflowValue } from "./helpers/releaseWorkflows";

// The owner decides when HeyGM is ready for people (docs/releases.md, "The
// switch"). Until then a merge makes no installer and no release.
type Job = {
  if?: string;
  needs?: string | string[];
  permissions?: Record<string, string>;
  steps?: { uses?: string; run?: string; with?: Record<string, unknown> }[];
};
const workflow = loadYamlFile(".github/workflows/release.yml") as {
  on: Record<string, unknown>;
  permissions: Record<string, string>;
  jobs: Record<string, Job>;
};
const { version, ...rest } = workflow.jobs as Record<string, Job> & { version: Job };

const starts = (switched: string | undefined, run: Record<string, unknown> = {}) =>
  workflowValue(version.if as string, {
    vars: switched === undefined ? {} : { MAKE_INSTALLERS: switched },
    github: {
      repository: "o/heygm",
      event: {
        workflow_run: {
          conclusion: "success",
          event: "push",
          head_branch: "main",
          head_repository: { full_name: "o/heygm" },
          ...run,
        },
      },
    },
  });

describe("the release workflow", () => {
  it("makes nothing until the switch says on", () => {
    expect(starts(undefined)).toBe(false);
    expect(starts("")).toBe(false);
    expect(starts("off")).toBe(false);
    expect(starts("on")).toBe(true);
  });

  it("releases only a push to main whose checks passed", () => {
    expect(starts("on", { conclusion: "failure" })).toBe(false);
    expect(starts("on", { event: "pull_request" })).toBe(false);
    expect(starts("on", { head_branch: "feature/x" })).toBe(false);
    expect(starts("on", { head_repository: { full_name: "stranger/heygm" } })).toBe(false);
    expect(Object.keys(workflow.on)).toEqual(["workflow_run"]);
  });

  it("holds every other job behind the version job", () => {
    for (const [name, job] of Object.entries(rest)) {
      expect([job.needs].flat(), name).toContain("version");
      // A job with always() or !cancelled() would run while the version job is skipped.
      expect(job.if ?? "", name).not.toMatch(/always|cancelled|failure/);
    }
  });

  it("gives the jobs that build a token that can only read", () => {
    expect(workflow.permissions).toEqual({ contents: "read" });
    const writers = Object.entries(workflow.jobs).filter(([, job]) => job.permissions);
    expect(writers.map(([name]) => name)).toEqual(["version", "publish"]);
    for (const job of [rest.windows, rest.linux])
      expect(
        job?.steps?.find((step) => step.uses?.startsWith("actions/checkout"))?.with,
      ).toMatchObject({
        "persist-credentials": false,
      });
  });

  it("tells installed copies and the product page only after the files are public", () => {
    const steps = rest.publish?.steps?.map((step) => step.run ?? "") ?? [];
    const at = (words: string) => steps.findIndex((step) => step.includes(words));
    expect(at("publish.sh")).toBeGreaterThan(-1);
    expect(at("publish-feed.sh")).toBeGreaterThan(at("publish.sh"));
    expect(at("docs.yml")).toBe(steps.length - 1);
  });
});
