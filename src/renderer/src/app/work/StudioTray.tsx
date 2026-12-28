import type { Card } from "@shared/cards";
import * as m from "@shared/i18n/messages.generated";
import { feedRelativeAge } from "@shared/relativeAge";
import type { TaskView } from "@shared/tasks";
import { type ReactNode, useEffect, useRef } from "react";
import { helperTitle } from "../../character/cartridge/helperOf";
import { jobPlaceName } from "../../character/cartridge/paint";
import { jobPlaceOf } from "../../character/cartridge/places";
import { Button, IconButton } from "../../design";
import { useMinute } from "../../design/core/useMinute";
import { useShellStore } from "../store";
import { openTray, openWork, type TrayKind } from "./studio";
import { areasOf, sinceOf } from "./studioCount";

/** The most helpers the Working list names one by one; more are counted by area. */
const NAMED = 6;

/** One row of a list that opens what it names. */
export function OpenRow({
  tone,
  title,
  small,
  end,
  ...rest
}: {
  tone: string;
  title: ReactNode;
  small?: string | undefined;
  end?: string | undefined;
} & Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "title">) {
  return (
    <button {...rest} type="button" className="fm-work-row" data-open-row="">
      <i className="fm-lamp" data-tone={tone} aria-hidden="true" />
      <span>
        <b>{title}</b>
        {small && <small>{small}</small>}
      </span>
      {end && <time>{end}</time>}
    </button>
  );
}

export function StudioTray({
  tray,
  asks,
  problems,
  news,
  working,
  resting,
}: {
  tray: TrayKind;
  asks: readonly Card[];
  problems: readonly Card[];
  news: readonly Card[];
  working: readonly TaskView[];
  resting: readonly TaskView[];
}) {
  const now = useMinute();
  const box = useRef<HTMLDivElement>(null);
  const focusCard = useShellStore((s) => s.focusCard);
  const minimizeCard = useShellStore((s) => s.minimizeCard);
  const openRecord = useShellStore((s) => s.openRecord);
  const titles = {
    need: m.shellWorkNeedsYou,
    bad: m.shellWorkProblems,
    finished: m.shellFinishedTitle,
    working: m.shellWorkWorking,
  };
  const title = titles[tray]();
  const cards = tray === "working" ? null : { need: asks, bad: problems, finished: news }[tray];
  const rows = [...working, ...resting].map((task) => ({ task, area: jobPlaceOf(task) }));
  const rests = new Set(resting.map((task) => task.id));

  // Focus comes in, Escape or a press beside it closes, and focus goes back.
  useEffect(() => {
    const opener = document.activeElement;
    const inside = box.current;
    const every = (what: string) => [...(inside?.querySelectorAll<HTMLElement>(what) ?? [])];
    (every(".fm-work-row")[0] ?? every("button")[0])?.focus();
    const key = (event: KeyboardEvent) => {
      if (event.isComposing) return;
      // Tab goes round inside the list, as in every dialog; the arrows walk its rows.
      const buttons = every("button");
      const held = document.activeElement as HTMLElement | null;
      if (event.key === "Tab" && held && inside?.contains(held)) {
        const edge = event.shiftKey ? buttons[0] : buttons.at(-1);
        if (held !== edge) return;
        event.preventDefault();
        (event.shiftKey ? buttons.at(-1) : buttons[0])?.focus();
        return;
      }
      const rows = every(".fm-work-row");
      const at = held ? rows.indexOf(held) : -1;
      const to = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: rows.length - 1 }[event.key];
      if (at !== -1 && to !== undefined) {
        event.preventDefault();
        rows[to]?.focus();
        return;
      }
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopPropagation();
      openTray(null);
    };
    window.addEventListener("keydown", key, true);
    return () => {
      window.removeEventListener("keydown", key, true);
      const held = document.activeElement;
      if (opener instanceof HTMLElement && opener.isConnected)
        if (!held || held === document.body || inside?.contains(held)) opener.focus();
    };
  }, []);
  const leave = (then: () => void) => () => {
    openTray(null);
    then();
  };
  return (
    <div
      className="fm-tray-room"
      onPointerDown={(event) => event.target === event.currentTarget && openTray(null)}
    >
      <div ref={box} role="dialog" aria-label={title} className="fm-tray" data-studio-tray={tray}>
        <div className="fm-tray-head">
          <h2>{title}</h2>
          <IconButton label={m.shellVoiceClose()} onClick={() => openTray(null)}>
            <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M6 6l12 12M18 6 6 18" stroke="currentColor" strokeWidth="2" fill="none" />
            </svg>
          </IconButton>
        </div>
        <div className="fm-tray-rows">
          {cards ? (
            cards.length === 0 && tray === "finished" ? (
              <p className="fm-work-soft">{m.shellFinishedEmpty()}</p>
            ) : (
              cards.map((card) => (
                <OpenRow
                  key={card.id}
                  tone={tray === "finished" ? "done" : tray}
                  title={card.title}
                  end={feedRelativeAge(card.createdAt, now)}
                  onClick={leave(() => focusCard(card.id))}
                />
              ))
            )
          ) : rows.length > NAMED ? (
            areasOf(rows).map(({ area, count }) => (
              <OpenRow
                key={area}
                tone="work"
                title={jobPlaceName(area)}
                end={String(count)}
                onClick={() => openWork(area)}
              />
            ))
          ) : (
            rows.map(({ task }) => (
              <OpenRow
                key={task.id}
                tone={rests.has(task.id) ? "rest" : "work"}
                title={task.title}
                small={
                  rests.has(task.id)
                    ? `${helperTitle(task)} · ${m.shellWorkResting()}`
                    : helperTitle(task)
                }
                end={feedRelativeAge(sinceOf(task), now)}
                onClick={leave(() => openRecord(task.id))}
              />
            ))
          )}
        </div>
        <div className="fm-work-acts">
          <Button variant="secondary" onClick={() => openWork()}>
            {m.shellWorkOpenAll()}
          </Button>
          {tray === "finished" && news.length > 0 && (
            <Button
              variant="ghost"
              onClick={leave(() => {
                for (const card of news) void minimizeCard(card.id);
              })}
            >
              {m.shellFinishedClear()}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
