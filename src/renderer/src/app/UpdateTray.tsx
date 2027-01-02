import type { GmFace } from "@shared/gmFace";
import { formatNumber } from "@shared/i18n/format";
import * as m from "@shared/i18n/messages.generated";
import type React from "react";
import { type RefObject, useEffect, useId, useLayoutEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { GmPortrait } from "../character/cartridge/GmPortrait";
import { StatusDot, type StatusDotTone } from "../design";
import { Blocks } from "../design/core/Blocks";
import { useModalKeys } from "../design/core/modalKeys";
import { motionEase, motionToken } from "../design/motion";
import { useCommandKeys } from "./keyHints";
import { setUpdateNoticeOpen as setOpen, useUpdateState } from "./updateState";
import "./updateTray.css";

// How HeyGM's own update looks in the top bar (docs/alpha.md, "Update
// channels"): a word with a lamp, and the tray it opens over the studio with
// the GM, one line and one main button. This computer's update
// (./UpdateIndicator.tsx) and the update of the computer this window controls
// (./HomeUpdateNotice.tsx) share both.

/** How many blocks an update's bar has. */
export const UPDATE_BLOCKS = 20;
export const updateBlocks = (percent: number): number =>
  Math.floor((percent / 100) * UPDATE_BLOCKS);

/** Where an update stands, as its chip, its title and the GM's face say it. */
export type UpdateMood = "new" | "getting" | "installing" | "ready" | "stopped";

const MOODS: Record<
  UpdateMood,
  { word: (percent?: number) => string; tone: StatusDotTone; title: () => string; face: GmFace }
> = {
  new: {
    word: () => m.shellUpdateChipNew(),
    tone: "ok",
    title: () => m.shellUpdateTitleNew(),
    face: "hello",
  },
  getting: {
    word: (percent) =>
      percent === undefined
        ? m.shellUpdateChipRunning()
        : m.shellUpdateChipPercent({ percent: formatNumber(Math.round(percent)) }),
    tone: "busy",
    title: () => m.shellUpdateTitleGetting(),
    face: "work",
  },
  installing: {
    word: () => m.shellUpdateChipRunning(),
    tone: "busy",
    title: () => m.shellUpdateTitleInstalling(),
    face: "work",
  },
  ready: {
    word: () => m.shellUpdateChipReady(),
    tone: "warn",
    title: () => m.shellUpdateTitleReady(),
    face: "star",
  },
  stopped: {
    word: () => m.shellUpdateChipStopped(),
    tone: "danger",
    title: () => m.shellUpdateTitleStopped(),
    face: "oops",
  },
};

/** The word in the top bar, and the tray it opens; closing gives the word its focus back. */
export function UpdateChip({
  mood,
  percent,
  version,
  children,
}: {
  mood: UpdateMood;
  percent?: number;
  version: string;
  /** The tray's inside. */
  children: React.ReactNode;
}) {
  const open = useUpdateState((state) => state.noticeOpen);
  const chip = useRef<HTMLButtonElement>(null);
  const keys = useCommandKeys("updates.show");
  const { word, tone } = MOODS[mood];
  const said = word(percent);
  return (
    <>
      <button
        ref={chip}
        type="button"
        className="gm-update-chip"
        data-update-chip={mood}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={`${said}. ${m.shellUpdateAvailable({ version })}`}
        {...keys}
        onClick={() => setOpen((value) => !value)}
      >
        <StatusDot tone={tone} label={said} nativeTitle={false} />
        {said}
      </button>
      {open && <Tray chip={chip}>{children}</Tray>}
    </>
  );
}

function Tray({
  chip,
  children,
}: {
  chip: RefObject<HTMLButtonElement | null>;
  children: React.ReactNode;
}) {
  const root = useRef<HTMLDivElement>(null);
  useModalKeys(root, () => setOpen(false));
  useLayoutEffect(() => {
    const el = root.current;
    const duration = el ? motionToken(el, "--dur-quick") : 0;
    if (!el || duration <= 0) return;
    const scale = motionToken(el, "--scale-pop") || 1;
    el.animate(
      [
        { opacity: 0, transform: `scale(${scale})` },
        { opacity: 1, transform: "none" },
      ],
      { duration, easing: motionEase(el) },
    );
  }, []);
  // A step that ends takes its button away: the next step's keeps the keyboard in the tray.
  useEffect(() => {
    if (document.activeElement === document.body)
      root.current?.querySelector<HTMLElement>("button:not(:disabled)")?.focus();
  });
  useEffect(
    () => () => {
      // Opened by its name from command search, there is nothing to go back to but the word.
      setTimeout(() => {
        if (document.activeElement === document.body) chip.current?.focus();
      });
    },
    [chip],
  );
  return createPortal(
    // biome-ignore lint/a11y/noStaticElementInteractions: Escape and Later close it from the keyboard
    <div
      className="gm-update-sheet"
      onPointerDown={(event) => {
        if (event.target === event.currentTarget) setOpen(false);
      }}
    >
      <div ref={root} className="gm-update-tray">
        {children}
      </div>
    </div>,
    document.body,
  );
}

/** A tray's inside: the GM, the title, what it says and its buttons, the main one first. */
export function UpdateTrayBody({
  mood,
  percent,
  children,
  buttons,
  details,
  ...hooks
}: {
  mood: UpdateMood;
  percent?: number;
  children: React.ReactNode;
  buttons: React.ReactNode;
  /** What only some people look for, one press deeper. */
  details?: React.ReactNode;
} & { [hook: `data-${string}`]: string }) {
  const id = useId();
  const { title, face } = MOODS[mood];
  const blocks = percent === undefined ? undefined : updateBlocks(percent);
  return (
    <div role="dialog" aria-modal="true" aria-labelledby={id} className="gm-update-body" {...hooks}>
      <GmPortrait face={face} width={112} lit={blocks ?? UPDATE_BLOCKS / 2} />
      <h2 id={id}>{title()}</h2>
      {blocks !== undefined && (
        <Blocks
          value={blocks}
          of={UPDATE_BLOCKS}
          label={m.updateDownloadProgress()}
          words={`${Math.round(percent ?? 0)}%`}
        />
      )}
      {children}
      <div className="gm-update-acts" data-update-buttons="">
        {buttons}
      </div>
      {details && (
        <details className="gm-update-details">
          <summary>{m.settingsAutomationDetails()}</summary>
          <div>{details}</div>
        </details>
      )}
    </div>
  );
}
