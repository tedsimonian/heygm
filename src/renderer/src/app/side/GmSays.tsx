import * as m from "@shared/i18n/messages.generated";
import { useCardUp } from "../LastTurn";
import { useShellStore } from "../store";
import { useChatShown } from "./SidePlace";
import { useQuietStudio, useSide } from "./sideStore";
import "./sidePlace.css";

/** Whether an answer came that the person has not had in front of them. */
export function useUnreadAnswer(): boolean {
  const readTo = useSide((side) => side.readTo);
  const answers = useShellStore((s) => s.lastTurnReplySeq);
  const shown = useChatShown();
  return !shown && answers > readTo;
}

/**
 * A few words beside the GM on what it does with a message (docs/renderer.md,
 * "What the GM says"); a press opens the whole of it in the chat. They change
 * in place and never hold the answer, so nothing long lies over the board.
 */
export function GmSays() {
  const quiet = useQuietStudio();
  const cardUp = useCardUp();
  const chat = useChatShown();
  const busy = useShellStore((s) => s.firstmateBusy);
  const writing = useShellStore((s) => s.firstmateWriting !== null);
  const waits = useShellStore((s) => s.lastTurn !== null && !s.lastTurn.reply);
  const unread = useUnreadAnswer();
  const words = !busy
    ? unread
      ? m.shellSideGmAnswered()
      : null
    : writing
      ? m.shellSideGmWriting()
      : waits
        ? m.shellSideGmReading()
        : m.shellSideGmWorking();
  if (!quiet || cardUp || chat || !words) return null;
  return (
    <button
      type="button"
      className="fm-gm-says"
      data-gm-says=""
      onClick={() => useShellStore.getState().focusMainMessage()}
    >
      <i className="fm-lamp" data-tone={busy ? "work" : "done"} aria-hidden="true" />
      <span role="status">{words}</span>
    </button>
  );
}
