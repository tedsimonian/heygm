import type { ScriptedCall } from "../../helpers/scriptedCalls";
import type { Scenario } from "../mockProvider";
import { sinceLastUser, spawnedTaskOf } from "../providerRequest";

/**
 * An earlier task's hermetic replay, not a claim that a live model obeys: the
 * person's words (`DEPENDENCY_WAIT_PROMPT`, then the key of the work to
 * wait on) have the GM start a helper and link that work as its
 * blocker; the helper reports the wait. The work it waits on carries
 * `DEPENDENCY_WAIT_MARKER` in its title, so the host's steer when that work
 * closes names it, and the resumed helper reports what the steer said.
 */
export const DEPENDENCY_WAIT_PROMPT = "exercise a dependency wait";
export const DEPENDENCY_WAIT_MARKER = "shared fixture fix";
export const DEPENDENCY_WAIT_TITLE = "Ship the gauge";
export const DEPENDENCY_WAIT_REPORT = "Waiting for the fixture fix to merge first.";
export const DEPENDENCY_RESUMED_REPORT = "Resumed after the wait ended:";

function dependencyWaitMove(
  body: string,
  gm: boolean,
): { calls: ScriptedCall[] } | { text: string } | undefined {
  const { user, results } = sinceLastUser(body);
  if (gm) {
    if (!user.includes("[user]") || !user.includes(DEPENDENCY_WAIT_PROMPT)) return undefined;
    const owner = user.split(DEPENDENCY_WAIT_PROMPT)[1]?.match(/[A-Z0-9]+-\d+/)?.[0] ?? "missing";
    if (results.length === 0)
      return {
        calls: [
          {
            name: "spawn_helper",
            args: {
              title: DEPENDENCY_WAIT_TITLE,
              goal: `Ship the gauge once ${owner} lands.`,
              user_words: `${DEPENDENCY_WAIT_PROMPT} on ${owner}`,
              shape: { rigor_ask: "quick" },
            },
          },
        ],
      };
    const spawned = spawnedTaskOf(results[0]) ?? "missing";
    if (results.length === 1)
      return {
        calls: [{ name: "link_tasks", args: { from: owner, to: spawned, type: "blocks" } }],
      };
    return { text: "Started it behind the fixture fix." };
  }
  if (user.includes(DEPENDENCY_WAIT_MARKER)) {
    // The steer's own line, found by the closed work's title: the turn can
    // serve more after it, such as its standing directions (`directionsFor`).
    const steer = user.split("\n").findLast((line) => line.includes(DEPENDENCY_WAIT_MARKER));
    return results.length
      ? { text: "Reported." }
      : {
          calls: [
            {
              name: "report",
              args: { text: `${DEPENDENCY_RESUMED_REPORT} ${steer?.trim()}` },
            },
          ],
        };
  }
  if (!user.includes(DEPENDENCY_WAIT_PROMPT)) return undefined;
  return results.length
    ? { text: "Reported." }
    : {
        calls: [{ name: "report", args: { text: DEPENDENCY_WAIT_REPORT } }],
      };
}

export const dependencyWait: Scenario =
  () =>
  ({ body, isGm, wantsStream }) =>
    wantsStream ? dependencyWaitMove(body, isGm) : undefined;
