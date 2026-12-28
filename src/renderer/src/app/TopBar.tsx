import type { WindowControl, WindowState } from "@shared/channels/shell";
import * as m from "@shared/i18n/messages.generated";
import { MAC_WINDOW_BUTTONS_CLEARANCE, TOP_BAR_HEIGHT } from "@shared/macWindowButtons";
import type React from "react";
import { useCallback, useEffect, useRef, useState } from "react";
import { AmbientSoundControl } from "../ambient/AmbientSoundControl";
import { IconButton } from "../design";
import { thisDesktop, WINDOW_CONTROLS, WINDOW_CONTROLS_CLEARANCE } from "../design/core/desktop";
import { FirstMateLine } from "../devices/FirstMateSwitcher";
import { GameMenu } from "../game/GameMenu";
import { useFirstStart } from "../game/GoOn";
import { openGamePath } from "../game/gamePathStore";
import { CoveredCall } from "./CoveredCall";
import { useCommandKeys } from "./keyHints";
import { type BarRoom, ProjectFocusControl } from "./ProjectFocusControl";
import { ReducedMotionIndicator } from "./ReducedMotionIndicator";
import { openCommandSearch } from "./shellCommands";
import { useChatShown, useTucked } from "./side/SidePlace";
import { closeSide, openSide, useQuietStudio, useSide } from "./side/sideStore";
import { type ShellView, useShellStore } from "./store";
import { UpdateIndicator } from "./UpdateIndicator";
import { WorkSetupLine } from "./WorkSetupNotice";
import { WrappedDoor } from "./WrappedDoor";
import "./topBar.css";

const icoS = {
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.5,
  strokeLinecap: "round",
  strokeLinejoin: "round",
} as const;

const Ico = {
  back: (
    <svg width="16" height="16" viewBox="0 0 24 24" {...icoS} aria-hidden="true">
      <path d="m15 18-6-6 6-6" />
    </svg>
  ),
  // Lucide search and settings.
  find: (
    <svg width="18" height="18" viewBox="0 0 24 24" {...icoS} aria-hidden="true">
      <circle cx="11" cy="11" r="8" />
      <path d="m21 21-4.3-4.3" />
    </svg>
  ),
  settings: (
    <svg width="18" height="18" viewBox="0 0 24 24" {...icoS} aria-hidden="true">
      <path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  ),
  // The window's own buttons where the app draws them: Lucide minus,
  // square, copy and x.
  minimize: (
    <svg width="16" height="16" viewBox="0 0 24 24" {...icoS} aria-hidden="true">
      <path d="M5 12h14" />
    </svg>
  ),
  maximize: (
    <svg width="16" height="16" viewBox="0 0 24 24" {...icoS} aria-hidden="true">
      <rect width="18" height="18" x="3" y="3" rx="2" />
    </svg>
  ),
  restore: (
    <svg width="16" height="16" viewBox="0 0 24 24" {...icoS} aria-hidden="true">
      <rect width="14" height="14" x="8" y="8" rx="2" ry="2" />
      <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
    </svg>
  ),
  close: (
    <svg width="16" height="16" viewBox="0 0 24 24" {...icoS} aria-hidden="true">
      <path d="M18 6 6 18M6 6l12 12" />
    </svg>
  ),
};

/**
 * The window's own buttons where the app draws them (design skill readme,
 * "Linux desktop conventions"): Minimize, Maximize or Restore and Close
 * window at the top bar's right, over everything the window shows, as a
 * Mac's own buttons are at its left.
 */
function WindowControls() {
  const [state, setState] = useState<WindowState>({ maximized: false });
  useEffect(() => {
    let live = true;
    void window.heygm.app
      .windowState()
      .then((read) => {
        if (live) setState(read);
      })
      .catch(() => {});
    const stop = window.heygm.app.onWindowState(setState);
    return () => {
      live = false;
      stop();
    };
  }, []);
  const control = (which: WindowControl) => {
    void window.heygm.app
      .controlWindow(which)
      .then(setState)
      .catch(() => {});
  };
  return (
    <div
      data-window-controls=""
      style={
        {
          position: "fixed",
          top: 0,
          right: WINDOW_CONTROLS.inset,
          width: WINDOW_CONTROLS.width,
          height: TOP_BAR_HEIGHT,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          // Over the picture viewer and command search, as a Mac's buttons are.
          zIndex: 50,
          WebkitAppRegion: "no-drag",
        } as React.CSSProperties
      }
    >
      <IconButton label={m.shellTopBarMinimize()} onClick={() => control("minimize")}>
        {Ico.minimize}
      </IconButton>
      <IconButton
        label={state.maximized ? m.shellTopBarRestore() : m.shellTopBarMaximize()}
        onClick={() => control("maximize")}
      >
        {state.maximized ? Ico.restore : Ico.maximize}
      </IconButton>
      <IconButton
        label={m.shellTopBarCloseWindow()}
        // Ctrl+W closes the window where the app draws its own buttons (main/keyboard.ts).
        keys="Ctrl+W"
        aria-keyshortcuts="Control+W"
        onClick={() => control("close")}
      >
        {Ico.close}
      </IconButton>
    </div>
  );
}

/** An icon of the bar while its screen is the one shown, as a word is marked. */
const HERE: React.CSSProperties = { background: "var(--bg-3)", color: "var(--fg-1)" };

/** One word of the bar: a quiet button, marked while its screen is the one shown. */
function Word({
  children,
  here = false,
  ...rest
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { here?: boolean }) {
  return (
    <button
      {...rest}
      type="button"
      className="fm-bar-word"
      aria-current={here ? "page" : undefined}
    >
      {children}
    </button>
  );
}

export type TopBarProps = {
  view: ShellView;
  onView: (view: ShellView) => void;
  /** Ref target for initial focus when another screen opens. */
  backButtonRef?: React.Ref<HTMLButtonElement>;
};

/**
 * The window's bar: which game at the start, the studio's places as words in
 * the middle of the window, and Find and Settings at the end as the two icons
 * everyone knows, their names on rest (docs/renderer.md, "The top bar").
 */
export function TopBar({ view, onView, backButtonRef }: TopBarProps) {
  const noDrag = { WebkitAppRegion: "no-drag" } as React.CSSProperties;
  const home = view === "home";
  const settingsKeys = useCommandKeys("settings.open");
  const findKeys = useCommandKeys("commands.search");
  const { keys: _story, ...storyKeys } = useCommandKeys("story.open");
  const { keys: _editors, ...editorsKeys } = useCommandKeys("editors.open");
  // A Mac's own buttons sit inset at the left; where the app draws them,
  // they take the right (design skill readme, "Linux desktop conventions").
  const appControls = thisDesktop().windowControls === "app";
  const quiet = useQuietStudio();
  const tucked = useTucked();
  const sideOpen = useSide((side) => side.tab !== null) && !tucked;
  const chatShown = useChatShown();
  const start = useFirstStart();
  const barRef = useRef<HTMLDivElement>(null);
  const startRef = useRef<HTMLDivElement>(null);
  const endRef = useRef<HTMLDivElement>(null);
  // The room the project row may open into, over the bar's words: from the
  // bar's start to the buttons at its end, in the bar's own coordinates.
  const room = useCallback((): BarRoom | null => {
    const bar = barRef.current?.getBoundingClientRect();
    const start = startRef.current?.getBoundingClientRect();
    const end = endRef.current?.getBoundingClientRect();
    if (!startRef.current || !bar || !start || !end) return null;
    const edge = Number.parseFloat(getComputedStyle(startRef.current).paddingInlineStart);
    return { left: start.left - bar.left + edge - 12, right: end.left - bar.left };
  }, []);
  // The sound button stays while its music has played in this window, so
  // turning it off there does not take the button away from under the hand.
  const music = useShellStore((s) => s.ambientMusic);
  const [heard, setHeard] = useState(music);
  if (music && !heard) setHeard(true);
  return (
    <div
      ref={barRef}
      data-topbar=""
      style={
        {
          height: TOP_BAR_HEIGHT,
          // Room for a Mac's window buttons, which sit on the bar's line, or for
          // the window's own where the app draws them. The parts beside the words
          // hold it (topBar.css), so the words stay in the window's middle.
          "--bar-left": appControls ? "16px" : `${MAC_WINDOW_BUTTONS_CLEARANCE}px`,
          "--bar-right": appControls ? `${WINDOW_CONTROLS_CLEARANCE}px` : "16px",
        } as React.CSSProperties
      }
    >
      <div ref={startRef} data-topbar-start="">
        {/* Path and Story are words of this bar, so Studio beside them is the way back. */}
        {!home && view !== "game" && view !== "story" && (
          <button
            ref={backButtonRef}
            type="button"
            className="fm-bar-word"
            data-topbar-back=""
            aria-keyshortcuts="Escape"
            onClick={() => onView("home")}
          >
            {Ico.back}
            {m.shellTopBarBack()}
          </button>
        )}
        {/* Which game the window is about (docs/project-focus.md). */}
        {home && <ProjectFocusControl room={room} />}
        {home && quiet && start === "no" && <GameMenu />}
        {/* Which GM the window shows, and the switcher while several are kept (docs/view.md). */}
        {home && <FirstMateLine />}
        {/* The work notice put away with Not now, which reopens it (WorkSetupNotice). */}
        {home && <WorkSetupLine style={noDrag} />}
        {/* Beside the game, where there is room: at the end it would push the words off the middle. */}
        <UpdateIndicator />
      </div>
      <nav aria-label={m.shellNav()} data-topbar-nav="">
        <Word here={home || view === "work"} onClick={() => onView("home")}>
          {m.shellNavStudio()}
        </Word>
        <Word here={view === "game"} onClick={openGamePath} data-open-game-path="">
          {m.shellNavPath()}
        </Word>
        <Word {...storyKeys} here={view === "story"} onClick={() => onView("story")}>
          {m.storyTitle()}
        </Word>
        <Word {...editorsKeys} here={view === "editors"} onClick={() => onView("editors")}>
          {m.editorsTitle()}
        </Word>
      </nav>
      <div ref={endRef} data-topbar-actions="">
        {/* In December, Wrapped's door, first in the group (docs/usage.md, "The December door"). */}
        <WrappedDoor style={noDrag} hidden={!home} />
        {home && <ReducedMotionIndicator />}
        {/* The call, while this view covers its row in the message box (docs/live-voice.md, "The look"). */}
        <CoveredCall style={noDrag} covered={!home || (quiet && !chatShown)} />
        {(home || view === "game") && heard && <AmbientSoundControl />}
        {home && quiet && start === "no" && (
          <Word
            data-open-side=""
            aria-expanded={sideOpen}
            onClick={() => (sideOpen ? closeSide() : openSide())}
          >
            {m.shellSidePanels()}
          </Word>
        )}
        <IconButton
          {...findKeys}
          label={m.shellNavFind()}
          style={noDrag}
          aria-haspopup="dialog"
          onClick={() => openCommandSearch()}
        >
          {Ico.find}
        </IconButton>
        <IconButton
          {...settingsKeys}
          label={m.shellTopBarSettings()}
          style={view === "settings" ? { ...noDrag, ...HERE } : noDrag}
          aria-current={view === "settings" ? "page" : undefined}
          onClick={() => onView("settings")}
        >
          {Ico.settings}
        </IconButton>
      </div>
      {appControls && <WindowControls />}
    </div>
  );
}
