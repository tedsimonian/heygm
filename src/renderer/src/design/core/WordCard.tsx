import { type ReactNode, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { focusWithRing } from "../focus";
import "./wordCard.css";

/** How long the pointer rests on a word before its card opens, and how long the card waits for it to come back. */
const OPEN_AFTER = 250;
const CLOSE_AFTER = 300;
/** The least room a card keeps from the window's edge, and from the word it is about. */
const EDGE = 8;
const GAP = 6;
/** How far a page slides as it arrives (8px) and a little more: a word that moved no further still stands by its card. */
const SLIDE = 12;

/** Where the word stands in the window. */
export type WordBox = Pick<DOMRect, "left" | "top" | "bottom">;

/** The one card that shows at a time: `point` opens it after a rest, `show` at once. */
export function useShownWord<T>() {
  const [shown, setShown] = useState<T | null>(null);
  const timer = useRef(0);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const later = useCallback((next: T | null, wait: number) => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setShown(next), wait);
  }, []);
  const now = useCallback((next: T | null) => {
    window.clearTimeout(timer.current);
    setShown(next);
  }, []);
  const point = useCallback((next: T) => later(next, OPEN_AFTER), [later]);
  const leave = useCallback(() => later(null, CLOSE_AFTER), [later]);
  const close = useCallback(() => now(null), [now]);
  /** The pointer came onto the card itself, which keeps it open. */
  const stay = useCallback(() => window.clearTimeout(timer.current), []);
  return { shown, point, leave, stay, show: now as (next: T) => void, close };
}

/**
 * The card a word in a text opens (the design skill's `components/core/WordCard`):
 * below the word, or above it where there is no room. It closes on Escape, on
 * a press outside it, and when the page under it moves. One a key or a press
 * opened (`opener`) takes focus and gives it back; one the pointer opened
 * takes none.
 */
export function WordCard({
  label,
  box,
  opener,
  grown,
  onStay,
  onLeave,
  onClose,
  children,
}: {
  label: string | undefined;
  box: WordBox;
  opener?: HTMLElement | undefined;
  /** Changes when the card's own content changes its size. */
  grown?: unknown;
  onStay: () => void;
  onLeave: () => void;
  onClose: () => void;
  children: ReactNode;
}) {
  const root = useRef<HTMLDivElement>(null);
  const [place, setPlace] = useState<{ left: number; top: number } | null>(null);

  // Below the word, or above it where there is no room; again when the card grows.
  // biome-ignore lint/correctness/useExhaustiveDependencies: `grown` says the card's size changed
  useLayoutEffect(() => {
    const card = root.current;
    if (!card) return;
    const { offsetWidth: width, offsetHeight: height } = card;
    const below = box.bottom + GAP;
    const top =
      below + height <= window.innerHeight - EDGE
        ? below
        : Math.min(box.top - GAP - height, window.innerHeight - EDGE - height);
    setPlace({
      left: Math.max(EDGE, Math.min(box.left, window.innerWidth - EDGE - width)),
      top: Math.max(EDGE, top),
    });
  }, [box, grown]);

  const placed = place !== null;
  useEffect(() => {
    const first = root.current?.querySelector<HTMLElement>("button");
    if (opener && placed && first) focusWithRing(first);
  }, [opener, placed]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopPropagation();
      onClose();
      if (opener?.isConnected) focusWithRing(opener);
    };
    const onDown = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) onClose();
    };
    // The word moves away from under its card when the page scrolls; the card's own scroll does not count.
    // Nor does one that ended as the card opened: the browser tells of it a frame later, with the word
    // still in place, or a few pixels on while its page slides in.
    const onScroll = (event: Event) => {
      if (root.current?.contains(event.target as Node)) return;
      const word = opener?.getBoundingClientRect();
      if (!word || Math.hypot(word.left - box.left, word.top - box.top) > SLIDE) onClose();
    };
    window.addEventListener("keydown", onKey, true);
    window.addEventListener("pointerdown", onDown, true);
    window.addEventListener("scroll", onScroll, true);
    window.addEventListener("resize", onClose);
    return () => {
      window.removeEventListener("keydown", onKey, true);
      window.removeEventListener("pointerdown", onDown, true);
      window.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("resize", onClose);
    };
  }, [onClose, opener, box]);

  return createPortal(
    <div
      ref={root}
      role="dialog"
      aria-label={label}
      data-word-card=""
      style={place ?? { left: 0, top: 0, visibility: "hidden" }}
      onMouseEnter={onStay}
      onMouseLeave={() => {
        if (!opener) onLeave();
      }}
      onBlur={(event) => {
        const to = event.relatedTarget as Node | null;
        if (opener && to && !event.currentTarget.contains(to)) onClose();
      }}
    >
      {children}
    </div>,
    document.body,
  );
}
