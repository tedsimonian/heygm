import { execFileSync } from "node:child_process";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

/**
 * Where this computer runs the heavy checks (docs/testing.md, "Where the
 * heavy checks run"; HGM-800, the person's approval: "Only the heavy checks:
 * journeys, the phone check and the replay gate"; an earlier task's ci-gate fix
 * added the typecheck and lint. An earlier task leaves edited unit-file rounds
 * local for every file; those rounds are not controlled by CI mode.
 *
 * Local by default, so anyone building HeyGM checks on their own
 * computer. `git config --global heygm.checks ci` sends the journeys,
 * the phone check, the replay gate, the typecheck and the lint through CI
 * instead: each refuses outside CI and names its route on request. Inside CI (`CI` is set) they
 * always run, because the Mac mini's runners read the same user's git
 * settings. `HEYGM_CHECKS` overrides the git setting for one run.
 */
export type ChecksMode = "local" | "ci";
export type HeavyCheck = "journeys" | "phone" | "replay-gate" | "typecheck" | "lint";

const DISPATCHES = "POST /repos/{owner}/{repo}/actions/workflows";
const PULL_REQUEST_CHECKS =
  "open a pull request: GitHub's \"Checks\" (.github/workflows/checks.yml, docs/contributions.md) run it on every push to it.";
/** No GitHub check runs every journey or the replay gate, so one run here is asked for by name. */
const ONCE_HERE = "put HEYGM_CHECKS=local before the command to run it here once";
const ROUTES: Record<HeavyCheck, { name: string; route: string }> = {
  journeys: {
    name: "A committed journey",
    route:
      "open a pull request: GitHub's \"Checks\" (.github/workflows/checks.yml) run every main screen and two journeys in the real window. " +
      `For any other journey, ${ONCE_HERE}.`,
  },
  phone: {
    name: "The phone check",
    route: `start phone.yml on your branch: ${DISPATCHES}/phone.yml/dispatches with {"ref":"<branch>","inputs":{"affected":"true"}}. Every part on a branch also needs task and reason inputs (HGM-2576). On a tmp/ diagnostic branch, name parts and device, or give task and reason for a sweep. A pull request does not run it (HGM-2139).`,
  },
  "replay-gate": {
    name: "The replay gate",
    route: `${ONCE_HERE}.`,
  },
  typecheck: {
    name: "The typecheck",
    route: PULL_REQUEST_CHECKS,
  },
  lint: {
    name: "The lint",
    route: PULL_REQUEST_CHECKS,
  },
};

export function checksMode(env: NodeJS.ProcessEnv = process.env, cwd = process.cwd()): ChecksMode {
  let value = env.HEYGM_CHECKS;
  if (value === undefined || value === "") {
    try {
      value = execFileSync("git", ["config", "--get", "heygm.checks"], {
        cwd,
        encoding: "utf8",
        stdio: ["ignore", "pipe", "ignore"],
      }).trim();
    } catch {
      // git exits 1 when the setting is absent.
      value = "";
    }
  }
  if (value === "" || value === "local") return "local";
  if (value === "ci") return "ci";
  throw new Error(`heygm.checks reads "${value}"; it takes ci or local.`);
}

export function ciModeRefusal(
  check: HeavyCheck,
  env: NodeJS.ProcessEnv = process.env,
  cwd = process.cwd(),
  journeyArgs: readonly string[] = [],
): string | undefined {
  if (env.CI) return undefined;
  if (checksMode(env, cwd) !== "ci") return undefined;
  // The project-local native route alone may keep CI mode enabled.
  // The config separately verifies explicit existing file filters. Admission
  // covers its build and the nested launcher, which checks the inherited hold.
  if (check === "journeys" && process.platform === "darwin" &&
      env.HEYGM_SELECTED_MAC === "1" && env.HEYGM_LOAD_HOLD &&
      journeyArgs.includes("--no-deps") &&
      journeyArgs[journeyArgs.indexOf("--grep") + 1] === "@mac-only") return undefined;
  const { name, route } = ROUTES[check];
  return (
    `${name} runs through CI on this computer (git config heygm.checks = ci). ` +
    `Instead, ${route} An accepted request is not a passing check: find the run and read it.`
  );
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const check = process.argv[2] as HeavyCheck;
  if (!(check in ROUTES)) {
    console.error(`Usage: node scripts/checks-mode.ts ${Object.keys(ROUTES).join("|")}`);
    process.exit(2);
  }
  const refusal = ciModeRefusal(check);
  if (refusal) {
    console.error(refusal);
    process.exit(1);
  }
}
