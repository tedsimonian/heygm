import {
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  useEffect,
  useRef,
  useState,
} from "react";

/** How long a press lasts before it acts. `holdButton.css` draws the same time (`--hold-time`). */
export const HOLD_MS = 1200;
/** A press let go sooner than this was a click, which asks instead. */
const CLICK_MS = 350;

/** The key that was held; a pointer's hold names none. */
export type HeldKey = "Enter" | "Space";

/**
 * A press that acts only when it is held (`HoldButton`, and a menu's
 * destructive item in `MenuPanel`): let go early and nothing happens, and a
 * click, or a press by a screen reader or a switch, asks.
 */
export function useHold({
  off = false,
  onDone,
  onAsk,
}: {
  off?: boolean;
  onDone: (key?: HeldKey) => void;
  onAsk: () => void;
}) {
  const [holding, setHolding] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  // When the press began, and whether it lasted too long to be a click.
  const began = useRef(0);
  const long = useRef(false);
  useEffect(() => () => clearTimeout(timer.current), []);

  const start = (key?: HeldKey) => {
    if (off || timer.current !== undefined) return;
    began.current = performance.now();
    long.current = false;
    setHolding(true);
    timer.current = setTimeout(() => {
      timer.current = undefined;
      long.current = true;
      setHolding(false);
      onDone(key);
    }, HOLD_MS);
  };
  const stop = () => {
    if (timer.current === undefined) return;
    clearTimeout(timer.current);
    timer.current = undefined;
    long.current = performance.now() - began.current >= CLICK_MS;
    setHolding(false);
  };
  const clicked = () => {
    const held = long.current;
    long.current = false;
    if (!held) onAsk();
  };
  const key = (press: (held: HeldKey) => void) => (event: KeyboardEvent) => {
    if ((event.key !== "Enter" && event.key !== " ") || event.ctrlKey || event.metaKey) return;
    if (event.altKey) return;
    // The browser's own click from a key would ask at once, before anyone could hold.
    event.preventDefault();
    // A key still down repeats itself: it holds once, and never what gets focus next.
    if (!event.repeat) press(event.key === "Enter" ? "Enter" : "Space");
  };
  return {
    holding,
    press: {
      onPointerDown: (event: PointerEvent) => {
        if (event.button === 0) start();
      },
      onPointerUp: stop,
      onPointerLeave: stop,
      onPointerCancel: stop,
      onBlur: stop,
      onContextMenu: (event: { preventDefault: () => void }) => event.preventDefault(),
      onKeyDown: key(start),
      onKeyUp: key(() => {
        if (timer.current === undefined) {
          // The hold already acted; the next press, such as a screen reader's, is a new one.
          long.current = false;
          return;
        }
        stop();
        clicked();
      }),
      onClick: (event: MouseEvent) => {
        // A screen reader's or a switch's click has no press before it, so no hold ends with it.
        if (event.detail === 0) long.current = false;
        clicked();
      },
    },
  };
}
