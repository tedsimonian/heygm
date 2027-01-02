import * as m from "@shared/i18n/messages.generated";
import type React from "react";
import { forwardRef, useState } from "react";
import { HOLD_MS, useHold } from "./hold";
import { KeyCap } from "./KeyCap";

/**
 * The row menu's panel and items (design skill RowMenu), shared by the
 * kebab's opening (`RowMenu`) and the right-click one (`PointMenu`): where
 * the panel stands and when it closes are the opener's; what it draws and
 * how a pick on a dim item does nothing are here.
 */

export type RowMenuItem =
  | {
      id: string;
      label: string;
      onSelect?: () => void;
      /** The one destructive item; last, behind a separator. */
      tone?: "danger";
      /**
       * Takes something away that can come back: held, it runs, and a click
       * asks first with this sentence (`RowMenu`; design skill HoldButton).
       */
      hold?: string;
      /** A trailing glyph, e.g. the ✱ pin. */
      trailing?: React.ReactNode;
      /**
       * A small mark before the label that says the item's state, such as a
       * GM's reach (design skill RowMenu): decorative, since its
       * detail says the same in words.
       */
      leading?: React.ReactNode;
      /** A sub-line under the label: what it does, or why it cannot run. */
      detail?: string;
      /** Listed but dim: it cannot run now, and its detail says why. */
      disabled?: boolean;
      /**
       * An on/off setting rather than an action: it draws a small switch at
       * its end in this state, keeps one fixed label, and a pick flips it
       * with the menu left open (design skill RowMenu, "Settings").
       */
      checked?: boolean;
      /**
       * One of a few choices of which only one holds (Group tasks: By
       * status, By tag): a check at its end while it is the current one,
       * and a pick makes it the choice and closes the menu, as an action
       * does (design skill RowMenu, "One of a few").
       */
      chosen?: boolean;
      /**
       * It opens a submenu rather than running (design skill RowMenu, "A
       * submenu"): a caret at its end, after the check `chosen` draws while
       * the submenu holds the current choice; the opener (`MenuCascade`)
       * draws the submenu beside it.
       */
      submenu?: true;
      /** Its submenu is open now. */
      expanded?: boolean;
      /** The key that runs it outside the menu, drawn at its end as a key hint (`⌘C`). */
      keys?: string;
      /** Every key that runs it, as `aria-keyshortcuts` names them; pass it with `keys`. */
      keyShortcuts?: string;
    }
  | { separator: true };

/** Every item a key can reach: actions, on/off settings and one-of choices. */
export const MENU_ITEMS = '[role="menuitem"], [role="menuitemcheckbox"], [role="menuitemradio"]';

/** The least room a panel keeps from the window's edge. */
export const EDGE = 8;

/** Up and down walk the panel's items, wrapping at either end. */
export function stepMenuFocus(menu: HTMLElement | null, event: KeyboardEvent): void {
  if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
  const focusable = [...(menu?.querySelectorAll<HTMLButtonElement>(MENU_ITEMS) ?? [])];
  if (focusable.length === 0) return;
  event.preventDefault();
  const index = focusable.indexOf(document.activeElement as HTMLButtonElement);
  const step = event.key === "ArrowDown" ? 1 : -1;
  const next = focusable[(index + step + focusable.length) % focusable.length];
  next?.focus();
}

export const MenuPanel = forwardRef<
  HTMLDivElement,
  {
    label: string;
    items: readonly RowMenuItem[];
    /** Where it stands: the opener's `top` with `left` or `right`. */
    style: React.CSSProperties;
    /** A pick of an item that can run now; a dim one's pick never arrives. `held` is a `hold` item's press held to its end. */
    onPick: (item: MenuAction, held: boolean) => void;
    /** The pointer came onto an item, dim ones included: a submenu's opener opens or closes it. */
    onPoint?: (item: MenuAction) => void;
  }
>(function MenuPanel({ label, items, style, onPick, onPoint }, ref) {
  return (
    <div
      ref={ref}
      role="menu"
      aria-label={label}
      style={{
        position: "fixed",
        zIndex: 4,
        minWidth: 200,
        maxWidth: `calc(100vw - ${EDGE * 2}px)`,
        boxSizing: "border-box",
        maxHeight: `calc(100vh - ${EDGE * 2}px)`,
        overflowY: "auto",
        background: "var(--bg-2)",
        border: "2px solid var(--control-edge)",
        borderRadius: "var(--radius-m)",
        boxShadow: "var(--shadow-2)",
        padding: 6,
        display: "flex",
        flexDirection: "column",
        gap: 2,
        ...style,
      }}
    >
      {items.map((item, index) =>
        "separator" in item ? (
          <hr
            // biome-ignore lint/suspicious/noArrayIndexKey: separators have no identity
            key={`separator-${index}`}
            style={{
              height: 1,
              border: 0,
              background: "var(--line-1)",
              margin: "4px 2px",
            }}
          />
        ) : (
          <MenuItem
            key={item.id}
            item={item}
            onPick={(held) => {
              if (!item.disabled) onPick(item, held);
            }}
            onPoint={() => onPoint?.(item)}
          />
        ),
      )}
    </div>
  );
});

export type MenuAction = Exclude<RowMenuItem, { separator: true }>;

function MenuItem({
  item,
  onPick,
  onPoint,
}: {
  item: MenuAction;
  onPick: (held: boolean) => void;
  onPoint: () => void;
}) {
  const [hover, setHover] = useState(false);
  const { holding, press } = useHold({
    off: item.disabled === true,
    onDone: () => onPick(true),
    onAsk: () => onPick(false),
  });
  const dim = item.disabled === true;
  const setting = item.checked !== undefined;
  const choice = item.chosen !== undefined;
  const opens = item.submenu === true;
  const label = setting ? (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
      <span>{item.label}</span>
      {item.trailing}
    </span>
  ) : (
    <span>{item.label}</span>
  );
  return (
    <button
      type="button"
      {...(setting
        ? { role: "menuitemcheckbox", "aria-checked": item.checked }
        : opens
          ? {
              role: "menuitem",
              "aria-haspopup": "menu",
              "aria-expanded": item.expanded === true,
              ...(item.chosen ? { "aria-current": "true" } : {}),
            }
          : choice
            ? { role: "menuitemradio", "aria-checked": item.chosen }
            : { role: "menuitem" })}
      data-menu-item={item.id}
      aria-keyshortcuts={item.keyShortcuts}
      aria-disabled={dim || undefined}
      aria-description={item.hold === undefined ? undefined : m.uiHoldHint()}
      data-holding={holding ? "" : undefined}
      {...(item.hold === undefined ? { onClick: () => onPick(false) } : press)}
      onMouseEnter={() => {
        setHover(true);
        onPoint();
      }}
      onMouseLeave={() => setHover(false)}
      style={{
        background: (hover && !dim) || item.expanded ? "var(--bg-3)" : "transparent",
        border: 0,
        textAlign: "start",
        minHeight: 36,
        padding: "6px 10px",
        borderRadius: "var(--radius-s)",
        fontFamily: "var(--font-ui)",
        fontSize: "var(--text-sm)",
        color: dim ? "var(--fg-3)" : item.tone === "danger" ? "var(--danger)" : "var(--fg-1)",
        cursor: dim ? "default" : "pointer",
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        gap: 12,
        whiteSpace: "nowrap",
        ...(item.hold === undefined ? {} : { position: "relative", overflow: "hidden" }),
      }}
    >
      {item.hold !== undefined && (
        // The held button's own line under the words (`holdButton.css`).
        <span
          aria-hidden="true"
          style={{
            position: "absolute",
            insetInline: 0,
            insetBlockEnd: 0,
            height: 3,
            background: "var(--danger)",
            clipPath: holding ? "inset(0)" : hiddenLine(),
            transition: holding
              ? `clip-path ${HOLD_MS}ms linear`
              : "clip-path var(--dur-med) var(--ease-out)",
          }}
        />
      )}
      {item.leading ? (
        <span
          style={{ display: "flex", alignItems: "flex-start", gap: "var(--space-2)", minWidth: 0 }}
        >
          {/* As tall as one line, so the mark sits on the label's line above any detail. */}
          <span
            data-menu-leading=""
            aria-hidden="true"
            style={{ display: "inline-flex", alignItems: "center", height: "1lh" }}
          >
            {item.leading}
          </span>
          {item.detail ? <MenuDetail label={label} detail={item.detail} /> : label}
        </span>
      ) : item.detail ? (
        <MenuDetail label={label} detail={item.detail} />
      ) : (
        label
      )}
      {setting ? (
        <MenuSwitch on={item.checked === true} dim={dim} />
      ) : choice || opens ? (
        <span style={{ display: "inline-flex", alignItems: "center", gap: 8, flexShrink: 0 }}>
          {item.trailing}
          <MenuCheck on={item.chosen === true} />
          {opens && <MenuCaret />}
        </span>
      ) : item.keys ? (
        <span data-menu-keys="" aria-hidden="true">
          <KeyCap>{item.keys}</KeyCap>
        </span>
      ) : (
        item.trailing
      )}
    </button>
  );
}

/** The line not drawn yet: it grows from where the words start. */
const hiddenLine = () =>
  document.documentElement.dir === "rtl" ? "inset(0 0 0 100%)" : "inset(0 100% 0 0)";

/** A label with its sub-line under it: what the item does, or why it cannot run. */
function MenuDetail({ label, detail }: { label: React.ReactNode; detail: string }) {
  return (
    <span style={{ display: "flex", flexDirection: "column", gap: 2, minWidth: 0 }}>
      {label}
      <span
        data-menu-detail=""
        style={{
          color: "var(--fg-3)",
          fontSize: "var(--text-xs)",
          whiteSpace: "normal",
          maxWidth: 260,
        }}
      >
        {detail}
      </span>
    </span>
  );
}

/**
 * The check at the end of a one-of choice: drawn only on the current one,
 * its room kept on the others so every label starts and ends alike.
 */
function MenuCheck({ on }: { on: boolean }) {
  return (
    <span
      aria-hidden="true"
      data-menu-check={on ? "on" : "off"}
      style={{ display: "inline-flex", flexShrink: 0, width: 14, color: "var(--accent)" }}
    >
      {on ? (
        <svg
          aria-hidden="true"
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M20 6 9 17l-5-5" />
        </svg>
      ) : null}
    </span>
  );
}

/** The caret at the end of an item that opens a submenu, pointing the way it opens. */
function MenuCaret() {
  return (
    <svg
      aria-hidden="true"
      data-menu-caret=""
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      style={{
        color: "var(--fg-3)",
        flexShrink: 0,
        // A submenu opens toward the end of the line, so the caret turns with the text.
        ...(document.documentElement.dir === "rtl" ? { transform: "scaleX(-1)" } : {}),
      }}
    >
      <path d="m9 18 6-6-6-6" />
    </svg>
  );
}

/**
 * The switch at the end of an on/off item: the Switch's look at menu size,
 * drawn only, since the whole item is the control that flips it.
 */
function MenuSwitch({ on, dim }: { on: boolean; dim: boolean }) {
  return (
    <span
      aria-hidden="true"
      data-menu-switch={on ? "on" : "off"}
      style={{
        position: "relative",
        flexShrink: 0,
        width: 32,
        height: 18,
        boxSizing: "border-box",
        borderRadius: 5,
        background: on ? "var(--accent)" : "var(--surface-input)",
        border: `2px solid ${on ? "var(--accent)" : "var(--control-edge)"}`,
        opacity: dim ? 0.4 : 1,
        transition: "background var(--dur-med) var(--ease-out)",
      }}
    >
      <span
        style={{
          position: "absolute",
          top: 2,
          insetInlineStart: on ? 16 : 2,
          width: 10,
          height: 10,
          borderRadius: 2,
          background: on ? "var(--on-accent)" : "var(--fg-2)",
          transition:
            "inset-inline-start var(--dur-med) var(--ease-out),background var(--dur-med) var(--ease-out)",
        }}
      />
    </span>
  );
}
