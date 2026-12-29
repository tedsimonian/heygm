import { appendFileSync, existsSync, readdirSync, readFileSync } from "node:fs";
import { join, posix, resolve } from "node:path";
import { fileURLToPath } from "node:url";

/**
 * Reads what a night's parts played (.github/workflows/nightly-window.yml,
 * docs/testing/nightly-window.md) and says what is new.
 *
 *   node scripts/nightly-window.ts --results <folder> --parts <count> [--known <file>]
 *
 * `--known` names a system's own list of known failures; Linux has KNOWN_FILE.
 * The folder holds one folder a part, each with Playwright's result.json. The
 * night fails when a test outside the known list failed, or a part left no
 * whole result. A test on the list that failed again is named and stops
 * nothing, so a red night always means something new broke. A listed test that
 * passed is named too, so it comes off the list, which only gets shorter.
 */

type Spec = { title: string; file: string; tests: { projectName: string; status: string }[] };
type Suite = { title?: string; specs?: Spec[]; suites?: Suite[] };
export type Report = { suites?: Suite[]; errors?: { message?: string }[] };
export type Known = Record<string, string[]>;
export type Night = {
  passed: number;
  skipped: number;
  unsteady: string[];
  broken: string[];
  known: string[];
  mended: string[];
  /** Why a part's result cannot be trusted whole. */
  cut: string[];
};

export const KNOWN_FILE = fileURLToPath(
  new URL("../tests/e2e/nightly-known.json", import.meta.url),
);

const NAME = " › ";
/** Playwright names a file by its path from here. */
const TESTS = "tests/e2e";

export function judge(parts: ReadonlyMap<string, Report>, expected: number, known: Known): Night {
  const night: Night = {
    passed: 0,
    skipped: 0,
    unsteady: [],
    broken: [],
    known: [],
    mended: [],
    cut: [],
  };
  const listed = new Set(
    Object.entries(known).flatMap(([file, titles]) => titles.map((title) => file + NAME + title)),
  );
  const visit = (suite: Suite, within: string[]) => {
    for (const spec of suite.specs ?? [])
      for (const test of spec.tests) {
        const name = [posix.join(TESTS, spec.file), ...within, spec.title].join(NAME);
        if (test.status === "skipped") night.skipped += 1;
        else if (test.status === "unexpected")
          (listed.has(name) ? night.known : night.broken).push(name);
        else {
          night.passed += 1;
          if (test.status === "flaky") night.unsteady.push(name);
          else if (listed.has(name)) night.mended.push(name);
        }
      }
    for (const child of suite.suites ?? []) visit(child, [...within, child.title ?? ""]);
  };
  for (const [part, report] of parts) {
    // A file's own suite is titled by its path, which each spec carries.
    for (const file of report.suites ?? []) visit(file, []);
    for (const error of report.errors ?? [])
      night.cut.push(`${part}: ${(error.message ?? "stopped early").split("\n")[0]}`);
  }
  if (parts.size !== expected)
    night.cut.push(`${parts.size} of ${expected} parts left a result; the others did not finish`);
  return night;
}

export const failed = (night: Night) => night.broken.length > 0 || night.cut.length > 0;

export function words(night: Night, knownFile = "tests/e2e/nightly-known.json"): string {
  const list = (heading: string, names: string[]) =>
    names.length ? [`### ${heading}`, "", ...names.map((name) => `- ${name}`), ""] : [];
  return [
    `${night.passed} passed, ${night.broken.length} newly broken, ${night.known.length} known to be broken, ${night.unsteady.length} passed on a second try, ${night.skipped} skipped.`,
    "",
    ...list("Did not finish", night.cut),
    ...list("Newly broken", night.broken),
    ...list(`Mended: take these off ${knownFile}`, night.mended),
    ...list("Passed on a second try", night.unsteady),
    ...list("Known to be broken", night.known),
  ].join("\n");
}

function readParts(folder: string): Map<string, Report> {
  const parts = new Map<string, Report>();
  if (!existsSync(folder)) return parts;
  for (const part of readdirSync(folder).toSorted()) {
    const file = join(folder, part, "result.json");
    if (existsSync(file)) parts.set(part, JSON.parse(readFileSync(file, "utf8")) as Report);
  }
  return parts;
}

function main(args: string[]): number {
  const value = (flag: string) => args[args.indexOf(flag) + 1] ?? "";
  const expected = Number(value("--parts"));
  if (!args.includes("--results") || !Number.isInteger(expected) || expected < 1) {
    console.error("usage: node scripts/nightly-window.ts --results <folder> --parts <count> [--known <file>]");
    return 2;
  }
  const own = args.includes("--known") ? value("--known") : undefined;
  const known = JSON.parse(readFileSync(own ?? KNOWN_FILE, "utf8")) as Known;
  const night = judge(readParts(value("--results")), expected, known);
  const text = words(night, own);
  console.log(text);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, text);
  for (const name of [...night.cut, ...night.broken])
    if (process.env.GITHUB_ACTIONS) console.log(`::error title=Nightly window tests::${name}`);
  return failed(night) ? 1 : 0;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url))
  process.exitCode = main(process.argv.slice(2));
