import { taskFactsOf } from "@shared/taskFacts";
import type { TaskDetail } from "@shared/tasks";
import { useState } from "react";
import { useModelNames } from "../app/useModelNames";
import { useProjectFact } from "../character/studio/useStudioBoard";
import { TaskFactRows } from "../design/core/TaskFacts";
import { RecordGoal } from "./RecordHead";
import { RecordTags } from "./RecordTags";

/**
 * What a job was asked to do: its goal with the person's own words folded
 * under it, its game, its tags and its pull requests. The words are long, so
 * they stand in Advanced information (docs/advanced-information.md) and the
 * job's page keeps to its steps.
 */
export function RecordAsked({
  detail,
  onOpenChange,
}: {
  detail: TaskDetail;
  onOpenChange: (url: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const facts = taskFactsOf(detail, useModelNames());
  const game = useProjectFact(detail.projectId, detail.repo?.name);
  return (
    <div className="gm-record-facts">
      <TaskFactRows
        facts={{ ...facts, now: null, plan: null }}
        lead={<RecordGoal detail={detail} open={open} onToggle={setOpen} />}
        {...(detail.repo ? { project: game } : {})}
        afterProject={<RecordTags detail={detail} />}
        omitStrip
        pullRequests
        onOpenChange={onOpenChange}
        focusable
      />
    </div>
  );
}
