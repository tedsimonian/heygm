import { isSettingsOnly, isWordId, WORD_IDS, type WordId, wordPattern } from "@shared/heygmWords";
import type { WordPattern } from "@shared/wordMatch";
import { useMemo } from "react";
import { create } from "zustand";
import { useShellStore } from "../app/store";
import type { WordBox } from "../design/core/WordCard";

/** The word the pointer is on now, in the window or in a card's page. */
export type PointedWord = {
  id: WordId;
  /** Where it stands in the window. */
  box: WordBox;
  /** Who says so: only they take it back. */
  from: object;
  /** A press asks for the card at once. */
  press: boolean;
};

const OFF_KEY = "heygm.words.off";

/** This window's own storage: a person who knows the words turns the underlines off here. */
function saved(): boolean {
  try {
    return globalThis.localStorage?.getItem(OFF_KEY) !== "1";
  } catch {
    return true;
  }
}

type WordState = {
  /** Whether words are underlined. */
  on: boolean;
  pointed: PointedWord | null;
  /** The word list, open at a word or at its start. */
  list: { at: WordId | null } | null;
  setOn: (on: boolean) => void;
  openList: (at?: WordId) => void;
  closeList: () => void;
};

export const useWords = create<WordState>()((set) => ({
  on: saved(),
  pointed: null,
  list: null,
  setOn: (on) => {
    set({ on, pointed: null });
    try {
      if (on) globalThis.localStorage?.removeItem(OFF_KEY);
      else globalThis.localStorage?.setItem(OFF_KEY, "1");
    } catch {
      // Without storage the choice holds until the window closes.
    }
  },
  openList: (at) => set({ list: { at: at ?? null }, pointed: null }),
  closeList: () => set({ list: null }),
}));

/** The pointer came onto a word, or left the one `from` said it was on. */
export function pointWord(from: object, next: Omit<PointedWord, "from"> | null): void {
  const { pointed } = useWords.getState();
  if (next) useWords.setState({ pointed: { ...next, from } });
  else if (pointed?.from === from) useWords.setState({ pointed: null });
}

/** The pointer is on no word, whoever said it was. */
export function leaveWords(): void {
  if (useWords.getState().pointed) useWords.setState({ pointed: null });
}

/** `pointWord` from a card's page, whose words are checked and whose box moves with its frame. */
export function pointFrameWord(
  frame: HTMLIFrameElement | null,
  message: { id: string | null; press?: boolean | undefined; box?: WordBox | undefined },
): void {
  if (!frame) return;
  const { id, box, press = false } = message;
  if (id === null || !box || !isWordId(id)) {
    pointWord(frame, null);
    return;
  }
  const at = frame.getBoundingClientRect();
  pointWord(frame, {
    id,
    press,
    box: { left: box.left + at.left, top: box.top + at.top, bottom: box.bottom + at.top },
  });
}

/** The words a card's page underlines in the window's language; null while they are off. */
export function useFrameWords(): WordPattern | null {
  const on = useWords((s) => s.on);
  const language = useShellStore((s) => s.language);
  // biome-ignore lint/correctness/useExhaustiveDependencies: the words are read in the window's language
  return useMemo(
    () => (on ? wordPattern(WORD_IDS.filter((id) => !isSettingsOnly(id))) : null),
    [on, language],
  );
}
