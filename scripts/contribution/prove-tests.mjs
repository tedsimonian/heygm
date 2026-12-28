/**
 * Proves that a change's own tests test the change (CONTRIBUTING.md, "Prove it"):
 * they pass three times with it, and at least one fails once the code goes back
 * to how it was. SWE-bench grades fixes the same way, from failing to passing.
 *
 *   node scripts/contribution/prove-tests.mjs --base <commit> --title "fix(...): ..."
 *
 * It puts the old code back in the working copy, runs the tests, then restores
 * the change, so it refuses a working copy with uncommitted edits.
 *
 * GitHub runs a big change in parts (.github/workflows/checks.yml): `--parts`
 * prints their numbers, and `--part 2 --proof <file>` runs one of them. Every
 * part must pass three times with the change. One failing part proves the whole
 * change, so a part writes the file when it has its proof and leaves the
 * verdict to the job that joins them.
 */
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const UNIT_TEST = /\.test\.tsx?$/;
/** Kept from the change while the old code runs: tests, what they lean on, and text. */
const KEPT = /^(?:tests|website|release-notes|docs)\/|\.test\.tsx?$|\.md$|^(?:package\.json|pnpm-lock\.yaml)$/;

/** Splits `git diff --name-status --no-renames` into the tests to run and the code to put back. */
export function plan(nameStatus) {
  const tests = [];
  const changed = [];
  const added = [];
  for (const line of nameStatus.split("\n").filter(Boolean)) {
    const [status, path] = line.split("\t");
    if (UNIT_TEST.test(path) && status !== "D") tests.push(path);
    if (KEPT.test(path)) continue;
    (status === "A" ? added : changed).push(path);
  }
  return { tests, changed, added };
}

/** How many changed test files one computer can run four times in about 45 minutes. */
const TESTS_A_PART = 80;

/** Deals the tests out in turn, so the slow ones of one folder land in different parts. */
export function parts(tests) {
  const count = Math.max(1, Math.ceil(tests.length / TESTS_A_PART));
  return Array.from({ length: count }, (_, part) => tests.filter((_, index) => index % count === part));
}

/** Whether the old code's run proves anything: a named test failed or, for a feature, its code was not there to load. */
export function provesChange(report, type) {
  const failed = report.numFailedTests > 0;
  const notLoaded = report.testResults.some((file) => file.status === "failed" && file.assertionResults.length === 0);
  return failed || (type === "feat" && notLoaded);
}

const git = (...args) => execFileSync("git", args, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });

function run(tests, folder, name) {
  const outputFile = join(folder, `${name}.json`);
  spawnSync(
    process.execPath,
    ["node_modules/vitest/vitest.mjs", "run", "--retry=0", "--reporter=default", "--reporter=json", `--outputFile.json=${outputFile}`, ...tests],
    { stdio: "inherit" },
  );
  // No report means the run never started, which passes nothing and proves nothing.
  if (!existsSync(outputFile)) return { success: false, numFailedTests: 0, testResults: [] };
  return JSON.parse(readFileSync(outputFile, "utf8"));
}

function main(args) {
  const value = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined);
  const type = /^([a-z]+)/.exec(value("--title") ?? "")?.[1];
  const base = git("merge-base", value("--base"), "HEAD").trim();
  const { tests: all, changed, added } = plan(git("diff", "--name-status", "--no-renames", base, "HEAD"));
  const split = parts(all);
  if (args.includes("--parts")) {
    console.log(JSON.stringify(split.map((_, index) => index + 1)));
    return 0;
  }
  const part = value("--part");
  const tests = part === undefined ? all : split[Number(part) - 1];
  if (!tests) {
    console.error(`There is no part ${part}; this change has ${split.length}.`);
    return 1;
  }
  const settled = (words) => {
    const proof = value("--proof");
    if (proof) writeFileSync(proof, `${words}\n`);
    console.log(`\n${words}`);
    return 0;
  };
  if (!tests.length) return settled("No unit test changed, so there is nothing to prove here.");
  if (git("status", "--porcelain", "--untracked-files=no").trim()) {
    console.error("Commit or put away your edits first: this puts old code back for a moment.");
    return 1;
  }
  const folder = mkdtempSync(join(tmpdir(), "heygm-prove-"));
  try {
    for (const round of [1, 2, 3]) {
      if (!run(tests, folder, `with-${round}`).success) {
        console.error(`\nNot proven: the change's own tests failed in round ${round} of 3.`);
        return 1;
      }
    }
    if ((type !== "fix" && type !== "feat") || changed.length + added.length === 0)
      return settled("The changed tests pass three times. This kind of change needs no failing run without it.");
    try {
      if (changed.length) git("checkout", base, "--", ...changed);
      for (const path of added) rmSync(path);
      if (!provesChange(run(tests, folder, "without"), type)) {
        if (part !== undefined) {
          console.log(`\nNo test of part ${part} failed when the change was taken away. Another part must.`);
          return 0;
        }
        console.error("\nNot proven: no test failed when the change was taken away. Test what was broken.");
        return 1;
      }
    } finally {
      git("reset", "--hard", "HEAD");
    }
    return settled("Proven: the tests fail without the change and pass three times with it.");
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) process.exitCode = main(process.argv.slice(2));
