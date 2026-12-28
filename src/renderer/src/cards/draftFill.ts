import type { CardAnswer } from "@shared/cards";
import type { FramePart } from "@shared/plugins/bridge";
import { useEffect } from "react";
import type { FrameController } from "../plugins/frames/frameController";

/**
 * The bodies on screen for each card, so another window's change to a
 * card's draft reaches every body already showing it (docs/card-authoring.md,
 * "Unsent picks follow you"). A body born later takes the draft at its
 * birth, from the shell's `cardAnswers`.
 */
type ShownBody = {
  controllerRef: React.RefObject<FrameController | null>;
  frameRef: React.RefObject<HTMLIFrameElement | null>;
};
const shown = new Map<string, Set<ShownBody>>();

/**
 * Applies another window's answers to every body showing the card: true when
 * a body on screen took them, whose next reading then carries them.
 */
export function fillShownBodies(cardId: string, answers: CardAnswer[]): boolean {
  let took = false;
  for (const { controllerRef } of shown.get(cardId) ?? [])
    if (controllerRef.current?.fill(answers)) took = true;
  return took;
}

/** Shows one page of the card's questions in every body on screen, or the list of answers. */
export function showPageInBodies(cardId: string, page: number | "all", focus: boolean): void {
  for (const { controllerRef, frameRef } of shown.get(cardId) ?? []) {
    // A frame's own script cannot take focus (FRAME_ALLOW), so the window gives it first.
    if (focus) frameRef.current?.focus({ preventScroll: true });
    controllerRef.current?.page(page, focus);
  }
}

/** Shows one tab of the card's long body in every body on screen. */
export function showPartInBodies(cardId: string, part: FramePart): void {
  for (const { controllerRef } of shown.get(cardId) ?? []) controllerRef.current?.part(part);
}

export function useDraftFill(
  cardId: string | undefined,
  controllerRef: ShownBody["controllerRef"],
  frameRef: ShownBody["frameRef"],
): void {
  useEffect(() => {
    if (!cardId) return;
    const bodies = shown.get(cardId) ?? new Set();
    const body = { controllerRef, frameRef };
    bodies.add(body);
    shown.set(cardId, bodies);
    return () => {
      bodies.delete(body);
      if (bodies.size === 0 && shown.get(cardId) === bodies) shown.delete(cardId);
    };
  }, [cardId, controllerRef, frameRef]);
}
