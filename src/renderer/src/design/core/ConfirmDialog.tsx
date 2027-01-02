import * as m from "@shared/i18n/messages.generated";
import { useId } from "react";
import { Button } from "./Button";
import { ModalFrame } from "./ModalFrame";

/**
 * The one "Are you sure?" over the window, asked before a press that ends
 * work (design skill `components/core/ConfirmDialog.prompt.md`): what happens
 * in plain words, then Go back beside the act. Focus starts on Go back, so
 * Enter alone never ends anything; Escape and Go back change nothing.
 */
export function ConfirmDialog({
  asks,
  message,
  act,
  danger = false,
  onAct,
  onClose,
}: {
  /** Which act it asks about, for a reader of the window (`data-confirm`). */
  asks: string;
  message: string;
  /** The act's own button words, as on the button that opened it. */
  act: string;
  danger?: boolean;
  onAct: () => void;
  onClose: () => void;
}) {
  const titleId = useId();
  const messageId = useId();
  return (
    <ModalFrame role="alertdialog" labelledBy={titleId} describedBy={messageId} onClose={onClose}>
      <div
        data-confirm={asks}
        style={{ display: "flex", flexDirection: "column", gap: "var(--space-4)" }}
      >
        <h2
          id={titleId}
          style={{
            margin: 0,
            fontFamily: "var(--font-title)",
            fontSize: "var(--text-lg)",
            fontWeight: "var(--weight-title)",
            color: "var(--fg-1)",
          }}
        >
          {m.uiConfirmTitle()}
        </h2>
        <p
          id={messageId}
          style={{
            margin: 0,
            fontSize: "var(--text-base)",
            lineHeight: "var(--leading-body)",
            color: "var(--fg-2)",
            overflowWrap: "anywhere",
          }}
        >
          {message}
        </p>
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "flex-end",
            gap: "var(--space-2)",
          }}
        >
          <Button variant="secondary" data-confirm-back="" onClick={onClose}>
            {m.uiConfirmBack()}
          </Button>
          <Button variant={danger ? "danger" : "primary"} data-confirm-act="" onClick={onAct}>
            {act}
          </Button>
        </div>
      </div>
    </ModalFrame>
  );
}
