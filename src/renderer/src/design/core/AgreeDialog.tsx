import { agreed } from "@shared/agree";
import * as m from "@shared/i18n/messages.generated";
import { type FormEvent, useEffect, useId, useRef, useState } from "react";
import { Button } from "./Button";
import { Input } from "./Input";
import { ModalFrame } from "./ModalFrame";

/**
 * The box before an act nobody can undo, such as deleting files (design skill
 * `components/core/AgreeDialog.prompt.md`): what exactly goes, in plain lines,
 * then the words to type. The act stays off until they are typed; Escape and
 * Go back change nothing. An act that can come back is held instead
 * (`HoldButton`).
 */
export function AgreeDialog({
  name,
  title,
  lines,
  act,
  back,
  pending = false,
  pendingLabel,
  onAct,
  onClose,
}: {
  /** Which act it asks about, for a reader of the window (`data-agree`). */
  name: string;
  title: string;
  /** What goes and what stays, one sentence or two each. */
  lines: readonly string[];
  act: string;
  /** The safe answer's words, where "Go back" says too little. */
  back?: string;
  pending?: boolean;
  pendingLabel?: string;
  onAct: () => void;
  onClose: () => void;
}) {
  const titleId = useId();
  const linesId = useId();
  const fieldId = useId();
  const [typed, setTyped] = useState("");
  const field = useRef<HTMLInputElement>(null);
  // A box that opens while its act still answers has nothing to focus until it is done.
  useEffect(() => {
    if (!pending) field.current?.focus();
  }, [pending]);
  const phrase = m.uiAgreePhrase();
  const ready = agreed(typed);
  const close = () => {
    if (!pending) onClose();
  };
  return (
    <ModalFrame role="alertdialog" labelledBy={titleId} describedBy={linesId} onClose={close}>
      <form
        data-agree={name}
        style={{ display: "flex", flexDirection: "column", gap: "var(--space-4)", margin: 0 }}
        onSubmit={(event: FormEvent) => {
          event.preventDefault();
          // Over a settings form, this one answers alone.
          event.stopPropagation();
          if (ready && !pending) onAct();
        }}
      >
        <h2
          id={titleId}
          style={{
            margin: 0,
            fontFamily: "var(--font-title)",
            fontSize: "var(--text-lg)",
            fontWeight: "var(--weight-title)",
            color: "var(--fg-1)",
            overflowWrap: "anywhere",
          }}
        >
          {title}
        </h2>
        <div
          id={linesId}
          style={{
            display: "grid",
            gap: "var(--space-2)",
            fontSize: "var(--text-base)",
            lineHeight: "var(--leading-body)",
            color: "var(--fg-2)",
            overflowWrap: "anywhere",
          }}
        >
          {lines.map((line) => (
            <p key={line} style={{ margin: 0 }}>
              {line}
            </p>
          ))}
          <p style={{ margin: 0, color: "var(--danger)", fontWeight: 600 }}>{m.uiAgreeNote()}</p>
        </div>
        <div style={{ display: "grid", gap: "var(--space-2)" }}>
          <label htmlFor={fieldId} style={{ fontSize: "var(--text-base)", color: "var(--fg-1)" }}>
            {m.uiAgreeAsk({ phrase })}
          </label>
          <Input
            id={fieldId}
            ref={field}
            data-agree-words=""
            autoComplete="off"
            spellCheck={false}
            value={typed}
            disabled={pending}
            onChange={(event) => setTyped(event.target.value)}
          />
        </div>
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "flex-end",
            gap: "var(--space-2)",
          }}
        >
          <Button variant="secondary" disabled={pending} data-agree-back="" onClick={close}>
            {back ?? m.uiConfirmBack()}
          </Button>
          <Button
            type="submit"
            variant="danger"
            disabled={!ready}
            pending={pending}
            {...(pendingLabel === undefined ? {} : { pendingLabel })}
            data-agree-act=""
          >
            {act}
          </Button>
        </div>
      </form>
    </ModalFrame>
  );
}
