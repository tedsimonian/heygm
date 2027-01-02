import type { TakeOverOffer } from "@shared/devices";
import { type GmRow, type GmsView, type ShowGmRefusal, switches } from "@shared/gms";
import * as m from "@shared/i18n/messages.generated";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useCommandKeys } from "../app/keyHints";
import { useShellStore } from "../app/store";
import { StatusDot, type StatusDotTone } from "../design";
import {
  EDGE,
  MENU_ITEMS,
  MenuPanel,
  type RowMenuItem,
  stepMenuFocus,
} from "../design/core/MenuPanel";
import { usePopoverPresence } from "../design/motion";
import { RemoteControlLineView, useCatchUp } from "./RemoteControl";
import { isView } from "./viewWords";
import "./remoteControl.css";

/**
 * The top line while this computer keeps more than one GM (design
 * skill `components/devices/RemoteControl`, "Several GMs";
 * docs/view.md): it names the one the window shows and is their switcher. A
 * press or its key opens a menu in place with each GM, how it
 * answers from here and the shown one marked, then Add another GM
 * and Manage GMs. With one kept it is today's line.
 */

/** Space between the line and its menu. */
const GAP = 4;

/** What a row's line under its name says: where it is, or how it answers from here. */
export function reachWords(row: GmRow): string {
  if (row.reach === "shown") return m.devicesGmsShownNow();
  if (row.own) return m.devicesGmsThisComputer();
  if (row.reach === "answers") return m.devicesGmsAnswers();
  if (row.reach === "not-answering") return m.devicesGmsNotAnswering();
  if (row.reach === "cannot-control") return m.devicesGmsCannotControl();
  return m.devicesGmsChecking();
}

/**
 * The dot beside a GM: answering or shown, not answering from here,
 * still checking, or idle where it does not let this computer control it.
 */
export function reachTone(row: GmRow): StatusDotTone {
  if (row.reach === "not-answering") return "warn";
  if (row.reach === "cannot-control") return "idle";
  if (row.reach === "checking") return "ring";
  return "ok";
}

/** Why the window did not switch to a GM. */
export function refusedWords(refused: ShowGmRefusal): string {
  if (refused === "remote-access-disabled") return m.settingsPolicyRemoteOff();
  return refused === "busy" ? m.devicesGmsRefusedBusy() : m.devicesGmsRefusedNotKept();
}

/**
 * Switches the window to a kept GM, from the switcher, Settings ->
 * Devices or command search. A refusal is kept for that GM's item
 * and row to say; `menu` opens the switcher's menu to say it where the pick
 * left nothing on screen.
 */
export async function showGm(id: string, { menu }: { menu: boolean }): Promise<void> {
  useShellStore.setState({ gmRefused: null });
  const answer = await window.heygm.devices
    .showGm(id)
    .catch(() => ({ shown: false, refused: "busy" as const }));
  if (answer.shown) return;
  useShellStore.setState({
    gmRefused: { id, refused: answer.refused ?? "busy" },
    ...(menu ? { gmsOpen: true } : {}),
  });
}

/** Why a row offers Take over: its computer slept, quit or is out of reach. */
export function takeOverWhy(name: string, offer: TakeOverOffer): string {
  if (offer.goodbye === "sleep") return m.settingsTakeOverSlept({ name });
  if (offer.goodbye === "quit") return m.settingsTakeOverQuit({ name });
  return m.settingsTakeOverLost({ name });
}

/**
 * The menu's items: each GM with its reach, the shown one checked,
 * then the two ways on. A GM that cannot be switched to but offers
 * Take over has a Take over item under it, which opens its row's question
 * in Settings -> Devices without switching (docs/view.md, "A computer that
 * cannot control").
 */
export function switcherItems(
  view: GmsView,
  refused: { id: string; refused: ShowGmRefusal } | null,
  actions: {
    show: (id: string) => void;
    takeOver: (id: string) => void;
    add: () => void;
    manage: () => void;
  },
): RowMenuItem[] {
  return [
    ...view.rows.flatMap((row): RowMenuItem[] => [
      {
        id: `gm-${row.id}`,
        label: row.name,
        detail: refused?.id === row.id ? refusedWords(refused.refused) : reachWords(row),
        leading: <StatusDot tone={reachTone(row)} label={reachWords(row)} nativeTitle={false} />,
        chosen: row.id === view.shown,
        disabled: row.reach === "cannot-control",
        onSelect: () => actions.show(row.id),
      },
      ...(row.takeOver
        ? [
            {
              id: `gm-take-over-${row.id}`,
              label: m.settingsGmsTakeOverNamed({ name: row.name }),
              // It cannot take over until that computer said what taking over needs.
              detail: row.takeOver.ready
                ? takeOverWhy(row.name, row.takeOver)
                : m.settingsTakeOverNeverTold({ name: row.name }),
              disabled: !row.takeOver.ready,
              onSelect: () => actions.takeOver(row.id),
            },
          ]
        : []),
    ]),
    { separator: true },
    { id: "gm-add", label: m.devicesGmsAdd(), onSelect: actions.add },
    { id: "gm-manage", label: m.devicesGmsManage(), onSelect: actions.manage },
  ];
}

/** What Settings → Devices is asked for to open on another GM's place. */
export const ANOTHER_GM_ITEM = "another-gm";

/**
 * Settings -> Devices, at its GMs, or at Add another GM's
 * ways; `takeOver` opens that GM's row with its Take over question asked.
 */
export function openGmsSettings(at: "list" | "add", takeOver?: string): void {
  useShellStore.setState({
    view: "settings",
    settingsSection: "devices",
    settingsItem: { section: "devices", item: ANOTHER_GM_ITEM },
    gmsOpen: false,
    gmTakeOver: takeOver ?? null,
  });
  const place = at === "add" ? "[data-gms-add] button" : "[data-gms]";
  // Drawn a frame or two after the section opens.
  let tries = 0;
  const find = () => {
    const found = document.querySelector<HTMLElement>(place);
    if (found) {
      found.scrollIntoView({ block: "nearest" });
      if (at === "add") found.focus();
      return;
    }
    if (++tries < 60) requestAnimationFrame(find);
  };
  requestAnimationFrame(find);
}

/** The top bar's left line: the switcher while more than one GM is kept, else today's line. */
export function GmLine() {
  const view = useShellStore((s) => s.gms);
  const thisMac = useShellStore((s) => s.thisMac);
  const catchUp = useCatchUp(isView(thisMac) ? thisMac : null);
  if (!switches(view) || !view) {
    if (!isView(thisMac)) return null;
    return <RemoteControlLineView mac={thisMac} catchUp={catchUp} />;
  }
  const shown = view.rows.find((row) => row.id === view.shown);
  return (
    <GmSwitcher view={view}>
      {isView(thisMac) && !shown?.own ? (
        <RemoteControlLineView mac={thisMac} catchUp={catchUp} inControl />
      ) : (
        <OwnLine name={shown?.name ?? ""} />
      )}
    </GmSwitcher>
  );
}

/** This computer's own GM, shown: its name, its dot saying "Your GM on Mac mini". */
function OwnLine({ name }: { name: string }) {
  return (
    <div className="gm-remote-line" data-gm-own="">
      <StatusDot tone="ok" label={m.devicesGmsLineOwnNamed({ name })} />
      <span className="gm-remote-name">{name}</span>
    </div>
  );
}

function GmSwitcher({ view, children }: { view: GmsView; children: React.ReactNode }) {
  const open = useShellStore((s) => s.gmsOpen);
  const refused = useShellStore((s) => s.gmRefused);
  const setOpen = useCallback(
    (value: boolean) =>
      useShellStore.setState(value ? { gmsOpen: true } : { gmsOpen: false, gmRefused: null }),
    [],
  );
  const keys = useCommandKeys("gms.open");
  const [anchor, setAnchor] = useState<{ top: number; left: number } | null>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const drawn = usePopoverPresence(open, menu, trigger);
  const place = useCallback(() => {
    const rect = trigger.current?.getBoundingClientRect();
    if (!rect) return;
    const width = menu.current?.offsetWidth ?? 0;
    const left = Math.max(EDGE, Math.min(rect.left, window.innerWidth - width - EDGE));
    const top = rect.bottom + GAP;
    setAnchor((prev) => (prev?.top === top && prev.left === left ? prev : { top, left }));
  }, []);
  // Focus lands on the shown GM as the menu mounts.
  const mountMenu = useCallback(
    (node: HTMLDivElement | null) => {
      menu.current = node;
      if (!node) return;
      place();
      (
        node.querySelector<HTMLButtonElement>('[role="menuitemradio"][aria-checked="true"]') ??
        node.querySelector<HTMLButtonElement>(MENU_ITEMS)
      )?.focus();
    },
    [place],
  );
  // Opening reads the list fresh, each one's reach from its live link.
  useEffect(() => {
    if (!open) return;
    void window.heygm.devices
      .gms()
      .then((gms) => useShellStore.setState({ gms }))
      .catch(() => {});
  }, [open]);
  useEffect(() => {
    if (!open) return;
    place();
    const inside = (target: Node) =>
      trigger.current?.contains(target) || menu.current?.contains(target);
    const onDown = (event: PointerEvent) => {
      if (!inside(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        // The menu owns this Escape; the shell's own must not also hear it.
        event.stopPropagation();
        setOpen(false);
        trigger.current?.focus();
        return;
      }
      stepMenuFocus(menu.current, event);
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    window.addEventListener("resize", place);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", place);
    };
  }, [open, place, setOpen]);
  const items = switcherItems(view, refused, {
    show: (id) => {
      setOpen(false);
      if (id === view.shown) {
        trigger.current?.focus();
        return;
      }
      void showGm(id, { menu: true });
    },
    takeOver: (id) => openGmsSettings("list", id),
    add: () => openGmsSettings("add"),
    manage: () => openGmsSettings("list"),
  });
  return (
    <>
      <button
        ref={trigger}
        type="button"
        className="gm-gm-switcher"
        data-gm-switcher=""
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={m.devicesGmsSwitchNamed({
          name: view.rows.find((row) => row.id === view.shown)?.name ?? "",
        })}
        aria-keyshortcuts={keys["aria-keyshortcuts"]}
        title={keys.keys ? `${m.devicesGmsSwitch()} ${keys.keys}` : m.devicesGmsSwitch()}
        onClick={() => setOpen(!open)}
      >
        {children}
        <svg
          className="gm-gm-chevron"
          width="12"
          height="12"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>
      {drawn &&
        createPortal(
          <div data-gm-menu="">
            <MenuPanel
              ref={mountMenu}
              label={m.devicesGmsMenu()}
              items={items}
              style={{
                top: anchor?.top ?? 0,
                left: anchor?.left ?? 0,
                visibility: anchor ? "visible" : "hidden",
                minWidth: 240,
              }}
              onPick={(item) => item.onSelect?.()}
            />
          </div>,
          document.body,
        )}
    </>
  );
}
