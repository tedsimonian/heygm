import { AsyncLocalStorage } from "node:async_hooks";
import {
  type MarkedThrough,
  THROUGH_THE_COMMAND,
  THROUGH_THE_VOICE,
  type Through,
} from "@shared/through";

/**
 * Work the person's own command, `heygm-axi`, asked for
 * (docs/axi-commands.md, "HeyGM from your terminal"): the
 * command acts as the person, and what it changes is recorded as the
 * person's from the command, so the record and the GM can tell it
 * from a click in the window. Only the command's door enters it.
 *
 * A call's voice answering the card in front (docs/live-voice.md,
 * "Answering the card in front") acts as the person's hand the same way,
 * and what it changes is recorded as through the voice. Only the call's
 * own press enters that.
 */
const asking = new AsyncLocalStorage<MarkedThrough>();

/** The `through` an event the person's command caused carries in its data. */
export { THROUGH_THE_COMMAND, THROUGH_THE_VOICE };

export function asTheCommand<T>(work: () => T): T {
  return asking.run(THROUGH_THE_COMMAND, work);
}

/** Runs `work` as a call's voice pressing for the person. */
export function asTheVoice<T>(work: () => T): T {
  return asking.run(THROUGH_THE_VOICE, work);
}

export function askedFromTheCommand(): boolean {
  return asking.getStore() === THROUGH_THE_COMMAND;
}

/**
 * The mark a choice, thread line or timeline entry the person makes now
 * carries: `command` while a request of the person's command runs, `voice`
 * while a call's voice presses, else none (the window).
 */
export function throughNow(): MarkedThrough | undefined {
  return asking.getStore();
}

/** The mark a message carries: only the command's, since a message said on a call is `spoken`. */
export function messageThroughNow(): Through | undefined {
  return askedFromTheCommand() ? THROUGH_THE_COMMAND : undefined;
}
