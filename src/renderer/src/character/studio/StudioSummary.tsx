import { formatNumber } from "@shared/i18n/format";
import * as m from "@shared/i18n/messages.generated";
import { newestPicture, taskFilesOf } from "@shared/taskFiles";
import { PINNED_MARK_LABEL } from "@shared/taskPin";
import type { TaskPlan } from "@shared/taskPlan";
import { taskStatusOf } from "@shared/taskPresentation";
import type { TaskDetail, TaskView } from "@shared/tasks";
import { useMemo } from "react";
import { PinGlyph } from "../../design/core/PinGlyph";
import { TaskStatusMark } from "../../design/core/TaskStatusMark";
import { helperTitle } from "../cartridge/helperOf";
import { programProgress } from "./programProgress";
import { partsCountWords } from "./programWords";
import { restLine, restState, restWaits, waitsLine } from "./restWords";
import { type StudioFacts, useBoardTasks, useStudioRecord } from "./useStudioBoard";
import "./summary.css";

/**
 * What resting on a job shows, wherever it stands: its newest picture, how it
 * goes and who works on it, its title, one line, and a block for each step.
 * The state, the title and the helper come from the board and paint at once;
 * the picture and the newest word follow from the job's record, and stay live
 * while the pop-up is open. Its AI, number, checks and cost stand inside the
 * job, one press away. Read-only, and never under the pointer. How it comes
 * and goes is its holder's (./summaryMotion.ts).
 */
export function StudioSummary({ taskId, facts }: { taskId: string; facts: StudioFacts }) {
  return <RestCard row={facts.task} detail={useStudioRecord(taskId)} board={useBoardTasks()} />;
}

/** The pop-up itself, from a job's board row, its record once read, and the board's other rows. */
export function RestCard({
  row: atOnce,
  detail,
  board,
}: {
  row: TaskView;
  detail: TaskDetail | null | undefined;
  board: readonly TaskView[];
}) {
  const task: TaskView = detail ?? atOnce;
  const reading = taskStatusOf(task);
  const picture = useMemo(
    () => (detail?.cards ? newestPicture(taskFilesOf(detail.cards).pictures)?.picture : undefined),
    [detail?.cards],
  );
  const closed = task.status === "done" || task.status === "dropped";
  const waits = closed ? [] : restWaits(task);
  const titled = (key: string) => board.find((row) => row.key === key)?.title ?? key;
  const line = task.program ? null : restLine(task, reading, detail);
  const reviewed = task.reviewOf && board.find((row) => row.id === task.reviewOf);
  const program = task.parentId && board.find((row) => row.id === task.parentId && row.program);
  return (
    <div className="gm-studio-summary gm-rest" data-studio-summary={task.id} role="status">
      {picture && (
        <div className="picture" data-studio-summary-picture="">
          <img src={picture.src} alt="" draggable={false} />
        </div>
      )}
      <div className="in">
        <div className="how">
          <TaskStatusMark reading={reading} nativeTitle={false} />
          <b data-task-fact="status">{restState(reading.mark)}</b>
          <span>{[helperTitle(task), task.place?.where].filter(Boolean).join(" · ")}</span>
          {task.pinnedAt !== undefined && (
            <span
              className="pin"
              data-studio-summary-pinned=""
              role="img"
              aria-label={PINNED_MARK_LABEL}
            >
              <PinGlyph pinned size={12} />
            </span>
          )}
        </div>
        <h3 data-task-fact="task" dir="auto">
          {task.title}
        </h3>
        {reviewed && (
          <p data-studio-reviewing="" dir="auto">
            {m.studioRestChecks({ job: reviewed.title })}
          </p>
        )}
        {program && (
          <p data-studio-part-of="" dir="auto">
            {m.studioRestPartOf({ job: program.title })}
          </p>
        )}
        {task.program && <ProgramParts programId={task.id} board={board} />}
        {waits.length > 0 && reading.mark !== "waiting" ? (
          <p className="line" data-studio-blocked={waits.join(" ")} dir="auto">
            {waitsLine(task, waits.map(titled))}
          </p>
        ) : (
          line !== null && (
            // Held open while the record is read, so the pop-up does not jump.
            <p className="line" data-task-fact="now" dir="auto">
              {line ?? "\u00a0"}
            </p>
          )
        )}
        {!closed && detail?.plan && <StepBlocks plan={detail.plan} />}
      </div>
    </div>
  );
}

/** One block for each step the helper named: done, being worked on, or still to come. */
function StepBlocks({ plan }: { plan: TaskPlan }) {
  const items = plan.items.filter(({ state }) => state !== "skipped");
  if (items.length === 0) return null;
  const done = items.filter(({ state }) => state === "done").length;
  return (
    <div
      className="blocks"
      data-task-fact="plan"
      role="img"
      aria-label={m.studioRestStep({
        at: formatNumber(Math.min(done + 1, items.length)),
        total: formatNumber(items.length),
      })}
    >
      {items.map(({ label, state }) => (
        <i key={label} data-plan-item={state} />
      ))}
    </div>
  );
}

/** How far a program has got: its parts by state in words, and a bar with each state's share. */
function ProgramParts({ programId, board }: { programId: string; board: readonly TaskView[] }) {
  const { finished, running, waiting } = programProgress(board, programId);
  if (finished + running.length + waiting === 0) return null;
  return (
    <div data-studio-program-parts="">
      <p data-studio-parts-count="">{partsCountWords(finished, running.length, waiting)}</p>
      <div className="blocks" aria-hidden="true">
        {finished > 0 && <i data-plan-item="done" style={{ flexGrow: finished }} />}
        {running.length > 0 && <i data-plan-item="current" style={{ flexGrow: running.length }} />}
        {waiting > 0 && <i data-plan-item="next" style={{ flexGrow: waiting }} />}
      </div>
    </div>
  );
}
