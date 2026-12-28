import { createContext, useContext, useState } from "react";
import { useRestLabelWith } from "./restLabel";

/** The name a switch takes when it has none of its own: a settings row lends its title. */
export const SwitchNameContext = createContext<string | undefined>(undefined);

export type SwitchProps = {
  checked?: boolean;
  onChange?: (checked: boolean) => void;
  label?: string;
  /** Put a changing state label before the switch to keep the switch at the row's right edge. */
  labelPosition?: "before" | "after";
  /** Accessible name when the visible label lives elsewhere (e.g. a SettingRow). */
  "aria-label"?: string;
  disabled?: boolean;
  /** -1 inside a row that is the Tab stop and answers Space for it (Settings → Panels). */
  tabIndex?: number;
  /**
   * Marked off: it cannot be switched, for the reason `note` gives. It stays
   * a Tab stop, `aria-disabled` rather than disabled, dimmed as a disabled one
   * is, and a press does nothing, so the keyboard reaches the reason as the
   * pointer does (docs/keyboard.md, "Facts shown on rest"; `Button`'s `off`).
   */
  off?: boolean;
  /** Why it is off: shown on rest and the keyboard's focus, and its description. */
  note?: string;
};

export function Switch({
  checked,
  onChange,
  label,
  labelPosition = "after",
  "aria-label": ariaLabel,
  disabled,
  tabIndex,
  off = false,
  note,
}: SwitchProps) {
  const rowName = useContext(SwitchNameContext);
  // A switch is often held while its change saves. Turned off for real it
  // would drop the keyboard's place on the page, so while it has the focus it
  // is only marked off.
  const [focused, setFocused] = useState(false);
  const held = disabled && focused;
  const restLabel = useRestLabelWith<HTMLButtonElement>(note, { fact: true }, {});
  const labelNode = label && (
    <span
      data-switch-state-label={labelPosition === "before" ? "" : undefined}
      style={{ fontSize: "var(--text-base)", color: "var(--fg-1)" }}
    >
      {label}
    </span>
  );
  return (
    <label
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 10,
        marginInlineStart: labelPosition === "before" ? "auto" : undefined,
        cursor: disabled || off ? "default" : "pointer",
        opacity: disabled || off ? 0.4 : 1,
      }}
    >
      {labelPosition === "before" && labelNode}
      <button
        {...restLabel}
        type="button"
        role="switch"
        aria-checked={checked ?? false}
        aria-label={ariaLabel ?? label ?? rowName}
        aria-disabled={off || held || undefined}
        aria-description={note}
        disabled={disabled && !held}
        onFocusCapture={() => setFocused(true)}
        onBlurCapture={() => setFocused(false)}
        tabIndex={tabIndex}
        onClick={() => !disabled && !off && onChange?.(!checked)}
        style={{
          width: 44,
          height: 24,
          boxSizing: "border-box",
          borderRadius: "var(--radius-s)",
          background: checked ? "var(--accent)" : "var(--surface-input)",
          border: `2px solid ${checked ? "var(--accent)" : "var(--control-edge)"}`,
          position: "relative",
          transition: "background var(--dur-med) var(--ease-out)",
          flexShrink: 0,
          padding: 0,
          cursor: "inherit",
        }}
      >
        <span
          style={{
            position: "absolute",
            top: 2,
            insetInlineStart: checked ? 22 : 2,
            width: 16,
            height: 16,
            borderRadius: "var(--radius-xs)",
            background: checked ? "var(--on-accent)" : "var(--fg-2)",
            transition:
              "inset-inline-start var(--dur-med) var(--ease-out),background var(--dur-med) var(--ease-out)",
          }}
        />
      </button>
      {labelPosition === "after" && labelNode}
    </label>
  );
}
