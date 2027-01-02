import { spawnSync } from "node:child_process";
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { expect, it, vi } from "vitest";
import { scratchDir } from "./helpers/scratchDirs";

/**
 * An earlier task's finding: a failed check showed only "Process completed with exit
 * code 1." in GitHub's summary, because the journeys' and the timed unit
 * groups' reporters print the reason only into the log (docs/testing.md, "A
 * failed check says why"). Each case runs the real configuration, as a check
 * inside GitHub Actions runs it, over one failing test, and reads the error
 * line GitHub turns into the summary's annotation. The last cases run the
 * merge batch's own stop steps, whose twenty failures used to bury the one
 * real failure.
 */

// One Playwright or Vitest start a case: a Mac fastest 0.6 s; docs/test-cohorts.md holds the row.
vi.setConfig({ testTimeout: 15_000 });

const env = (extra: Record<string, string>): NodeJS.ProcessEnv => {
  const out: NodeJS.ProcessEnv = { ...process.env, CI: "true", GITHUB_ACTIONS: "true", ...extra };
  delete out.PLAYWRIGHT_JSON_OUTPUT_FILE;
  delete out.VITEST;
  delete out.VITEST_WORKER_ID;
  delete out.VITEST_POOL_ID;
  return out;
};

it("names a failed journey's file and reason in an error line inside GitHub Actions", () => {
  const dir = scratchDir("heygm-annotations-journey-");
  writeFileSync(join(dir, "package.json"), JSON.stringify({ type: "module" }));
  const testModule = join(process.cwd(), "node_modules/@playwright/test/index.mjs");
  // Named after an application suite, so the real lanes place it.
  writeFileSync(
    join(dir, "view.spec.ts"),
    `import { test, expect } from ${JSON.stringify(testModule)};
test('shows the card', () => expect('closed').toBe('open'));\n`,
  );
  mkdirSync(join(dir, "output"));
  const config = join(dir, "playwright.config.ts");
  // The real configuration's reporters, less its JSON file under the run folder.
  writeFileSync(
    config,
    `import config from ${JSON.stringify(join(process.cwd(), "playwright.config.ts"))};
    import { E2E_PROJECTS } from ${JSON.stringify(join(process.cwd(), "tests/e2e/lanes.ts"))};
    export default { ...config, testDir: ${JSON.stringify(dir)}, globalSetup: undefined, globalTimeout: 0,
      tsconfig: ${JSON.stringify(join(process.cwd(), "tsconfig.node.json"))},
      projects: E2E_PROJECTS.filter((project) => project.name !== 'styles'),
      reporter: config.reporter.filter(([name]) => name !== 'json'),
      outputDir: ${JSON.stringify(join(dir, "output"))} };`,
  );
  const run = spawnSync(
    process.execPath,
    ["node_modules/@playwright/test/cli.js", "test", "--config", config],
    { encoding: "utf8", env: env({}) },
  );
  expect(run.status, run.stdout + run.stderr).toBe(1);
  const line = run.stdout.split("\n").find((text) => text.startsWith("::error "));
  expect(line, run.stdout).toMatch(/^::error file=.*view\.spec\.ts,title=.*shows the card/);
  expect(line).toContain("closed");
});

it("names a failed unit test's file and reason in an error line when the run also writes its timing file", () => {
  const dir = scratchDir("heygm-annotations-unit-");
  const file = join(dir, "sum.test.ts");
  writeFileSync(
    file,
    `import { expect, it } from "vitest";
it("adds two numbers", () => expect(2 + 2).toBe(5));\n`,
  );
  const config = join(dir, "vitest.config.ts");
  // The real configuration's reporters, over this one file alone.
  writeFileSync(
    config,
    `import config from ${JSON.stringify(join(process.cwd(), "vitest.config.ts"))};
    export default { ...config, test: { reporters: config.test.reporters, root: ${JSON.stringify(dir)},
      include: ["sum.test.ts"] } };`,
  );
  const timing = join(dir, "timing.json");
  const run = spawnSync(
    process.execPath,
    ["node_modules/vitest/vitest.mjs", "run", "--config", config],
    { encoding: "utf8", env: env({ HEYGM_TEST_TIMING_FILE: timing }) },
  );
  expect(run.status, run.stdout + run.stderr).toBe(1);
  const line = run.stdout.split("\n").find((text) => text.startsWith("::error "));
  expect(line, run.stdout + run.stderr).toMatch(/^::error file=.*sum\.test\.ts,.*adds two numbers/);
  expect(line).toContain("expected 4 to be 5");
});

it("names a generated file out of step and the command that refreshes it, in the real generator's check", () => {
  // The runbook fallback's generator and what it reads, at their places in a scratch tree.
  const dir = scratchDir("heygm-annotations-generated-");
  for (const file of [
    "scripts/generate-runbook-fallback.ts",
    "scripts/github-errors.ts",
    "resources/runbooks/care/radar.md",
    "resources/runbooks/delivery/studio.md",
    "resources/runbooks/naming/guide.md",
    "resources/runbooks/testing/studio.md",
    "src/core/runbooks/fallback.generated.ts",
  ]) {
    mkdirSync(dirname(join(dir, file)), { recursive: true });
    copyFileSync(file, join(dir, file));
  }
  const check = () =>
    spawnSync(process.execPath, ["scripts/generate-runbook-fallback.ts", "--check"], {
      cwd: dir,
      encoding: "utf8",
      env: env({}),
    });
  expect(check().status).toBe(0);
  // A Markdown edit committed without running the generator.
  writeFileSync(
    join(dir, "resources/runbooks/naming/guide.md"),
    `${readFileSync(join(dir, "resources/runbooks/naming/guide.md"), "utf8")}\nOne more rule.\n`,
  );
  const stale = check();
  expect(stale.status).toBe(1);
  expect(stale.stderr.split("\n")[0]).toBe(
    "::error file=src/core/runbooks/fallback.generated.ts,title=Generated file out of step::src/core/runbooks/fallback.generated.ts: out of step with its generator; run node scripts/generate-runbook-fallback.ts and commit the result",
  );
});
