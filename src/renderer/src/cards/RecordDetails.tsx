import * as m from "@shared/i18n/messages.generated";
import { partsDoTheWork } from "@shared/recordAttention";
import { taskChangeOf, taskFactsOf, taskPriorityWords } from "@shared/taskFacts";
import type { TaskDetail } from "@shared/tasks";
import { RIGOR_LABELS } from "@shared/vocabulary";
import { useModelNames } from "../app/useModelNames";
import { RecordCell, TaskFactStrip } from "../design/core/TaskFacts";
import { TaskResourceUse } from "../design/core/TaskResourceUse";
import { RecordCost } from "./RecordCost";
import { RecordModelValue, RecordTierValue } from "./RecordModelMenu";
import { RecordTaskKey } from "./TaskKey";

const DELIVERY_WORDS: Record<string, string> = {
  get "direct-pr"() {
    return m.cardRecordDeliveryDirectPr();
  },
  get "queue-pr"() {
    return m.cardRecordDeliveryQueuePr();
  },
  get "local-only"() {
    return m.cardRecordDeliveryLocalOnly();
  },
  get "in-place"() {
    return m.cardRecordDeliveryInPlace();
  },
};

/**
 * The Delivery cell (INF-2261: "Pull request · Default care"): how the work
 * reaches the project and the care it takes, from the task's live policies,
 * or what its delivery recorded where it has none. Where each came from is
 * the More row's.
 */
function deliveryWordsOf(detail: TaskDetail): string {
  const mode = detail.policies?.delivery.value ?? detail.delivery?.mode;
  const care = detail.policies?.rigor.value ?? detail.rigor;
  return [
    ...(mode ? [DELIVERY_WORDS[mode] ?? mode] : []),
    ...(care ? [m.cardRecordCare({ care: RIGOR_LABELS[care] ?? care })] : []),
  ].join(" · ");
}

/**
 * A task's machine facts: its AI, the change, its checks, how it reaches the
 * project and what it cost. They live in Advanced information alone
 * (docs/advanced-information.md), never on the job's own page.
 */
export function RecordDetails({
  detail,
  onOpenChange,
  besideStrip = false,
}: {
  detail: TaskDetail;
  /** The card's own strip stands above and already says the change and its checks. */
  besideStrip?: boolean;
  onOpenChange: (url: string) => void;
}) {
  const all = taskFactsOf(detail, useModelNames());
  const facts = besideStrip ? { ...all, delivery: null } : all;
  const quiet = partsDoTheWork(detail);
  // The strip names a change only while it is live; a finished job keeps the way to its own.
  const change =
    besideStrip || all.delivery?.change || !detail.delivery ? null : taskChangeOf(detail.delivery);
  const page = change?.url;
  return (
    <div className="fm-task-facts fm-record-strip" data-record-strip="">
      <TaskFactStrip
        facts={facts}
        onOpenChange={onOpenChange}
        focusable
        why
        {...(facts.model
          ? {
              modelValue: (
                <RecordModelValue
                  taskId={detail.id}
                  model={facts.model}
                  tier={facts.tier}
                  modelSwitch={detail.modelSwitch}
                  switchable={detail.modelSwitchable === true}
                />
              ),
            }
          : {})}
        {...(facts.tier
          ? { tierValue: <RecordTierValue tier={facts.tier} modelSwitch={detail.modelSwitch} /> }
          : {})}
        more={
          <>
            {detail.key && (
              <RecordCell label={m.recordNumber()} data-record-key="">
                <RecordTaskKey task={detail} />
              </RecordCell>
            )}
            {change && (
              <RecordCell label={change.noun} data-record-cell="change">
                <span data-task-fact="change">
                  {page ? (
                    <a
                      href={page}
                      onClick={(event) => {
                        event.preventDefault();
                        onOpenChange(page);
                      }}
                    >
                      {change.label ?? page}
                    </a>
                  ) : (
                    change.label
                  )}
                </span>
              </RecordCell>
            )}
            {!quiet && deliveryWordsOf(detail) && (
              <RecordCell label={m.cardRecordDelivery()} data-record-cell="delivery">
                {deliveryWordsOf(detail)}
              </RecordCell>
            )}
            {taskPriorityWords(detail.priority) && (
              <RecordCell label={m.uiTaskFactsPriority()} data-record-cell="priority">
                {taskPriorityWords(detail.priority)}
              </RecordCell>
            )}
            {!quiet && detail.runsOn && (
              <RecordCell label={m.cardRecordRunsOn()} data-record-cell="runs-on">
                {detail.runsOn.label}
              </RecordCell>
            )}
            {!quiet && <TaskResourceUse taskId={detail.id} />}
            {detail.cost && <RecordCost cost={detail.cost} />}
          </>
        }
      />
    </div>
  );
}
