import { type Scenario, settleNeedle } from "../mockProvider";
import { findStudioTaskId } from "../providerRequest";

/**
 * Escalation (intelligence-bucket routing S4). "not good enough, escalate
 * the task <title>" is the person turn Q2 requires: the mock GM
 * spawns again with `escalate_from` naming that task. The blocked-report
 * pair is the other half - a helper briefed with "report that you are
 * blocked" ends its turn with a report that says so, and the whose-turn
 * rule hands it to the GM as an [gm-op] because the helper has
 * stopped; the mock GM then tries the same `escalate_from` off that
 * wake, which the tool boundary must refuse.
 */
export const ESCALATE_PROMPT_MARKER = "not good enough, escalate the task ";

export const BLOCKED_REPORT_PROMPT_MARKER = "report that you are blocked";

export const MOCK_BLOCKED_REPORT =
  "I cannot get the meter to reset, so I am blocked; escalate this to the user.";

const BLOCKED_REPORT_NEEDLE = "I cannot get the meter to reset";

export const routingEscalation: Scenario =
  () =>
  ({ body, isGm, wantsStream, latestUserTail, hasToolResults }) => {
    if (isGm && wantsStream) {
      if (!hasToolResults && latestUserTail.includes(ESCALATE_PROMPT_MARKER)) {
        // The person rejected a result in words: a regular spawn with
        // escalate_from, never a new tool (the person's second-pass call).
        const needle = settleNeedle(latestUserTail, ESCALATE_PROMPT_MARKER);
        const taskId =
          findStudioTaskId(latestUserTail, needle) ?? findStudioTaskId(body, needle) ?? "missing";
        return {
          calls: [
            {
              name: "spawn_helper",
              args: {
                title: needle,
                goal: `Complete the task "${needle}" properly this time.`,
                user_words: `${ESCALATE_PROMPT_MARKER}${needle}`,
                shape: { escalate_from: taskId },
              },
            },
          ],
        };
      }
    }
    if (isGm && wantsStream) {
      if (!hasToolResults && latestUserTail.includes(BLOCKED_REPORT_NEEDLE)) {
        // The wrong trigger on purpose: a helper's own "I am blocked",
        // reaching the GM as an [gm-op] because the whose-turn
        // rule found it stopped. The tool boundary refuses it.
        const taskId =
          findStudioTaskId(body, BLOCKED_REPORT_PROMPT_MARKER) ??
          latestUserTail.match(/reported on task ([\w-]+)/)?.[1] ??
          latestUserTail.match(/\(task ([\w-]+)\)/)?.[1] ??
          "missing";
        return {
          calls: [
            {
              name: "spawn_helper",
              args: {
                title: "Stronger meter attempt",
                goal: "The meter resets.",
                user_words: MOCK_BLOCKED_REPORT,
                shape: { escalate_from: taskId },
              },
            },
          ],
        };
      }
    }
    // A helper that reports it is blocked (S4, O2): its own account of
    // itself is never an escalation trigger, so the report carries the
    // triage marker and reaches the GM as an [gm-op].
    if (
      !isGm &&
      latestUserTail.includes(BLOCKED_REPORT_PROMPT_MARKER) &&
      !hasToolResults &&
      wantsStream
    ) {
      return { text: MOCK_BLOCKED_REPORT };
    }
    return undefined;
  };
