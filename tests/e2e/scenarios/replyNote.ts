import { emoteMark } from "../../../src/core/orchestrator/emoteMarks";
import { REPLY_NOTE_WORDS } from "../../helpers/replyReading";
import type { Scenario } from "../mockProvider";

export { REPLY_NOTE_WORDS } from "../../helpers/replyReading";

/**
 * A reply written over several lines (docs/composer.md "The conversation"):
 * a person message carrying the marker has the GM salute, then
 * close with words over several lines - a list, as the person's screenshot
 * on an earlier task showed - so the reply line joins them into one and the
 * conversation shows them as written.
 */
export const REPLY_NOTE_MARKER = "and answer with a list";

export const replyNote: Scenario =
  () =>
  ({ isGm, wantsStream, latestUserTail, hasToolResults }) => {
    if (!isGm || !wantsStream || !latestUserTail.includes(REPLY_NOTE_MARKER)) return undefined;
    return hasToolResults ? undefined : { text: `${REPLY_NOTE_WORDS}\n${emoteMark("salute")}` };
  };
