import * as m from "@shared/i18n/messages.generated";
import type { FrameTheme } from "@shared/plugins/frameDocument";
import { useCallback, useEffect, useLayoutEffect, useSyncExternalStore } from "react";
import { Button, IconButton } from "../../design";
import { RowMenu } from "../../design/core/RowMenu";
import type { SidePanelContribution } from "../../plugins/contributions";
import { createPanelSlot } from "../../plugins/createPanelSlotStore";
import { PANEL_LET_GO_MS } from "../../plugins/panelLetGo";
import { useRailSaid } from "../../plugins/panelRail";
import { PanelMount } from "../../plugins/Rail";
import { railStore } from "../../plugins/railStore";
import { ConversationCard } from "../ConversationCard";
import { useCardUp } from "../LastTurn";
import { useRailsFolded } from "../shellLayout";
import { useAtRest } from "../stage/atRest";
import { useShellStore } from "../store";
import {
  ACTIVITY,
  CHAT,
  closeSide,
  openSide,
  secondTab,
  showTwo,
  TASKS,
  tabsShown,
  useSide,
} from "./sideStore";
import "./sidePlace.css";

const closeIcon = (
  <svg
    width="16"
    height="16"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.5"
    strokeLinecap="round"
    aria-hidden="true"
  >
    <path d="M18 6 6 18M6 6l12 12" />
  </svg>
);

/** What the chat's four buttons start in the message box, for the person to finish. */
const STARTS = [
  { words: m.shellSideStartIdea, draft: m.shellSideStartIdeaDraft },
  { words: m.shellSideStartChange, draft: m.shellSideStartChangeDraft },
  { words: m.shellSideStartBroken, draft: m.shellSideStartBrokenDraft },
  { words: m.shellSideStartAsk, draft: m.shellSideStartAskDraft },
] as const;

/** Whether the chat is in front of the person now. */
export function useChatShown(): boolean {
  const shown = useSide((side) => tabsShown(side).includes(CHAT));
  const tucked = useTucked();
  return shown && !tucked;
}

/** A card with no room beside it stands alone, unless the person has the place in use. */
export function useTucked(): boolean {
  const cardUp = useCardUp();
  const folded = useRailsFolded();
  const overCard = useSide((side) => side.overCard);
  return cardUp && folded && !overCard;
}

/**
 * The studio's side place (docs/renderer.md, "The side place"): tabs for the
 * chat, Activity and Tasks, More for every other panel, and one or two of
 * them under it.
 */
export function SidePlace({
  panels,
  theme,
  away,
}: {
  panels: readonly SidePanelContribution[];
  theme: FrameTheme;
  away: boolean;
}) {
  const side = useSide();
  const cardUp = useCardUp();
  const tucked = useTucked();
  const resting = useAtRest(PANEL_LET_GO_MS);
  const ownPanels = useSyncExternalStore(
    createPanelSlot.subscribe,
    () => createPanelSlot.facts().panelsOn,
  );
  const titleOf = (id: string) => panels.find((panel) => panel.id === id)?.title ?? id;
  const main = panels.filter((panel) => panel.id === ACTIVITY || panel.id === TASKS);
  const others = panels.filter((panel) => !main.includes(panel));

  // A card that arrives leaves the place alone while the person is in it, and else has the stage to itself.
  useLayoutEffect(() => {
    if (!cardUp) return;
    const inUse = document.querySelector("[data-side-place]")?.contains(document.activeElement);
    useSide.setState({ overCard: inUse === true });
  }, [cardUp]);

  // A panel the GM was asked to show opens here; its switch in Settings only offers it again.
  useEffect(
    () =>
      railStore.subscribe(
        (() => {
          let was = railStore.layout().hiddenPanels;
          return () => {
            const now = railStore.layout().hiddenPanels;
            const asked = Object.keys({ ...was, ...now }).find(
              (id) => now[id] !== true && now[id] !== was[id],
            );
            was = now;
            if (asked && useShellStore.getState().view === "home") openSide(asked);
          };
        })(),
      ),
    [],
  );

  // A panel that was switched off or taken away leaves its tab.
  const { tab } = side;
  const gone = tab !== null && tab !== CHAT && !panels.some((panel) => panel.id === tab);
  useEffect(() => {
    if (gone) closeSide();
  }, [gone]);

  if (tab === null || gone) return null;
  const shown = tabsShown(side);
  const second = secondTab(side);
  const extra = others.find((panel) => panel.id === tab);
  const tabButton = (id: string, words: string) => (
    <button
      key={id}
      type="button"
      className="fm-side-tab"
      data-side-tab={id}
      aria-pressed={shown.includes(id)}
      onClick={() => openSide(id)}
    >
      {words}
    </button>
  );
  return (
    <aside
      data-rail="right"
      data-side-place={tucked ? "tucked" : "open"}
      aria-label={m.shellSidePanels()}
      inert={away || tucked}
    >
      <div className="fm-side-tabs">
        {tabButton(CHAT, m.shellSideChat())}
        {main.map((panel) => tabButton(panel.id, panel.title))}
        {extra && tabButton(extra.id, extra.title)}
        {(others.length > 0 || ownPanels) && (
          <RowMenu
            label={m.shellSideMoreLabel()}
            word={m.shellSideMore()}
            items={[
              ...others.map((panel) => ({
                id: panel.id,
                label: panel.title,
                onSelect: () => openSide(panel.id),
              })),
              ...(ownPanels
                ? [
                    {
                      id: "own",
                      label: m.panelOwnTitle(),
                      detail: m.panelOwnHint(),
                      onSelect: () => void createPanelSlot.startAsk(),
                    },
                  ]
                : []),
            ]}
          />
        )}
        <IconButton
          label={m.shellSideClose()}
          keys="Esc"
          aria-keyshortcuts="Escape"
          onClick={closeSide}
          style={{ marginInlineStart: "auto" }}
        >
          {closeIcon}
        </IconButton>
      </div>
      {shown.includes(CHAT) && <SideChat />}
      {panels
        .filter((panel) => side.opened.includes(panel.id) || shown.includes(panel.id))
        .map((panel) => (
          <PlacedPanel
            key={panel.id}
            panel={panel}
            theme={theme}
            resting={resting}
            shown={shown.includes(panel.id)}
            second={panel.id === second}
          />
        ))}
      <div className="fm-side-foot">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => showTwo(!side.two)}
          title={
            side.two || tab === null
              ? undefined
              : titleOf(secondTab({ tab, two: true }) ?? ACTIVITY)
          }
        >
          {side.two ? m.shellSideShowOne() : m.shellSideShowTwo()}
        </Button>
      </div>
    </aside>
  );
}

/** One panel in the place, or the words that say it has nothing yet. */
function PlacedPanel({
  panel,
  theme,
  resting,
  shown,
  second,
}: {
  panel: SidePanelContribution;
  theme: FrameTheme;
  resting: boolean;
  shown: boolean;
  second: boolean;
}) {
  const { subscribe, get } = panel.source;
  const content = useSyncExternalStore(subscribe, get, get);
  const said = useRailSaid(panel.id);
  const empty = content === null || (panel.rail?.decides === true && said.shown !== true);
  return (
    <>
      <PanelMount
        panel={panel}
        theme={theme}
        resting={resting}
        folded={false}
        held={false}
        overflow={!shown}
        placed={second ? "second" : "first"}
      />
      {shown && empty && (
        <p className="fm-side-empty" data-second={second ? "" : undefined}>
          {m.shellSideEmpty({ title: panel.title })}
        </p>
      )}
    </>
  );
}

/** The whole talk with the GM, with the message box at its foot. */
function SideChat() {
  const entry = useSide((side) => side.entry);
  const tucked = useTucked();
  const answers = useShellStore((s) => s.lastTurnReplySeq);
  const busy = useShellStore((s) => s.firstmateBusy);
  const writing = useShellStore(
    (s) =>
      s.inputText !== "" ||
      s.recording ||
      s.attachments.length + s.pastes.length + s.attachedFiles.length > 0,
  );
  const foot = useCallback((node: HTMLElement | null) => useSide.setState({ foot: node }), []);
  // What was answered in front of the person is read.
  useEffect(() => {
    if (!tucked) useSide.setState({ readTo: answers });
  }, [answers, tucked]);
  return (
    <section
      className="fm-side-chat"
      data-side-chat=""
      // One of the window's parts F6 moves between (../regions.ts).
      data-window-region="main-message"
      aria-label={m.shellSideChat()}
    >
      <ConversationCard entry={entry} width="100%" bare />
      {!writing && !busy && (
        <div className="fm-side-starts">
          {STARTS.map(({ words, draft }) => (
            <Button
              key={words()}
              variant="secondary"
              size="sm"
              onClick={() => useShellStore.getState().beginDraft(`${draft()} `)}
            >
              {words()}
            </Button>
          ))}
        </div>
      )}
      <div ref={foot} className="fm-side-box" />
    </section>
  );
}
