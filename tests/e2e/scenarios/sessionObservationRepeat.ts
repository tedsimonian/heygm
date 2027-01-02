import type { Scenario } from "../mockProvider";
import { sinceLastUser } from "../providerRequest";

export const SESSION_REPEAT_MARKER = "Repeat the saved session observation check.";
export const SESSION_REPEAT_REPORT = "The second status note is ready.";

/** An earlier task E2: a real second helper turn rereads the same opaque binding and facts. */
export const sessionObservationRepeat: Scenario =
  () =>
  ({ body, isGm, wantsStream }) => {
    if (isGm || !wantsStream) return undefined;
    const turn = sinceLastUser(body);
    if (!turn.user.includes(SESSION_REPEAT_MARKER)) return undefined;
    return turn.results.length === 0
      ? { calls: [{ name: "report", args: { text: SESSION_REPEAT_REPORT } }] }
      : { text: SESSION_REPEAT_REPORT };
  };
