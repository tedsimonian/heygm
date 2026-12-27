import { type ReactNode, useEffect, useId, useLayoutEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { motionEase, motionToken } from "../motion";
import { useModalKeys } from "./modalKeys";

/** The connector along a question's foot, as on the GM's cartridge. */
const FOOT =
  "repeating-linear-gradient(90deg, var(--card-contacts) 0 9px, transparent 9px 15px) 50% 100% / min(324px, 70%) 6px no-repeat";

/**
 * One question over the screen, which goes dim behind it (design skill
 * `components/core/QuestionSheet.prompt.md`). The keys stay inside it, Escape
 * and a press outside go back with nothing changed, and focus returns to what
 * opened it. Its buttons are the caller's: one that does it, one that goes back.
 */
export function QuestionSheet({
  title,
  onBack,
  children,
}: {
  title: string;
  onBack: () => void;
  children: ReactNode;
}) {
  const root = useRef<HTMLDivElement>(null);
  const titleId = useId();
  useModalKeys(root, onBack);
  // A field marked with `data-first` is where the person begins.
  useEffect(() => root.current?.querySelector<HTMLElement>("[data-first]")?.focus(), []);
  useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    const duration = motionToken(el, "--dur-quick");
    if (duration > 0)
      el.animate(
        [
          { opacity: 0, transform: "translateY(var(--space-5))" },
          { opacity: 1, transform: "none" },
        ],
        { duration, easing: motionEase(el) },
      );
  }, []);
  return createPortal(
    // biome-ignore lint/a11y/noStaticElementInteractions: Escape is the keyboard's way back
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 100,
        display: "grid",
        placeItems: "safe center", // i18n-exempt: CSS
        overflowY: "auto",
        padding: "var(--space-5) var(--space-4)",
        background: "color-mix(in srgb, var(--bg-0) 80%, transparent)",
      }}
      onPointerDown={(event) => {
        if (event.target === event.currentTarget) onBack();
      }}
    >
      <div
        ref={root}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        style={{
          boxSizing: "border-box",
          width: "min(640px, 100%)",
          display: "grid",
          gap: "var(--space-4)",
          padding: "var(--space-5) var(--space-5) 28px",
          background: `${FOOT}, var(--bg-2)`,
          border: "2px solid var(--control-edge)",
          borderRadius: "var(--radius-l)",
          boxShadow: "var(--shadow-card)",
          color: "var(--fg-1)",
          fontFamily: "var(--font-ui)",
          fontSize: "var(--text-base)",
          textAlign: "start",
        }}
      >
        <h2
          id={titleId}
          style={{
            margin: 0,
            fontFamily: "var(--font-title)",
            fontVariantLigatures: "none",
            fontSize: "var(--text-xl)",
            lineHeight: "var(--leading-tight)",
            fontWeight: "var(--weight-title)",
          }}
        >
          {title}
        </h2>
        {children}
      </div>
    </div>,
    document.body,
  );
}
