import * as m from "@shared/i18n/messages.generated";
import { useEffect, useRef } from "react";
import { KeyedText } from "../cards/TaskKey";
import { Button } from "../design";
import { AgreeDialog } from "../design/core/AgreeDialog";
import type { RemovablePanel, RemoveState } from "./panelRemoveFlow";
import type { RemoveFlow } from "./panelRemoveQuestion";

/**
 * The one remove question every door shows (design skill
 * `components/panel/Panel.prompt.md`, "Removing a panel"). Where the panel's
 * saved data goes with it, nobody can bring that back, so the box with the
 * words to type asks (`RemoveBox`). Where the data stays with the other
 * panel, its sentence asks in place with Cancel focused beside Remove, and a
 * refusal says why there with OK (`RemoveQuestion`): the main window draws
 * those in the remove zone's place (`PanelRemoveBar`), a Settings → Panels
 * row in its own place (`settings/PanelsTab.tsx`).
 */

/** Lucide trash-2's paths, for the React icon and the drag's own drawing (`panelDrag.ts`). */
export const TRASH_PATHS: readonly string[] = [
  "M3 6h18",
  "M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6",
  "M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2",
  "M10 11v6",
  "M14 11v6",
];

export function TrashIcon() {
  return (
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
      {TRASH_PATHS.map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  );
}

/** The sentence that asks in place, for a panel whose saved data stays. */
export function removeQuestionWords(panel: RemovablePanel): string {
  return panel.maker
    ? m.panelRemoveQuestionAddedShared({ title: panel.title, maker: panel.maker })
    : m.panelRemoveQuestionShared({ title: panel.title });
}

/** Whether the box asks now, over the window, so the door keeps its own place as it is. */
export function asksInBox(state: RemoveState): boolean {
  return (state.kind === "asking" || state.kind === "removing") && !state.panel.sharedData;
}

/** The box before a panel leaves with its saved data. Draw it outside the door's row, whose keys are its own. */
export function RemoveBox({ state, flow }: { state: RemoveState; flow: RemoveFlow }) {
  if (state.kind === "idle" || !asksInBox(state)) return null;
  const { title, maker } = state.panel;
  return (
    <AgreeDialog
      name="panel"
      title={maker ? m.panelRemoveTitleAdded({ title, maker }) : m.panelRemoveTitle({ title })}
      lines={[maker ? m.panelRemoveGoneAdded() : m.panelRemoveGone()]}
      act={m.panelRemoveConfirm()}
      pending={state.kind === "removing"}
      pendingLabel={m.panelRemoving()}
      onAct={() => flow.dispatch({ kind: "remove" })}
      onClose={() => flow.dispatch({ kind: "close" })}
    />
  );
}

export function removeRefusalWords(state: Extract<RemoveState, { kind: "refused" }>): string {
  const { panel, refusal } = state;
  if (refusal.kind === "failed") return m.panelRemoveFailed({ title: panel.title });
  return refusal.taskKey
    ? m.panelRemoveBuilding({ title: panel.title, task: refusal.taskKey })
    : m.panelRemoveBuildingStudio({ title: panel.title });
}

export function RemoveQuestion({
  state,
  flow,
  wrap = false,
}: {
  state: Exclude<RemoveState, { kind: "idle" }>;
  flow: RemoveFlow;
  wrap?: boolean;
}) {
  const refused = state.kind === "refused";
  const words = refused ? removeRefusalWords(state) : removeQuestionWords(state.panel);
  const close = () => flow.dispatch({ kind: "close" });
  const ok = useRef<HTMLButtonElement>(null);
  // The box gives focus back as it closes, so the refusal's OK takes it after that.
  useEffect(() => {
    if (refused) ok.current?.focus();
  }, [refused]);
  return (
    <>
      <span
        data-remove-words=""
        title={words}
        style={{
          flex: 1,
          minWidth: 0,
          fontSize: "var(--text-sm)",
          color: refused ? "var(--fg-2)" : "var(--fg-1)",
          ...(wrap
            ? { overflowWrap: "anywhere" }
            : { whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }),
        }}
      >
        {refused ? <KeyedText text={words} /> : words}
      </span>
      <span style={{ display: "flex", gap: "var(--space-2)", flexShrink: 0 }}>
        {refused ? (
          <Button ref={ok} variant="secondary" size="sm" onClick={close}>
            {m.panelRemoveOk()}
          </Button>
        ) : (
          <>
            <Button
              variant="secondary"
              size="sm"
              autoFocus
              disabled={state.kind === "removing"}
              onClick={close}
            >
              {m.panelRemoveCancel()}
            </Button>
            <Button
              variant="danger"
              size="sm"
              pending={state.kind === "removing"}
              pendingLabel={m.panelRemoving()}
              onClick={() => flow.dispatch({ kind: "remove" })}
            >
              {m.panelRemoveConfirm()}
            </Button>
          </>
        )}
      </span>
    </>
  );
}
