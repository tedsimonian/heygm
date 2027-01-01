import { spawnSync } from "node:child_process";
import { describe, expect, it } from "vitest";
import { fullCheckSteps } from "../scripts/check-changed.ts";

/** A stand-in for the commit the branch left main at; the steps name it as given. */
const BASE = "1111111111111111111111111111111111111111";
const RENDERER_FILE = "src/renderer/src/accounts/AccountSpend.tsx";

describe("a push's proof", () => {
  // The one step a push's code checks leave out never fails a check: every
  // rule the adherence config sets on a renderer file warns or is off, and a
  // renderer file that breaks two of them exits the real step with status 0.
  it("leaves out only the adherence lint, whose rules only warn", () => {
    const [adherence] = fullCheckSteps({
      files: [RENDERER_FILE],
      base: BASE,
      committed: true,
      check: "",
    }).filter((step) => step.label === "adherence");
    if (!adherence) throw new Error("check:changed runs no adherence step on a renderer file");
    const options = adherence.args.filter((arg) => arg !== RENDERER_FILE);
    const config = spawnSync(adherence.command, [...options, "--print-config", RENDERER_FILE], {
      encoding: "utf8",
    });
    expect(config.status, config.stderr).toBe(0);
    const rules = (
      JSON.parse(config.stdout) as { rules: Record<string, number | [number, ...unknown[]]> }
    ).rules;
    const severities = Object.values(rules).map((rule) => (Array.isArray(rule) ? rule[0] : rule));
    expect(severities).toContain(1);
    expect(severities.filter((severity) => severity !== 0 && severity !== 1)).toEqual([]);
    const lint = spawnSync(
      adherence.command,
      [...options, "--stdin", "--stdin-filename", "src/renderer/src/push-proof-probe.tsx"],
      {
        encoding: "utf8",
        input:
          'export const Probe = () => <div style={{ color: "#ff0000", padding: "12px" }} />;\n',
      },
    );
    expect(lint.stdout).toMatch(/0 errors, 2 warnings/);
    expect(lint.status, lint.stdout + lint.stderr).toBe(0);
  });
});
