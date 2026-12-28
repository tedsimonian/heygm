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
import { clearFinished, sawFinished } from "./finishedSeen";
import { openTray, openWork, type TrayKind } from "./studio";
import { areasOf, type FinishedFacts, sinceOf } from "./studioCount";
import { useBesideCase } from "./useBesideCase";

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

/** A sheet over the dimmed studio, under the message box, which `openTray(null)` closes. */
export function Tray({
  name,
  title,
  close,
  children,
}: {
  name: string;
  title: string;
  /** In place of the X, for a sheet whose way back has words of its own. */
  close?: ReactNode;
  children: ReactNode;
}) {
  const box = useRef<HTMLDivElement>(null);
  const light = useRef<HTMLDivElement>(null);
  useBesideCase(box, light, name === "finished");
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
  return (
    <div
      className="fm-tray-room"
      onPointerDown={(event) => event.target === event.currentTarget && openTray(null)}
    >
      <div ref={light} className="fm-tray-light" aria-hidden="true" />
      <div ref={box} role="dialog" aria-label={title} className="fm-tray" data-studio-tray={name}>
        <div className="fm-tray-head">
          <h2>{title}</h2>
          {close ?? (
            <IconButton label={m.shellVoiceClose()} onClick={() => openTray(null)}>
              <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M6 6l12 12M18 6 6 18" stroke="currentColor" strokeWidth="2" fill="none" />
              </svg>
            </IconButton>
          )}
        </div>
        {children}
      </div>
    </div>
  );
}

export function StudioTray({
  tray,
  asks,
  problems,
  finished,
  earlier,
  underway,
  working,
  resting,
}: FinishedFacts & {
  tray: TrayKind;
  asks: readonly Card[];
  problems: readonly Card[];
  working: readonly TaskView[];
  resting: readonly TaskView[];
}) {
  const now = useMinute();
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
  const cards = tray === "need" ? asks : tray === "bad" ? problems : [];
  const notes = tray === "finished" ? earlier : tray === "working" ? underway : [];
  const rows = [...working, ...resting].map((task) => ({ task, area: jobPlaceOf(task) }));
  const rests = new Set(resting.map((task) => task.id));

  const leave = (then: () => void) => () => {
    openTray(null);
    then();
  };
  const cardRow = (card: Card, tone: string) => (
    <OpenRow
      key={card.id}
      tone={tone}
      title={card.title}
      end={feedRelativeAge(card.createdAt, now)}
      onClick={leave(() => focusCard(card.id))}
    />
  );
  return (
    <Tray name={tray} title={title}>
      <div className="fm-tray-rows">
        {cards.map((card) => cardRow(card, tray))}
        {tray === "finished" && finished.length === 0 && (
          <p className="fm-work-soft">{m.shellFinishedEmpty()}</p>
        )}
        {tray === "finished" &&
          finished.map(({ card, task, at }) =>
            card ? (
              cardRow(card, "done")
            ) : (
              <OpenRow
                key={task.id}
                tone="done"
                title={task.title}
                small={helperTitle(task)}
                end={feedRelativeAge(at, now)}
                onClick={leave(() => {
                  sawFinished(task.id);
                  openRecord(task.id);
                })}
              />
            ),
          )}
        {tray === "working" &&
          (rows.length > NAMED
            ? areasOf(rows).map(({ area, count }) => (
                <OpenRow
                  key={area}
                  tone="work"
                  title={jobPlaceName(area)}
                  end={String(count)}
                  onClick={() => openWork(area)}
                />
              ))
            : rows.map(({ task }) => (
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
              )))}
        {notes.map((card) => cardRow(card, "rest"))}
      </div>
      <div className="fm-work-acts">
        <Button variant="secondary" onClick={() => openWork()}>
          {m.shellWorkOpenAll()}
        </Button>
        {tray === "finished" && finished.length > 0 && (
          <Button
            variant="ghost"
            onClick={leave(() => {
              for (const { card } of finished) if (card) void minimizeCard(card.id);
              for (const card of earlier) void minimizeCard(card.id);
              clearFinished();
            })}
          >
            {m.shellFinishedClear()}
          </Button>
        )}
      </div>
    </Tray>
  );
}
