import { formatList } from "@shared/i18n/format";
import * as m from "@shared/i18n/messages.generated";
import type { BranchLine, TaskBranches } from "@shared/taskBranches";
import type { TaskDetail } from "@shared/tasks";
import { useEffect, useMemo, useState } from "react";
import { helperTitle } from "../character/cartridge/helperOf";
import { useCutWords } from "../design/core/overflowTitle";
import { Age, useMinute } from "../design/core/TaskFacts";
import { type BranchRow, branchLayout, COLUMN, columnX } from "./branchLayout";
import "./branchDrawing.css";

const DOT = 7;

function Words({ text, quiet = false }: { text: string; quiet?: boolean }) {
  return (
    <span className={quiet ? "words quiet" : "words"} {...useCutWords(text)}>
      {text}
    </span>
  );
}

function Name({ line, name, shown }: { line: number; name: string; shown: boolean }) {
  return (
    <b className={shown ? "name" : "gm-branches-unseen"} data-line={line} {...useCutWords(name)}>
      {name}
    </b>
  );
}

function PointRow({
  row,
  names,
  now,
}: {
  row: Extract<BranchRow, { kind: "point" }>;
  names: readonly string[];
  now: number;
}) {
  const { point, starts, tip } = row;
  const empty = point.subject === "";
  return (
    <li
      style={{ height: row.height }}
      data-branch-line={point.line}
      data-branch-starts={starts.length > 0 ? starts.join(" ") : undefined}
    >
      <Name line={point.line} name={names[point.line] ?? ""} shown={tip} />
      <span className="first">
        <Words text={empty ? m.cardAdvancedBranchEmpty() : point.subject} quiet={empty} />
        {!empty && <Age at={point.at} now={now} focusable />}
      </span>
      {starts.length > 0 && (
        <Words
          quiet
          text={m.cardAdvancedBranchStarts({
            names: formatList(starts.map((line) => names[line] ?? "")),
          })}
        />
      )}
    </li>
  );
}

function nameOf(line: BranchLine, helper: string): string {
  if (line.kind === "game") return m.cardAdvancedCopyGame();
  return line.kind === "own" ? m.cardAdvancedCopyOf({ helper }) : (line.title ?? line.branch);
}

/** The lines and their points, newest first, each line in its own color with its name at its newest point. */
export function BranchPicture({ branches, helper }: { branches: TaskBranches; helper: string }) {
  const now = useMinute();
  const { rows, paths, height } = useMemo(() => branchLayout(branches.points), [branches]);
  const names = branches.lines.map((line) => nameOf(line, helper));
  const width = branches.lines.length * COLUMN;
  return (
    <div className="gm-branches" data-branch-drawing="">
      <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
        {paths.map((path) => (
          <path
            key={path.id}
            d={path.d}
            data-line={path.line}
            data-faint={path.faint ? "" : undefined}
          />
        ))}
        {rows.map((row) => {
          if (row.kind === "gap") return null;
          const { point, y } = row;
          const x = columnX(point.line);
          const mark = {
            "data-line": point.line,
            "data-empty": point.subject === "" ? "" : undefined,
          };
          return point.line === 0 ? (
            <rect
              key={point.id}
              {...mark}
              x={x - DOT + 1}
              y={y - DOT + 1}
              width={12}
              height={12}
              rx={2}
            />
          ) : (
            <circle key={point.id} {...mark} cx={x} cy={y} r={DOT - 1} />
          );
        })}
      </svg>
      <ol aria-label={m.cardAdvancedBranchDrawing()}>
        {rows.map((row) =>
          row.kind === "gap" ? (
            <li key={row.id} className="gap" style={{ height: row.height }}>
              <Name line={row.line} name={names[row.line] ?? ""} shown={false} />
              <span className="words quiet">{m.cardAdvancedBranchMore({ count: row.count })}</span>
            </li>
          ) : (
            <PointRow key={row.point.id} row={row} names={names} now={now} />
          ),
        )}
      </ol>
    </div>
  );
}

/** The Copy tab: the game's line, the copy the helper works on and the other open copies, as Git holds them. */
export function BranchDrawing({ detail }: { detail: TaskDetail }) {
  const [read, setRead] = useState<{ id: string; branches: TaskBranches | null } | "failed">();
  // A new line of the job's record is when a helper may have saved; nothing is read while the tab is closed.
  const moved = detail.activityLog.reduce((newest, { at }) => Math.max(newest, at), 0);
  // biome-ignore lint/correctness/useExhaustiveDependencies: `moved` and the status ask for a new read.
  useEffect(() => {
    let current = true;
    window.heygm.tasks.branches(detail.id).then(
      (branches) => current && setRead({ id: detail.id, branches }),
      () => current && setRead("failed"),
    );
    return () => {
      current = false;
    };
  }, [detail.id, detail.status, moved]);
  const branches = read === "failed" || read?.id !== detail.id ? undefined : read.branches;
  return (
    <>
      <p>{m.cardAdvancedCopySafe()}</p>
      {branches ? (
        <BranchPicture branches={branches} helper={helperTitle(detail)} />
      ) : (
        <p role="status">
          {read === "failed"
            ? m.cardAdvancedUnread()
            : branches === null
              ? m.cardAdvancedBranchGone()
              : m.cardAdvancedReading()}
        </p>
      )}
      {detail.repo?.branch && (
        <p className="quiet">
          {m.cardAdvancedCopyName()} <code>{detail.repo.branch}</code>
        </p>
      )}
    </>
  );
}
