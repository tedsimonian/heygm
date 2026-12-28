import { create } from "zustand";
import { useShellStore } from "../app/store";
import { showPageInBodies } from "./draftFill";
import type { CollectAnswers } from "./PrototypeBody";

/** What a question can ask its card's author. */
export type Ask = "help" | "new";

/**
 * Which page of its questions a card shows, "all" for the list of answers, whether its reply field is open,
 * whether the page was asked for by a press, so the keyboard goes with it,
 * and what each question already asked the author, by the card's body and the question.
 */
type Paging = {
  at: number | "all";
  field: boolean;
  focus: boolean;
  asked: Record<string, readonly Ask[]>;
};
const FIRST: Paging = { at: 0, field: false, focus: false, asked: {} };

/**
 * Where the person is in each card that asks one question at a time
 * (docs/card-authoring.md, "One question at a time"). It outlives the card's
 * body, so a revised body opens at the same question.
 */
const usePaging = create<{ cards: Record<string, Paging> }>(() => ({ cards: {} }));
const read = (cardId: string) => usePaging.getState().cards[cardId] ?? FIRST;
const write = (cardId: string, change: Partial<Paging>) =>
  usePaging.setState(({ cards }) => ({
    cards: { ...cards, [cardId]: { ...(cards[cardId] ?? FIRST), ...change } },
  }));

export const usePage = (cardId: string) => usePaging((s) => s.cards[cardId]) ?? FIRST;
export const pageAt = (cardId: string) => read(cardId).at;

/** Shows a page. `focus` moves the keyboard to its first choice. */
export function goToPage(cardId: string, at: number | "all", focus: boolean): void {
  write(cardId, { at, field: false, focus });
  showPageInBodies(cardId, at, focus);
}

/** Keeps that a question asked its author, so each ask goes once until the card's body is revised. */
export const markAsked = (cardId: string, question: string, what: Ask): void => {
  const { asked } = read(cardId);
  write(cardId, { asked: { ...asked, [question]: [...(asked[question] ?? []), what] } });
};

/** One page on or back, from the last question on to the list of answers. */
export function stepPage(cardId: string, pages: number, step: 1 | -1, focus: boolean): void {
  const { at } = read(cardId);
  const next = (at === "all" ? pages : at) + step;
  if (next >= 0) goToPage(cardId, next >= pages ? "all" : next, focus);
}

/** Opens the card's own reply field, with the cursor after the words in it. */
export function openField(cardId: string): void {
  write(cardId, { field: true });
  // The field mounts with this change, so it can take the focus a frame later.
  requestAnimationFrame(() => {
    const field = document.querySelector<HTMLTextAreaElement>(
      `[data-card-reply="${CSS.escape(cardId)}"] textarea`,
    );
    field?.focus();
    field?.setSelectionRange(field.value.length, field.value.length);
  });
}

/**
 * Asks the card's author about one question, with the words typed for it so
 * far; true once the ask has left. The card's own draft stays as it was.
 */
export async function askAuthor(
  cardId: string,
  ask: string,
  typed: string,
  collect: CollectAnswers,
): Promise<boolean> {
  const shell = useShellStore.getState();
  const own = shell.replyDrafts[cardId] ?? "";
  shell.setReplyDraft(cardId, [ask, typed.trim()].filter(Boolean).join("\n\n"));
  await shell.sendReply(cardId, collect);
  const now = useShellStore.getState();
  if (now.replyDrafts[cardId]) {
    // It did not go: the field shows the words and why.
    openField(cardId);
    return false;
  }
  if (own) now.setReplyDraft(cardId, own);
  return true;
}
