import { formatDate, formatNumber } from "@shared/i18n/format";
import * as m from "@shared/i18n/messages.generated";
import { type KeyboardEvent, useEffect, useRef, useState } from "react";
import { focusWithRing } from "../focus";
import { Button } from "./Button";
import { IconButton } from "./IconButton";
import "./dayPicker.css";

const pad = (value: number) => String(value).padStart(2, "0");
/** A day as a form keeps it: the local year, month and day. */
export const dayText = (day: Date) =>
  `${day.getFullYear()}-${pad(day.getMonth() + 1)}-${pad(day.getDate())}`;

const dayOf = (text: string): Date | null => {
  const parts = /^(\d{4,})-(\d{2})-(\d{2})$/.exec(text);
  return parts ? new Date(Number(parts[1]), Number(parts[2]) - 1, Number(parts[3])) : null;
};
const plus = (day: Date, days: number) =>
  new Date(day.getFullYear(), day.getMonth(), day.getDate() + days);
/** The same day in another month, or that month's last one. */
const plusMonths = (day: Date, months: number) => {
  const last = new Date(day.getFullYear(), day.getMonth() + months + 1, 0);
  return new Date(last.getFullYear(), last.getMonth(), Math.min(day.getDate(), last.getDate()));
};

const chevron = (d: string) => (
  <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
    <path d={d} stroke="currentColor" strokeWidth="2" fill="none" />
  </svg>
);

/**
 * A day to come, picked from a month (design skill `components/core/DayPicker.prompt.md`):
 * a button that says the day and opens a small calendar under it. The arrows walk days,
 * Page Up and Page Down walk months, Enter picks, and Escape or a press beside it closes.
 */
export function DayPicker({
  value,
  onChange,
  label,
}: {
  /** `YYYY-MM-DD`, or empty while no day is picked. */
  value: string;
  onChange: (value: string) => void;
  label: string;
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const picked = dayOf(value);
  const today = plus(new Date(), 0);
  const [at, setAt] = useState<Date>(picked ?? today);
  const first = new Date(at.getFullYear(), at.getMonth(), 1);
  // Weeks start on Monday, as the days of a weekly job do.
  const start = plus(first, -((first.getDay() + 6) % 7));
  const weeks = Array.from({ length: 6 }, (_, week) =>
    Array.from({ length: 7 }, (_, day) => plus(start, week * 7 + day)),
  ).filter(([monday]) => monday && plusMonths(first, 1) > monday);

  const close = (refocus: boolean) => {
    setOpen(false);
    if (refocus) opener.current?.focus();
  };
  const go = (day: Date) => setAt(day < today ? today : day);
  const held = dayText(at);
  useEffect(() => {
    if (!open) return;
    const cell = root.current?.querySelector<HTMLElement>(`[data-day="${held}"]`);
    // The month's own arrows keep the keyboard while they are pressed.
    if (cell && !document.activeElement?.closest("[data-day-month]")) focusWithRing(cell);
  }, [open, held]);
  useEffect(() => {
    if (!open) return;
    const away = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", away, true);
    return () => document.removeEventListener("pointerdown", away, true);
  }, [open]);

  const onKeyDown = (event: KeyboardEvent) => {
    if (!open) return;
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      close(true);
      return;
    }
    if (!(event.target as HTMLElement).dataset.day) return;
    const rtl = getComputedStyle(event.currentTarget).direction === "rtl" ? -1 : 1;
    const to = {
      ArrowLeft: () => plus(at, -rtl),
      ArrowRight: () => plus(at, rtl),
      ArrowUp: () => plus(at, -7),
      ArrowDown: () => plus(at, 7),
      PageUp: () => plusMonths(at, -1),
      PageDown: () => plusMonths(at, 1),
    }[event.key];
    if (!to) return;
    event.preventDefault();
    go(to());
  };
  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: the keys walk the days inside
    <div
      ref={root}
      className="fm-day"
      onKeyDown={onKeyDown}
      onBlur={(event) => {
        if (event.relatedTarget && !root.current?.contains(event.relatedTarget)) setOpen(false);
      }}
    >
      <Button
        ref={opener}
        type="button"
        variant="secondary"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={picked ? `${label}: ${formatDate(picked, { dateStyle: "full" })}` : label}
        data-day-open=""
        onClick={() => {
          setAt(picked && picked >= today ? picked : today);
          setOpen(!open);
        }}
      >
        {picked
          ? formatDate(picked, {
              weekday: "short",
              day: "numeric",
              month: "short",
              year: "numeric",
            })
          : label}
      </Button>
      {open && (
        <div role="dialog" aria-label={label} className="fm-day-month">
          <div className="fm-day-head" data-day-month="">
            <IconButton
              label={m.uiDayMonthBefore()}
              disabled={first <= today}
              onClick={() => go(plusMonths(at, -1))}
            >
              {chevron("m15 6-6 6 6 6")}
            </IconButton>
            <b aria-live="polite">{formatDate(at, { month: "long", year: "numeric" })}</b>
            <IconButton label={m.uiDayMonthAfter()} onClick={() => go(plusMonths(at, 1))}>
              {chevron("m9 6 6 6-6 6")}
            </IconButton>
          </div>
          <div className="fm-day-grid">
            {weeks[0]?.map((day) => (
              <span key={day.getDay()} aria-hidden="true">
                {formatDate(day, { weekday: "narrow" })}
              </span>
            ))}
            {weeks.flat().map((day) => {
              const text = dayText(day);
              return day.getMonth() !== at.getMonth() ? (
                <i key={text} />
              ) : (
                <button
                  key={text}
                  type="button"
                  data-day={text}
                  aria-label={formatDate(day, { dateStyle: "full" })}
                  aria-pressed={text === value}
                  aria-current={text === dayText(today) ? "date" : undefined}
                  disabled={day < today}
                  tabIndex={text === held ? 0 : -1}
                  onClick={() => {
                    onChange(text);
                    close(true);
                  }}
                >
                  {formatNumber(day.getDate())}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
