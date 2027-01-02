import { z } from "zod";

/**
 * How the person's words or choice reached the app when not from the
 * window (docs/axi-commands.md, "HeyGM from your terminal"): `command`
 * is the person's own command, `heygm-axi`, run by the person, a
 * script or an agent of theirs, with the window's authority. Absent is the
 * window, or a record saved before the mark.
 */
/** The person's own command's name, which the window and the GM show beside its mark. */
export const PERSON_COMMAND = "heygm-axi";

export const THROUGH_THE_COMMAND = "command" as const;
export const throughSchema = z.literal(THROUGH_THE_COMMAND);
export type Through = z.infer<typeof throughSchema>;

/**
 * A choice, a press or a thread line a call's voice made on the card in
 * front for the person (docs/live-voice.md, "Answering the card in
 * front"): the voice did what the person's hand would, with no GM
 * turn between. A message is never marked so; one said on a call is
 * `spoken` instead.
 */
export const THROUGH_THE_VOICE = "voice" as const;

/** What a choice, a thread line or a timeline entry may be marked with: the command or a call's voice. */
export const markedThroughSchema = z.enum([THROUGH_THE_COMMAND, THROUGH_THE_VOICE]);
export type MarkedThrough = z.infer<typeof markedThroughSchema>;

/** A saved mark as it reads back: one the app knows, else none. */
export function markedThroughOf(value: unknown): MarkedThrough | undefined {
  return value === THROUGH_THE_COMMAND || value === THROUGH_THE_VOICE ? value : undefined;
}
