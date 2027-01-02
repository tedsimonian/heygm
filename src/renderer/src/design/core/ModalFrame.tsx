import { type ReactNode, useLayoutEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { motionEase, motionToken } from "../motion";
import { useModalKeys } from "./modalKeys";

/**
 * The surface and the keys every dialog over the window shares
 * (`ConsentDialog`, `ConfirmDialog`): the veil, the one centred panel that
 * grows in, focus on its first control, Tab kept inside, and Escape, which
 * closes the dialog alone.
 */
export function ModalFrame({
  role,
  labelledBy,
  describedBy,
  onClose,
  children,
}: {
  role: "dialog" | "alertdialog";
  labelledBy: string;
  describedBy: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const root = useRef<HTMLDivElement>(null);
  useModalKeys(root, onClose);
  useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    const duration = motionToken(el, "--dur-quick");
    if (duration <= 0) return;
    const scale = motionToken(el, "--scale-pop") || 1;
    el.animate(
      [
        { opacity: 0, transform: `scale(${scale})` },
        { opacity: 1, transform: "none" },
      ],
      { duration, easing: motionEase(el) },
    );
  }, []);
  return createPortal(
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 100,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "var(--space-4)",
        background: "color-mix(in srgb, var(--bg-0) 80%, transparent)",
        backdropFilter: "var(--blur-overlay)",
        WebkitBackdropFilter: "var(--blur-overlay)",
      }}
    >
      {/* biome-ignore lint/a11y/useAriaPropsSupportedByRole: both roles this takes support aria-modal. */}
      <div
        ref={root}
        role={role}
        aria-modal="true"
        aria-labelledby={labelledBy}
        aria-describedby={describedBy}
        style={{
          width: "min(calc(5 * var(--space-9)), 100%)",
          maxHeight: "calc(100dvh - 2 * var(--space-4))",
          overflowY: "auto",
          boxSizing: "border-box",
          background: "var(--bg-2)",
          border: "1px solid var(--line-2)",
          borderRadius: "var(--radius-l)",
          boxShadow: "var(--shadow-2)",
          padding: "var(--space-5)",
          textAlign: "start",
        }}
      >
        {children}
      </div>
    </div>,
    document.body,
  );
}
