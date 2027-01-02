import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { loadYamlFile, workflowValue } from "./helpers/releaseWorkflows";

// Every merge makes a release page. The owner decides when it also carries
// installers (docs/releases.md, "The switch").
type Job = {
  if?: string;
  needs?: string | string[];
  permissions?: Record<string, string>;
  outputs?: Record<string, string>;
  uses?: string;
  with?: Record<string, string>;
  steps?: { if?: string; uses?: string; run?: string; with?: Record<string, unknown> }[];
};
const workflow = loadYamlFile(".github/workflows/release.yml") as {
  on: Record<string, unknown>;
  permissions: Record<string, string>;
  jobs: Record<string, Job>;
};
const { version, ...rest } = workflow.jobs as Record<string, Job> & { version: Job };

const starts = (run: Record<string, unknown> = {}) =>
  workflowValue(version.if as string, {
    vars: {},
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

/** What the version job tells the others, with the switch as given. */
const needs = (installers: string, built = installers === "true" ? "success" : "skipped") => ({
  version: { outputs: { version: "0.2.0-beta.1", installers } },
  windows: { result: built },
  linux: { result: built },
  mac: { result: built },
});
const publishes = (wanted: ReturnType<typeof needs>) =>
  workflowValue(String(rest.publish?.if).replace("!cancelled()", "true"), { needs: wanted });
/** The commands the publish job runs, with the switch as given. */
const published = (installers: string) =>
  (rest.publish?.steps ?? [])
    .filter((step) => !step.if || workflowValue(step.if, { needs: needs(installers) }) === true)
    .map((step) => step.run ?? step.uses ?? "");

describe("the release workflow", () => {
  it("makes no installer until the switch says on", () => {
    const switched = (vars: Record<string, string>) =>
      String(workflowValue(version.outputs?.installers as string, { vars }));
    for (const off of [{}, { MAKE_INSTALLERS: "" }, { MAKE_INSTALLERS: "off" }])
      expect(switched(off as Record<string, string>)).toBe("false");
    expect(switched({ MAKE_INSTALLERS: "on" })).toBe("true");
    for (const job of [rest.windows, rest.linux, rest.mac]) {
      expect(workflowValue(job?.if as string, { needs: needs("false") })).toBe(false);
      expect(workflowValue(job?.if as string, { needs: needs("true") })).toBe(true);
    }
  });

  it("puts out a page with notes alone, and tells no app and no site, while it is off", () => {
    expect(publishes(needs("false"))).toBe(true);
    const off = published("false").join("\n");
    expect(off).toContain("page-only.sh");
    expect(off).toContain("publish.sh");
    expect(off).toContain("bring-to-main.sh");
    expect(off).not.toMatch(/gather-files|publish-feed|docs\.yml|download-artifact/);
    const on = published("true").join("\n");
    expect(on).toMatch(/gather-files[\s\S]*publish\.sh[\s\S]*publish-feed[\s\S]*docs\.yml/);
    expect(on).not.toContain("page-only.sh");
  });

  it("publishes nothing when a build failed or there is nothing new", () => {
    expect(publishes(needs("true"))).toBe(true);
    expect(publishes(needs("true", "failure"))).toBe(false);
    expect(publishes(needs("true", "skipped"))).toBe(false);
    for (const system of ["windows", "linux", "mac"] as const)
      expect(
        publishes({ ...needs("true"), [system]: { result: "failure" } }),
        `${system} failed`,
      ).toBe(false);
    const nothing = needs("false");
    nothing.version.outputs.version = "";
    expect(publishes(nothing)).toBeFalsy();
  });

  it("builds the Mac files from the release's own version and commit, under the names it gathers", () => {
    const called = rest.mac?.uses?.replace("./", "") as string;
    const mac = loadYamlFile(called) as {
      on: { workflow_call: { inputs: Record<string, unknown> } };
      permissions: Record<string, string>;
      jobs: Record<string, Job>;
    };
    const release = { version: "0.2.0-beta.1", commit: "abc123" };
    const given = Object.fromEntries(
      Object.entries(rest.mac?.with ?? {}).map(([name, value]) => [
        name,
        workflowValue(value, { needs: { version: { outputs: release } } }),
      ]),
    );
    expect(given).toEqual({ version: release.version, ref: release.commit });
    expect(Object.keys(mac.on.workflow_call.inputs).sort()).toEqual(Object.keys(given).sort());
    expect(mac.permissions).toEqual({ contents: "read" });
    const kept = Object.values(mac.jobs)
      .flatMap((job) => job.steps ?? [])
      .find((step) => step.with?.name === "mac-installer")?.with?.path;
    const gathers = readFileSync("scripts/release/gather-files.sh", "utf8");
    for (const kind of ["dmg", "zip"]) {
      expect(kept).toContain(`dist/HeyGM-*-mac-universal.${kind}`);
      expect(gathers).toContain(`$built/HeyGM-$VERSION-mac-universal.${kind}`);
    }
  });

  it("releases only a push to main whose checks passed", () => {
    expect(starts()).toBe(true);
    expect(starts({ conclusion: "failure" })).toBe(false);
    expect(starts({ event: "pull_request" })).toBe(false);
    expect(starts({ head_branch: "feature/x" })).toBe(false);
    expect(starts({ head_repository: { full_name: "stranger/heygm" } })).toBe(false);
    expect(Object.keys(workflow.on)).toEqual(["workflow_run"]);
  });

  it("holds every other job behind the version job", () => {
    for (const [name, job] of Object.entries(rest)) {
      expect([job.needs].flat(), name).toContain("version");
      // Without a version, no job runs.
      expect(job.if ?? "", name).toContain("needs.version.outputs.version");
      expect(job.if ?? "", name).not.toMatch(/always|failure/);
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
