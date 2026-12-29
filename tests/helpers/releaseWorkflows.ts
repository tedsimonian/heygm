import { spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { compileFunction, constants } from "node:vm";
import { data, Evaluator, Lexer, Parser } from "@actions/expressions";
import { expect } from "vitest";
import { SIGNING_TEAMS } from "../../scripts/release-signing-team.ts";
import { hostEnv } from "../../src/core/hostEnv";
import { scratchDir } from "./scratchDirs";

/**
 * INF-2267: shared by the workflow contract tests (tests/workflow-*.test.ts)
 * and behavioral alpha-handoff tests. The packaging, signing, and release
 * files ARE the shipping contract, so their invariants are asserted from
 * the real files; a failed check is the gate working. Each contract test
 * names the workflow paths it reads itself, so a change to a workflow
 * selects it (scripts/unit-reach.ts reads literal paths, never this file's).
 */
export const root = resolve(fileURLToPath(new URL("../../", import.meta.url)));
export const read = (path: string) => readFileSync(join(root, path), "utf8");
const require = createRequire(import.meta.url);

/** YAML parser electron-builder uses for electron-builder.yml. */
export function loadYamlFile(path: string): Record<string, unknown> {
  const yaml = createRequire(require.resolve("electron-builder/package.json"))("js-yaml") as {
    load: (input: string) => unknown;
  };
  const parsed = yaml.load(read(path));
  if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error(`${path} did not parse as a mapping`);
  }
  return parsed as Record<string, unknown>;
}

/** A workflow `if:` or `${{ }}` value, evaluated as GitHub Actions does, as plain JSON. */
export function workflowValue(
  value: string,
  contexts: Record<string, unknown>,
  status: Record<"success" | "failure" | "always" | "cancelled", boolean> = {
    success: true,
    failure: false,
    always: true,
    cancelled: false,
  },
): unknown {
  // A job's `needs` holds only the jobs a scenario gives: an expression that
  // reads another job's outputs, such as verify.yml's lanes from its request
  // job, reads them unset rather than failing to parse.
  contexts = { needs: {}, ...contexts };
  const expression = value.trim().replace(/^\$\{\{\s*([\s\S]*?)\s*\}\}$/, "$1");
  const functions = Object.entries(status).map(([name, result]) => ({
    name,
    minArgs: 0,
    maxArgs: 0,
    call: () => new data.BooleanData(result),
  }));
  const ast = new Parser(
    new Lexer(expression).lex().tokens,
    Object.keys(contexts),
    functions,
  ).parse();
  const context = JSON.parse(JSON.stringify(contexts), data.reviver) as data.Dictionary;
  const result = new Evaluator(ast, context, new Map(functions.map((f) => [f.name, f]))).evaluate();
  return JSON.parse(JSON.stringify(result, data.replacer));
}

/**
 * Whether a job's `if:` lets it start, as GitHub reads it: a condition that
 * calls no status function is read as `success() && (condition)`, so it
 * fails whenever a job before it, even one it does not name, did not pass.
 */
export function jobStarts(
  condition: string,
  contexts: Record<string, unknown>,
  status: Record<"success" | "failure" | "always" | "cancelled", boolean>,
): boolean {
  const expression = condition.trim().replace(/^\$\{\{\s*([\s\S]*?)\s*\}\}$/, "$1");
  const checked = /\b(success|failure|always|cancelled)\s*\(/.test(expression)
    ? expression
    : `success() && (${expression})`;
  return Boolean(workflowValue(checked, contexts, status));
}

/** A string carrying `${{ }}` expressions, interpolated as GitHub Actions does. */
export function workflowString(template: string, contexts: Record<string, unknown>): string {
  return template.replace(/\$\{\{\s*([\s\S]*?)\s*\}\}/g, (_match, expression: string) => {
    const value = workflowValue(expression, contexts);
    return value === null ? "" : String(value);
  });
}

/**
 * An actions/github-script body as a function of `parameters`, run with
 * Node's real module loader so its `await import(...)` of a checked-out
 * script works; Vitest's realm installs no loader on a constructed function.
 */
export function githubScript(
  script: string,
  parameters: string[],
): (...args: unknown[]) => Promise<unknown> {
  return compileFunction(`return (async () => {\n${script}\n})()`, parameters, {
    importModuleDynamically: constants.USE_MAIN_CONTEXT_DEFAULT_LOADER,
  }) as (...args: unknown[]) => Promise<unknown>;
}

/** INF-2259: execute the real dispatch shell, recording only its expensive command. */
export function recordedWorkflowCall(
  command: string,
  environment: Record<string, string>,
): string[] {
  const folder = scratchDir("heygm-workflow-call-");
  const home = join(folder, "home");
  const bin = join(folder, "bin");
  const log = join(folder, "command");
  mkdirSync(home);
  mkdirSync(bin);
  for (const program of ["node", "scripts/virtual-mac/phone.sh"]) {
    const path = join(program.includes("/") ? folder : bin, program);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(
      path,
      `#!/bin/sh\nprintf '%s\\n' ${JSON.stringify(program)} "$@" > "$COMMAND_LOG"\n`,
      { mode: 0o755 },
    );
  }
  const result = spawnSync("bash", ["--noprofile", "--norc", "-e", "-c", command], {
    cwd: folder,
    env: {
      ...hostEnv(),
      HOME: home,
      CFFIXED_USER_HOME: home,
      PATH: `${bin}:${hostEnv().PATH}`,
      RUNNER_TEMP: folder,
      COMMAND_LOG: log,
      ...environment,
    },
    encoding: "utf8",
  });
  expect(result.status, result.stderr).toBe(0);
  return readFileSync(log, "utf8").trim().split("\n");
}

export function isCheckout(step: { uses?: string; run?: string }): boolean {
  return (
    Boolean(step.uses?.startsWith("actions/checkout@")) ||
    /\bgit init (-q|--quiet) \.\n/.test(step.run ?? "")
  );
}

/**
 * A job's steps when GitHub takes its token at every checkout: a checkout's
 * wait and its second try run only once it failed, so they are left out
 * (docs/testing.md, "GitHub refusing a job's token";
 * tests/workflow-hygiene.test.ts holds every checkout of main's check and a
 * release to them).
 */
export function firstTry<S extends { id?: string; if?: string; uses?: string; run?: string }>(
  steps: S[],
): S[] {
  const checkouts = new Set(
    steps.flatMap((step) => (step.id && isCheckout(step) ? [step.id] : [])),
  );
  return steps.filter((step) => {
    const after = /^\$\{\{ !cancelled\(\) && steps\.([\w-]+)\.outcome == 'failure' \}\}$/.exec(
      step.if ?? "",
    )?.[1];
    return after === undefined || !checkouts.has(after);
  });
}

/** A workflow step as the full check's and the journeys' contracts read it. */
export type WorkflowStep = {
  id?: string;
  name?: string;
  if?: string;
  uses?: string;
  run?: string;
  env?: Record<string, string>;
  with?: Record<string, string | number>;
  "continue-on-error"?: boolean;
};

/**
 * A read of a secret whose name starts with one of `names`, in a workflow's
 * text: by name under any signing team's prefix, or through the index
 * release.yml builds from the prefix of the team that signs the source
 * (scripts/release-signing-team.ts).
 */
export function secretRead(names: string): RegExp {
  const prefixes = Object.values(SIGNING_TEAMS)
    .map((team) => team.secrets)
    .join("|");
  return new RegExp(`secrets(?:\\.(?:${prefixes})|\\[format\\('\\{0\\})(?:${names})`);
}
