import * as m from "@shared/i18n/messages.generated";
import type React from "react";
import { useState } from "react";
import { useRestLabelWith } from "./restLabel";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";
export type ButtonSize = "sm" | "md" | "lg";

/**
 * What a pending-capable button reads while its click is in flight, in
 * English for the tests; the button calls the message when it draws.
 */
export const PENDING_LABEL = m.uiButtonPending();

export type ButtonProps = {
  variant?: ButtonVariant;
  size?: ButtonSize;
  disabled?: boolean;
  pending?: boolean;
  pendingLabel?: string;
  icon?: React.ReactNode;
  children?: React.ReactNode;
  style?: React.CSSProperties;
  /**
   * The key that presses this button. A button at rest shows only its words;
   * the pointer's rest and the keyboard's focus show the words and the key in
   * the app's label (./restLabel).
   */
  keys?: string;
  /**
   * Marked off: the button cannot be pressed right now, for the reason its
   * `note` gives. It stays a Tab stop, `aria-disabled` rather than disabled,
   * dimmed as a disabled one is, and a press does nothing, so the keyboard
   * reaches the reason as the pointer does (docs/keyboard.md, "Facts shown on
   * rest").
   */
  off?: boolean;
  /**
   * A fact the button only hints at - why it is off, or where its press is
   * done: shown in the app's label on rest, the pointer's or the keyboard's
   * focus (./restLabel), and its accessible description.
   */
  note?: string | undefined;
  /** The button itself, for a popover that hangs from it. */
  ref?: React.Ref<HTMLButtonElement>;
} & Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "style">;

const base: React.CSSProperties = {
  fontFamily: "var(--button-font)",
  fontSize: "var(--text-base)",
  fontWeight: "var(--weight-button)",
  borderRadius: "var(--button-radius)",
  cursor: "pointer",
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  gap: 8,
  border: "var(--button-line) solid transparent",
  transition:
    "background var(--dur-fast) var(--ease-out),border-color var(--dur-fast) var(--ease-out),opacity var(--dur-fast) var(--ease-out)",
  lineHeight: 1,
  // A button label never wraps or gets crushed by a cramped flex row - the
  // row's flexible content gives way instead (design skill Button rule).
  whiteSpace: "nowrap",
  flexShrink: 0,
};

const variants: Record<ButtonVariant, React.CSSProperties> = {
  primary: {
    background: "var(--button-main)",
    color: "var(--on-button-main)",
    borderColor: "transparent",
  },
  secondary: {
    background: "var(--button-second-bg)",
    color: "var(--fg-1)",
    borderColor: "var(--button-second-line)",
  },
  ghost: { background: "transparent", color: "var(--fg-2)", borderColor: "transparent" },
  danger: { background: "transparent", color: "var(--danger)", borderColor: "var(--danger)" },
};

const sizes: Record<ButtonSize, { padY: number; padX: number; fontSize?: string }> = {
  sm: { padY: 7, padX: 12, fontSize: "var(--text-sm)" },
  md: { padY: 10.5, padX: 18 },
  lg: { padY: 16, padX: 24, fontSize: "var(--text-md)" },
};

/**
 * Room above and below a pending-capable label for its letters. At the
 * button's line height of 1 a face's letters stand taller than their line,
 * Space Grotesk's by 0.14em each side, and a label's box without this room
 * overflows by that much, which the window's language check refuses
 * (docs/i18n.md, "The checks"). It fits faces up to 1.5em tall. The cell's
 * negative margin gives the same room back, so a pending-capable button is as
 * tall as a plain one.
 */
const PENDING_LABEL_AIR = "0.25em";

const pendingCell: React.CSSProperties = {
  display: "grid",
  marginBlock: `calc(-1 * ${PENDING_LABEL_AIR})`,
};

const pendingLabelBox: React.CSSProperties = {
  gridArea: "1 / 1",
  paddingBlock: PENDING_LABEL_AIR,
};

/** A button's own words, also where a mark stands after them, as a link's votes do. */
function wordsOf(children: React.ReactNode): string | undefined {
  const first = Array.isArray(children) ? children[0] : children;
  return typeof first === "string" ? first : undefined;
}

export function Button({
  variant = "primary",
  size = "md",
  disabled,
  pending,
  pendingLabel = m.uiButtonPending(),
  icon,
  children,
  style,
  keys,
  off = false,
  note,
  ref,
  onClick,
  onPointerEnter,
  onPointerLeave,
  onFocus,
  onBlur,
  onKeyDown,
  "aria-disabled": ariaDisabled,
  "aria-description": ariaDescription,
  ...rest
}: ButtonProps) {
  const [hover, setHover] = useState(false);
  const unavailable = disabled || pending;
  // The note on rest, the pointer's or the keyboard's focus (./restLabel).
  const restLabel = useRestLabelWith(
    note ?? (keys ? wordsOf(children) : undefined),
    { fact: note !== undefined, keys: note === undefined ? keys : undefined },
    { ref, onPointerEnter, onPointerLeave, onFocus, onBlur, onKeyDown },
  );
  const { padY, padX, fontSize } = sizes[size];
  const sized: React.CSSProperties = {
    ...(fontSize ? { fontSize } : {}),
    padding: `${padY}px ${padX}px`,
  };
  const hoverStyle: React.CSSProperties =
    hover && !unavailable && !off
      ? variant === "primary"
        ? { background: "var(--button-main-hover)" }
        : variant === "danger"
          ? { background: "var(--danger-dim)" }
          : { background: "var(--bg-3)", color: "var(--fg-1)" }
      : {};
  return (
    <button
      {...restLabel}
      type="button"
      data-button={variant}
      disabled={unavailable}
      aria-busy={pending || undefined}
      aria-disabled={off || ariaDisabled || undefined}
      aria-description={note ?? ariaDescription}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      onClick={(event) => {
        // An off button's press does nothing, a form's submit included.
        if (off) event.preventDefault();
        else onClick?.(event);
      }}
      style={{
        ...base,
        ...variants[variant],
        ...sized,
        ...(unavailable || off ? { opacity: 0.4, cursor: "default" } : {}),
        ...hoverStyle,
        ...style,
        ...(pending ? { transition: "none" } : {}),
      }}
      {...rest}
    >
      {icon}
      {pending === undefined ? (
        children
      ) : (
        // The shown label inherits, never "visible": a parent put aside, such
        // as the notices under a maximized card, keeps it hidden and unpressed.
        <span style={pendingCell}>
          <span
            aria-hidden={pending || undefined}
            style={{ ...pendingLabelBox, visibility: pending ? "hidden" : "inherit" }}
          >
            {children}
          </span>
          <span
            aria-hidden={!pending || undefined}
            style={{ ...pendingLabelBox, visibility: pending ? "inherit" : "hidden" }}
          >
            {pendingLabel}
          </span>
        </span>
      )}
    </button>
  );
}
