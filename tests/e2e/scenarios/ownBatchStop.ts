import type { Scenario } from "../mockProvider";
import { sinceLastUser } from "../providerRequest";

/**
 * Hermetic replay for an approved plan, piece B, not a claim that a
 * live model obeys: the person asks the GM to stop one helper,
 * and the GM interrupts it with interrupt_helper, as the
 * GM stopped an earlier task's helper to free a stuck check. The helpers'
 * own moves are `ownBatch`'s.
 */
export const OWN_BATCH_STOP_MARKER = "stop the helper of task";

/** The GM's why for the stop, written in the approved merge card's thread. */
const OWN_BATCH_STOP_WHY =
  "I stopped the dates change to free its batch's stuck check, which ends its merge.";

/** The person's words asking the GM to stop the helper of the task with this id. */
export const ownBatchStopPrompt = (taskId: string) => `${OWN_BATCH_STOP_MARKER} ${taskId}`;

export const ownBatchStop: Scenario =
  () =>
  ({ body, isGm, wantsStream }) => {
    if (!wantsStream || !isGm) return undefined;
    const { user, results } = sinceLastUser(body);
    if (!user.includes(OWN_BATCH_STOP_MARKER)) return undefined;
    if (results.length) return { text: "Stopped." };
    const taskId = new RegExp(`${OWN_BATCH_STOP_MARKER} ([\\w-]+)`).exec(user)?.[1] ?? "missing";
    // A stop that ends the person's merge click must carry its why
    // (`cancelWhyRefusal`), which the app writes in the clicked card's thread.
    return {
      calls: [
        {
          name: "interrupt_helper",
          args: {
            task_id: taskId,
            mode: "interrupt",
            closing_sentence: OWN_BATCH_STOP_WHY,
          },
        },
      ],
    };
  };
