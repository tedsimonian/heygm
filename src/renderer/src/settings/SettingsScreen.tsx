import type { ThisMac } from "@shared/devices";
import * as m from "@shared/i18n/messages.generated";
import {
  SETTINGS_INNERS,
  SETTINGS_PAGE_IDS,
  SETTINGS_PAGES,
  type SettingsInner,
  type SettingsInnerId,
  type SettingsPageId,
  settingsSpotOf,
} from "@shared/settingsLayout";
import { type KeyboardEvent, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { useShellStore } from "../app/store";
import { Button } from "../design";
import { focusMoved, focusShowsRing } from "../design/focus";
import { hasShellPainted } from "../design/reveals";
import { sectionWaitsForUpdate, showsSection } from "../devices/viewWords";
import type { SettingsSectionContribution } from "../plugins/contributions";
import { FrameMount } from "../plugins/frames/FrameMount";
import { orderSettingsSections, pluginHost, useContributions } from "../plugins/host";
import { INNER_BODIES, PAGE_BODIES } from "./pages/bodies";
import { SettingsPlaceContext, type SettingsPlaceNow, WaitsForUpdate } from "./pages/pageParts";
import { SettingsFindField } from "./SettingsFindField";
import { SettingsFoot } from "./SettingsFoot";
import { SettingsFound } from "./SettingsFound";
import { SharingAsk } from "./SharingSection";
import "./settingsScreen.css";
import { SETTINGS_TOP_PAD_PX } from "./settingRows";
import { useSettingsLanding } from "./settingsLanding";

/**
 * Settings as a shell state (not a route): eight pages in one column on the
 * left, the shown page beside them, its inner pages behind Open buttons and
 * what is rarely changed behind More options (docs/settings.md; design skill
 * `components/core/SettingsTabs.prompt.md`). The `settings-section` registry
 * (docs/ui-plugins.md) says which sections this window offers; where each
 * stands is `settingsLayout.ts`'s.
 */

/**
 * Each section's own width, its side gutters included: the room it takes
 * beside the tab column, never more.
 */
const SECTION_WIDTH: Record<SettingsSectionContribution["width"], number> = {
  standard: 788,
  wide: 1080,
};

/** The inner pages that are a board or a list beside its details, and need the wider room. */
const WIDE_INNERS: ReadonlySet<SettingsInnerId> = new Set([
  "games",
  "jobs",
  "keep-open",
  "models",
  "observe",
  "used",
]);

const settingsInner = (id: SettingsInnerId): SettingsInner => SETTINGS_INNERS[id];

/** The page list on the left (design skill `components/core/SettingsTabs.prompt.md`). */
const TAB_COLUMN_PX = 200;
const TAB_GAP_PX = 32;
/** The column's side gutters, each. */
const GUTTER_PX = 20;

/**
 * The page's column: the tab column, the room after it and the widest
 * section, the same width whichever tab is shown, so the tabs never move
 * when the section changes.
 */
export const SETTINGS_COLUMN_PX = TAB_COLUMN_PX + TAB_GAP_PX + SECTION_WIDTH.wide;

export function settingsColumnStyle() {
  return {
    width: SETTINGS_COLUMN_PX,
    maxWidth: "100%" as const,
    // Include the side gutters in the width cap, even when a section's
    // intrinsic size keeps this flex item from shrinking further.
    boxSizing: "border-box" as const,
    padding: `8px ${GUTTER_PX}px 48px`,
  };
}

/** The most a section takes beside the tabs: its own width less the gutters it no longer has. */
export function sectionMaxWidth(width: SettingsSectionContribution["width"] = "wide"): number {
  return SECTION_WIDTH[width] - GUTTER_PX * 2;
}

function useOfferedSections(sections: readonly SettingsSectionContribution[]) {
  const [gates, setGates] = useState<Record<string, boolean>>({});
  useEffect(() => {
    let cancelled = false;
    for (const section of sections) {
      if (!section.enabled) continue;
      void Promise.resolve()
        .then(() => section.enabled?.() ?? true)
        .catch(() => false)
        .then((enabled) => {
          if (!cancelled) setGates((prev) => ({ ...prev, [section.id]: enabled }));
        });
    }
    return () => {
      cancelled = true;
    };
  }, [sections]);
  return orderSettingsSections(sections).filter(
    (section) => !section.enabled || gates[section.id] === true,
  );
}

/** The sections this app shows (`showsSection`, docs/view.md). */
export function sectionsFor<T extends Pick<SettingsSectionContribution, "onAView">>(
  sections: readonly T[],
  thisMac: ThisMac | null,
): T[] {
  return sections.filter((section) => showsSection(thisMac, section));
}

/** What the panel shows: a page, one inner page of it, or a section a plugin added. */
type At = {
  page: SettingsPageId;
  inner: SettingsInnerId | null;
  added: string | null;
  /** The section a place was asked for by, whose rows a landing waits for. */
  section: string | null;
};

const START: At = { page: "basics", inner: null, added: null, section: null };

/** The section whose gates the panel follows and tests know it by: an inner page's own, else the page. */
function sectionOf(at: At): string {
  return at.added ?? (at.inner ? SETTINGS_INNERS[at.inner].section : at.page);
}

export function SettingsScreen() {
  const thisMac = useShellStore((s) => s.thisMac);
  const offered = sectionsFor(
    useOfferedSections(useContributions(pluginHost.settingsSections)),
    thisMac,
  );
  const added = offered.filter((section) => settingsSpotOf(section.id) === undefined);
  const requestedSection = useShellStore((s) => s.settingsSection);
  const [at, setAt] = useState<At>(START);
  const [query, setQuery] = useState("");
  // A page with places of its own, such as one computer in Devices, draws its own way back and name.
  const [inside, setInside] = useState(false);
  // The pages whose More options is open; one stays open while its inner page is.
  const [opened, setOpened] = useState<ReadonlySet<SettingsPageId>>(new Set());
  const setMore = (page: SettingsPageId, open: boolean) =>
    setOpened((held) => {
      const next = new Set(held);
      if (open) next.add(page);
      else next.delete(page);
      return next;
    });
  // Taken while drawing, so what a card or a command named is on the page asked
  // for before anything on the page that was shown could answer it.
  const [taken, setTaken] = useState<string | null>(null);
  if (taken !== requestedSection) {
    setTaken(requestedSection);
    if (requestedSection) show(requestedSection);
  }
  useEffect(() => {
    if (requestedSection) useShellStore.getState().clearSettingsSection();
  }, [requestedSection]);
  function show(requestedSection: string) {
    const state = useShellStore.getState();
    const landing = state.settingsLanding;
    const item =
      landing?.section === requestedSection
        ? landing.item
        : state.settingsItem?.section === requestedSection
          ? state.settingsItem.item
          : null;
    const spot = settingsSpotOf(requestedSection, item);
    setQuery("");
    if (spot) {
      setAt({
        page: spot.page,
        inner: spot.inner ?? null,
        added: null,
        section: requestedSection,
      });
      if (spot.more) setOpened((held) => new Set([...held, spot.page]));
    } else setAt({ ...START, page: "tools", added: requestedSection, section: requestedSection });
  }
  const shown = `${at.page}:${at.inner ?? at.added ?? ""}`;
  const previous = useRef<string | undefined>(undefined);
  const changed = useRef(hasShellPainted());
  if (previous.current !== undefined && previous.current !== shown) changed.current = true;
  useEffect(() => {
    previous.current = shown;
  }, [shown]);
  const ids = useId();
  const tabDomId = (id: string) => `${ids}-tab-${id}`;
  const panelDomId = `${ids}-panel`;
  const scroller = useRef<HTMLDivElement>(null);
  const tabList = useRef<HTMLDivElement>(null);
  const column = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  // A row a card, show-settings or a panel named, landed on once drawn.
  const missing = useSettingsLanding(at.section ?? undefined, column);
  const go = (next: At) => {
    setQuery("");
    setAt(next);
    scroller.current?.scrollTo({ top: 0 });
  };
  // The control that takes focus once an inner page opened or closed is drawn.
  const focusNext = useRef<{ selector: string; ring: boolean } | null>(null);
  useLayoutEffect(() => {
    void shown;
    const next = focusNext.current;
    focusNext.current = null;
    if (!next) return;
    const found = panel.current?.querySelector<HTMLElement>(next.selector);
    if (found) focusMoved(found, next.ring);
  }, [shown]);
  const place: SettingsPlaceNow = {
    thisMac,
    offered: new Set(offered.map((section) => section.id)),
    waiting: new Set(
      offered
        .filter((section) => sectionWaitsForUpdate(thisMac, section))
        .map((section) => section.id),
    ),
    open: (inner) => {
      focusNext.current = { selector: "[data-settings-back] button", ring: focusShowsRing() };
      const spot = settingsSpotOf(inner);
      go(
        spot?.inner
          ? { page: spot.page, inner: spot.inner, added: null, section: null }
          : { ...START, page: "tools", added: inner },
      );
    },
    added: added.map(({ id, label }) => ({ id, label })),
    inside,
    setInside,
    moreOpen: opened.has(at.page),
    setMore: (open) => setMore(at.page, open),
  };
  const back = () => {
    const from = at.inner ?? at.added;
    const waitsBehindMore =
      at.added !== null || (at.inner !== null && settingsInner(at.inner).more === true);
    if (waitsBehindMore) setMore(at.page, true);
    focusNext.current = {
      selector: `[data-settings-open="${CSS.escape(from ?? "")}"]`,
      ring: focusShowsRing(),
    };
    go({ page: at.page, inner: null, added: null, section: null });
  };
  // The tabs pattern (docs/keyboard.md, "Lists and Settings"): one Tab stop,
  // the arrows move to the next page in the column and open it, Home and End
  // to the ends.
  const onTabKey = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const next = tabStep(event.key, SETTINGS_PAGE_IDS.indexOf(at.page), SETTINGS_PAGE_IDS.length);
    const page = next === null ? undefined : SETTINGS_PAGE_IDS[next];
    if (!page) return;
    event.preventDefault();
    go({ ...START, page });
    tabList.current?.querySelector<HTMLElement>(`#${CSS.escape(tabDomId(page))}`)?.focus();
  };
  const section = offered.find((one) => one.id === sectionOf(at));
  const searching = query.trim() !== "";
  const deeper = at.inner !== null || at.added !== null;
  const width =
    !searching && (at.added !== null || (at.inner !== null && WIDE_INNERS.has(at.inner)))
      ? "wide"
      : "standard";
  const body = () => {
    if (at.inner === null && at.added === null) {
      const Page = PAGE_BODIES[at.page];
      return <Page key={at.page} />;
    }
    if (!section) return null;
    if (sectionWaitsForUpdate(thisMac, section)) return <WaitsForUpdate mac={thisMac} />;
    const Own = at.inner ? INNER_BODIES[at.inner] : undefined;
    if (Own) return <Own key={at.inner} />;
    if (section.frame) return <FrameSection key={section.id} section={section} />;
    return section.Component ? <section.Component key={section.id} /> : null;
  };
  return (
    <div
      ref={scroller}
      data-screen-label="Settings"
      style={{
        // The scroll region starts where the top bar ends (52px), so a row
        // never slides under the title; the column still begins at 64.
        position: "absolute",
        top: 52,
        right: 0,
        bottom: 0,
        left: 0,
        paddingTop: SETTINGS_TOP_PAD_PX,
        display: "flex",
        justifyContent: "center",
        // The column grows with its page rather than stretching to the
        // window, so a long page still ends on the column's bottom padding.
        alignItems: "flex-start",
        overflowY: "auto",
        // A scroll bar that takes room keeps its room whether or not this
        // page scrolls, so the column, the tabs and the page never move
        // or narrow when it comes and goes (docs/renderer.md, "Card body sizing").
        scrollbarGutter: "stable",
      }}
    >
      <div ref={column} data-settings-column style={settingsColumnStyle()}>
        <SharingAsk />
        <div data-settings-columns="">
          <div data-settings-nav="">
            <h2 data-settings-title="">{m.shellTopBarSettings()}</h2>
            <SettingsFindField query={query} onQuery={setQuery} results={panelDomId} />
            <div
              ref={tabList}
              role="tablist"
              aria-label={m.settingsScreenSections()}
              aria-orientation="vertical"
              // One of the window's parts F6 moves between (app/regions.ts).
              data-window-region="settings-tabs"
              data-settings-tabs=""
              onKeyDown={onTabKey}
            >
              {SETTINGS_PAGE_IDS.map((id) => (
                <button
                  key={id}
                  id={tabDomId(id)}
                  type="button"
                  role="tab"
                  data-settings-tab={id}
                  aria-selected={at.page === id}
                  aria-controls={panelDomId}
                  tabIndex={at.page === id ? 0 : -1}
                  onClick={() => go({ ...START, page: id })}
                >
                  <span data-settings-tab-label="">{SETTINGS_PAGES[id].title()}</span>
                </button>
              ))}
            </div>
            <SettingsPlaceContext.Provider value={place}>
              <SettingsFoot />
            </SettingsPlaceContext.Provider>
          </div>
          <SettingsPlaceContext.Provider value={place}>
            <div
              key={searching ? "search" : shown}
              ref={panel}
              id={panelDomId}
              role="tabpanel"
              aria-labelledby={tabDomId(at.page)}
              tabIndex={-1}
              data-settings-page={at.page}
              data-settings-inner={at.inner ?? at.added ?? undefined}
              data-settings-section={sectionOf(at)}
              // One of the window's parts F6 moves between (app/regions.ts).
              data-window-region="settings-section"
              data-in-place-reveal={changed.current ? "fade" : undefined}
              style={{
                flex: "1 1 0",
                minWidth: 0,
                maxWidth: sectionMaxWidth(width),
              }}
            >
              {searching ? (
                <SettingsFound query={query} />
              ) : (
                <>
                  {deeper && (
                    <div data-settings-back="">
                      <Button variant="ghost" size="sm" onClick={back}>
                        {m.settingsBackTo({ page: SETTINGS_PAGES[at.page].title() })}
                      </Button>
                    </div>
                  )}
                  {!inside && <PanelHead at={at} {...(section ? { label: section.label } : {})} />}
                  {missing && (
                    <p role="status" data-setting-missing={missing.item}>
                      {m.settingsPlaceMissing({ setting: missing.title() })}
                    </p>
                  )}
                  {body()}
                </>
              )}
            </div>
          </SettingsPlaceContext.Provider>
        </div>
      </div>
    </div>
  );
}

/** The page's or inner page's name, and one line on what it holds. */
function PanelHead({ at, label }: { at: At; label?: string }) {
  const words = at.inner ? SETTINGS_INNERS[at.inner] : at.added ? null : SETTINGS_PAGES[at.page];
  return (
    <header data-settings-head="">
      <h2>{words ? words.title() : label}</h2>
      {words && <p>{words.about()}</p>}
    </header>
  );
}

/**
 * Where an arrow, Home or End moves among `count` tabs from `at`, or null
 * for a key that moves nothing. The tabs stand in a column, so ↓ and ↑ go
 * to the next and previous; → and ← do the same, as they did when the tabs
 * stood in a row. The arrows wrap around, as tabs do.
 */
export function tabStep(key: string, at: number, count: number): number | null {
  if (count <= 0) return null;
  switch (key) {
    case "ArrowDown":
    case "ArrowRight":
      return (at + 1) % count;
    case "ArrowUp":
    case "ArrowLeft":
      return (at - 1 + count) % count;
    case "Home":
      return 0;
    case "End":
      return count - 1;
    default:
      return null;
  }
}

/**
 * A Tier-2 section: its template mounted in the frame vehicle, filling the
 * section's height beside the tab column (top bar 64 + column pad 8 +
 * bottom pad 48 = 120), with the plugin's declared reads as its whole
 * data surface and no actions - a settings frame is display-only.
 */
function FrameSection({ section }: { section: SettingsSectionContribution }) {
  const theme = useShellStore((s) => s.theme);
  if (!section.frame) return null;
  return (
    <div data-settings-frame={section.id} style={{ height: "calc(100vh - 120px)", minHeight: 480 }}>
      <FrameMount
        title={section.label}
        template={section.frame}
        spec={{
          pluginId: section.pluginId,
          reads: pluginHost.declaredReads(section.pluginId),
          grant: pluginHost.grantOf(section.pluginId),
          actions: [],
          onAction: () => {},
        }}
        theme={theme}
        layout="fill"
      />
    </div>
  );
}
