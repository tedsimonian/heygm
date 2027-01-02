import { describe, expect, it } from "vitest";
import { loadYamlFile, workflowValue } from "./helpers/releaseWorkflows.ts";

// INF-16142's fix 3: a call of windows.yml that names tests runs those files
// alone (scripts/unit-repeats.ts --windows lists the ones a change reaches),
// and every other call and request builds the app and runs every listed test.
describe("windows.yml's named tests", () => {
  type Step = { name?: string; if?: string; env?: Record<string, string> };
  const windows = loadYamlFile(".github/upstream-workflows/windows.yml").jobs as Record<
    string,
    { if?: string; steps?: Step[] }
  >;
  const registry = "src/core/policy/readPolicy.registry.integration.test.ts";
  const tests = windows.tests?.steps ?? [];
  const listedRun = tests.find((step) => step.name === "Run each Windows-only test");
  const named = tests.find((step) => step.env?.TESTS !== undefined);

  it("runs only the named files and builds nothing when a call names them", () => {
    const call = { inputs: { tests: registry } };
    expect(workflowValue(windows.build?.if ?? "", call)).toBe(false);
    expect(workflowValue(listedRun?.if ?? "true", call)).toBe(false);
    expect(workflowValue(named?.if ?? "", call)).toBe(true);
  });

  it.each([
    ["a call that names none", { inputs: { tests: "" } }],
    ["a request by hand", { inputs: {} }],
  ])("runs every listed test and the build for %s", (_kind, call) => {
    expect(workflowValue(windows.build?.if ?? "", call)).toBe(true);
    expect(workflowValue(listedRun?.if ?? "true", call)).toBe(true);
    expect(workflowValue(named?.if ?? "", call)).toBe(false);
  });
});
