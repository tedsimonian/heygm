import type { PanelFeedLine } from "@heygm/contracts";
import { formatNumber, formatTime } from "@shared/i18n/format";
import * as m from "@shared/i18n/messages.generated";
import { panelCommandId } from "@shared/keyboard";
import { feedRelativeAge } from "@shared/relativeAge";
import type { TaskView } from "@shared/tasks";
import { WORK_AREA_IDS, WORK_AREAS, WORK_FAMILIES, workAreaOf } from "@shared/workAreas";
import { type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { helperTitle } from "../../character/cartridge/helperOf";
import { familyName, jobPlaceName } from "../../character/cartridge/paint";
import { type JobPlace, savedSteps } from "../../character/cartridge/places";
import { Button } from "../../design";
import { SelectGroup } from "../../design/core/SelectGroup";
import { useMinute } from "../../design/core/useMinute";
import { PlayWork } from "../../game/PlayWork";
import { appReadExecutor } from "../../plugins/reads/appExecutor";
import { runWindowCommand } from "../shellCommands";
import { useShellStore } from "../store";
import { NotJoined } from "./NotJoined";
import { OpenRow } from "./StudioTray";
import { useStudio, useStudioCards, useWholeBoard } from "./studio";
import { sinceOf, WORK_SECTIONS, type WorkRow, type WorkSection, workList } from "./studioCount";
import "./work.css";

/** The rows a section shows before the rest are asked for. */
const FIRST = 6;

const SECTION: Readonly<Record<WorkSection, { words: () => string; tone: string }>> = {
  needsYou: { words: m.shellWorkNeedsYou, tone: "need" },
  problem: { words: () => m.shellWorkProblems(), tone: "bad" },
  notJoined: { words: m.shellWorkNotJoined, tone: "need" },
  working: { words: m.shellWorkWorking, tone: "work" },
  waiting: { words: m.shellWorkWaiting, tone: "rest" },
  later: { words: m.shellWorkLater, tone: "rest" },
  finished: { words: m.shellFinishedTitle, tone: "done" },
};

/** Every helper's work in one list (docs/renderer.md, "All work"). */
export function WorkScreen() {
  const tasks = useWholeBoard();
  const { problems } = useStudioCards();
  const area = useStudio((s) => s.area);
  const [open, setOpen] = useState<string | null>(null);
  const [whole, setWhole] = useState<ReadonlySet<WorkSection>>(new Set());
  const now = useMinute();
  const list = workList(tasks ?? [], problems, area);
  const shown = WORK_SECTIONS.filter((section) => list[section].length > 0);
  // An answer can move the open work to another part of the list: the keyboard goes with it.
  const openIn = shown.find((section) => list[section].some(({ task }) => task.id === open));
  const page = useRef<HTMLDivElement>(null);
  const was = useRef({ open, openIn });
  useEffect(() => {
    const moved = was.current.open === open && was.current.openIn !== openIn;
    was.current = { open, openIn };
    if (moved && open !== null && document.activeElement === document.body)
      page.current?.querySelector<HTMLElement>('.gm-work-row[aria-expanded="true"]')?.focus();
  }, [open, openIn]);
  const setArea = (next: JobPlace | null) => useStudio.setState({ area: next });
  return (
    <div ref={page} className="gm-work" data-work-screen="">
      <div className="gm-work-page">
        <header>
          <h1>{m.shellWorkTitle()}</h1>
          <select
            aria-label={m.shellWorkArea()}
            value={area ?? ""}
            onChange={(event) => setArea(workAreaOf(event.target.value) ?? null)}
          >
            <option value="">{m.shellWorkAllAreas()}</option>
            {WORK_FAMILIES.map((family) => (
              <SelectGroup key={family} label={familyName(family)}>
                {WORK_AREA_IDS.filter((place) => WORK_AREAS[place].family === family).map(
                  (place) => (
                    <option key={place} value={place}>
                      {jobPlaceName(place)}
                    </option>
                  ),
                )}
              </SelectGroup>
            ))}
          </select>
        </header>
        {tasks !== null && shown.length === 0 && (
          <div className="gm-work-none" data-work-none="">
            <b>
              {area === null
                ? m.shellWorkEmpty()
                : m.shellWorkEmptyArea({ area: jobPlaceName(area) })}
            </b>
            {area === null ? (
              <p>{m.shellWorkEmptyHow()}</p>
            ) : (
              <Button variant="secondary" onClick={() => setArea(null)}>
                {m.shellWorkShowAllAreas()}
              </Button>
            )}
          </div>
        )}
        {shown.map((section) => {
          const rows = whole.has(section) ? list[section] : list[section].slice(0, FIRST);
          const more = list[section].length - rows.length;
          return (
            <section key={section} data-work-section={section}>
              <h2>{SECTION[section].words()}</h2>
              {rows.map((row) => {
                const { task } = row;
                const on = open === task.id;
                return (
                  <div key={task.id}>
                    <OpenRow
                      tone={SECTION[section].tone}
                      title={task.title}
                      small={helperTitle(task)}
                      end={feedRelativeAge(sinceOf(task), now)}
                      aria-expanded={on}
                      onClick={() => setOpen(on ? null : task.id)}
                    />
                    {on && (
                      <WorkDetail
                        row={row}
                        card={
                          section === "problem"
                            ? problems.find(({ taskId }) => taskId === task.id)?.id
                            : (task.waitingCardId ?? task.minimizedCardId)
                        }
                      />
                    )}
                  </div>
                );
              })}
              {more > 0 && (
                <Button
                  variant="ghost"
                  onClick={(event) => {
                    // The button goes away, so the keyboard goes on at the first new row.
                    const list = event.currentTarget.closest("section");
                    flushSync(() => setWhole((was) => new Set([...was, section])));
                    list?.querySelectorAll<HTMLElement>(".gm-work-row")[rows.length]?.focus();
                  }}
                >
                  {m.shellWorkMore({ count: formatNumber(more) })}
                </Button>
              )}
            </section>
          );
        })}
        <Everything tasks={tasks ?? []} />
      </div>
    </div>
  );
}

/** What one piece of work is for, how far it is, and the way into it. */
function WorkDetail({ row: { task }, card }: { row: WorkRow; card: string | undefined | null }) {
  const home = (then: () => void) => () => {
    useShellStore.getState().setView("home");
    then();
  };
  const done = savedSteps(task);
  const steps = [
    m.shellWorkStepSaved,
    m.shellWorkStepReviewed,
    m.shellWorkStepTested,
    m.shellWorkStepJoined,
  ];
  const { focusCard, openRecord } = useShellStore.getState();
  return (
    <div className="gm-work-detail">
      {task.goal && <p>{task.goal}</p>}
      <NotJoined task={task} />
      {done > 0 && (
        <ul aria-label={m.shellWorkSteps()}>
          {steps.slice(0, done).map((step) => (
            <li key={step()}>{step()}</li>
          ))}
        </ul>
      )}
      <div className="gm-work-acts">
        {card && (
          <Button variant="primary" onClick={home(() => focusCard(card))}>
            {m.shellWorkAnswer()}
          </Button>
        )}
        <Button variant="secondary" onClick={home(() => openRecord(task.id))}>
          {m.shellWorkOpen()}
        </Button>
        {task.status === "done" && <PlayWork task={task} />}
      </div>
    </div>
  );
}

/** The deepest layer: every line of what happened, and the task board. */
function Everything({ tasks }: { tasks: readonly TaskView[] }) {
  const titles = useMemo(() => new Map(tasks.map(({ key, title }) => [key, title])), [tasks]);
  const [lines, setLines] = useState<readonly PanelFeedLine[]>([]);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    return appReadExecutor().subscribe(
      "feed.recent",
      {},
      { onValue: (value) => setLines(value as PanelFeedLine[]), onError: () => {} },
    );
  }, [open]);
  let day = "";
  return (
    <footer>
      <details onToggle={(event) => setOpen(event.currentTarget.open)}>
        <summary>{m.shellWorkLog()}</summary>
        <div className="gm-work-log">
          {[...lines].reverse().map((line, at): ReactNode => {
            const date = new Date(line.at).toDateString();
            const first = date !== day;
            day = date;
            return (
              // biome-ignore lint/suspicious/noArrayIndexKey: lines may say the same thing at the same time
              <p key={`${line.at}-${at}`} data-day={first ? "" : undefined}>
                <time>{formatTime(line.at, { hour: "2-digit", minute: "2-digit" })}</time>
                <span>
                  {line.taskKey && titles.has(line.taskKey) ? (
                    <>
                      <b>{titles.get(line.taskKey)}</b> ·{" "}
                    </>
                  ) : null}
                  {line.text}
                </span>
              </p>
            );
          })}
        </div>
      </details>
      <Button
        variant="ghost"
        onClick={() => runWindowCommand(panelCommandId("now", "board"), "command-search")}
      >
        {m.shellWorkBoard()}
      </Button>
    </footer>
  );
}
