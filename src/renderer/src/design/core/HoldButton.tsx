import * as m from "@shared/i18n/messages.generated";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { Button, type ButtonProps } from "./Button";
import { type HeldKey, useHold } from "./hold";
import "./holdButton.css";

/**
 * A button for an act that skips or takes something away, pressed and held
 * (design skill `components/core/HoldButton.prompt.md`). Let go early and
 * nothing happens. A click, and a press by a screen reader or a switch, which
 * cannot hold, turns the button into a short question with Go back first, so
 * everyone can act and a slip never does. Where a surface already asks in its
 * own place, a click opens that question instead (`onAsk`).
 */
export function HoldButton({
  children,
  label,
  about,
  asks,
  act,
  name,
  onDone,
  onAsk,
  sameWords = false,
  variant = "secondary",
  size = "md",
  disabled = false,
  ref,
  ...rest
}: {
  /** What the button shows at rest: words that say to hold, or a sign with a `label`. */
  children: ReactNode;
  label?: string;
  /** What a screen reader adds to the words, where a list holds several such buttons. */
  about?: string;
  /** The question a click asks, such as "Go on without Build?"; "Are you sure?" when left out. */
  asks?: string;
  /** The words of the button that does it after the question; the button's own when left out. */
  act?: ReactNode;
  /** Which act it is, for a reader of the window (`data-hold`). */
  name: string;
  /** Told the key that was held, or that answered; nothing for a pointer. */
  onDone: (key?: HeldKey) => void;
  /** Opens the surface's own question in place of this one's. */
  onAsk?: () => void;
  /** Keeps its own words while held, in a row with no room for "Keep holding...", such as a card's foot; it still fills. */
  sameWords?: boolean;
} & Omit<ButtonProps, "children" | "onClick" | "label" | "name">) {
  const question = asks ?? m.uiConfirmTitle();
  const [asking, setAsking] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const back = useRef<HTMLButtonElement>(null);
  const returning = useRef(false);

  useEffect(() => {
    if (asking) back.current?.focus();
    else if (returning.current) button.current?.focus();
    returning.current = asking;
  }, [asking]);

  const { holding, press } = useHold({
    off: rest.off ?? false,
    onDone,
    onAsk: onAsk ?? (() => setAsking(true)),
  });
  const hint = about ? `${about} · ${m.uiHoldHint()}` : m.uiHoldHint();
  if (asking)
    return (
      // biome-ignore lint/a11y/useSemanticElements: a fieldset draws a box of its own in a row of buttons
      <span
        role="group"
        aria-label={question}
        className="gm-hold-asks"
        data-hold-asks={name}
        onKeyDown={(event) => {
          if (event.key !== "Escape") return;
          event.preventDefault();
          event.stopPropagation();
          setAsking(false);
        }}
      >
        <b>{question}</b>
        <Button
          ref={back}
          variant="secondary"
          size={size}
          data-hold-back=""
          onClick={() => setAsking(false)}
        >
          {m.uiConfirmBack()}
        </Button>
        <Button
          variant="secondary"
          size={size}
          disabled={disabled}
          data-hold-act=""
          onClick={() => onDone()}
        >
          {act ?? children}
        </Button>
      </span>
    );

  return (
    <Button
      // A button that names its key on rest keeps the key; the hint stays for a screen reader.
      note={rest.keys ? undefined : hint}
      aria-description={hint}
      {...rest}
      ref={(at) => {
        button.current = at;
        if (typeof ref === "function") ref(at);
        else if (ref) ref.current = at;
      }}
      variant={variant}
      size={size}
      disabled={disabled}
      aria-label={label ?? rest["aria-label"]}
      className="gm-hold"
      data-hold={name}
      data-holding={holding ? "" : undefined}
      {...press}
    >
      {label === undefined && !sameWords ? (
        // Both words keep their room, so the button never shrinks away from under the pointer.
        <span className="gm-hold-words">
          <span aria-hidden={holding || undefined}>{children}</span>
          <span aria-hidden={!holding || undefined}>{m.uiHoldKeep()}</span>
        </span>
      ) : (
        children
      )}
    </Button>
  );
}
