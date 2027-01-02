import { anyChips, type Chips, chipBoxes, chipsIn, keepChips, NO_CHIPS } from "./keptChips";
import type { ShellGet, ShellSet, ShellState } from "./store";
import { keepTyped, typedBoxes, typedIn } from "./typedWords";

/**
 * The message box's own message stays with the first mate it was typed for
 * (docs/view.md, "Several first mates"), across a switch, which starts the
 * window over, and across a close, a quit and an update (docs/composer.md,
 * "Kept across a close"): its words, pastes, files and pictures wait on this
 * computer until they are sent or taken out of the box.
 */

const BOXES = "main:";
const boxOf = (firstMate: string) => `${BOXES}${firstMate}`;

const chipsOf = (state: ShellState): Chips => ({
  pastes: state.pastes,
  files: state.attachedFiles,
  images: state.attachments,
});

const sameChips = (a: ShellState, b: ShellState) =>
  a.pastes === b.pastes && a.attachedFiles === b.attachedFiles && a.attachments === b.attachments;

/** Lets go of the messages for first mates this computer no longer keeps. */
function forgetLeft(kept: readonly { id: string }[]): void {
  const boxes = new Set(kept.map(({ id }) => boxOf(id)));
  const left = (box: string) => box.startsWith(BOXES) && !boxes.has(box);
  for (const box of typedBoxes(BOXES).filter(left)) keepTyped(box, "");
  void chipBoxes().then((all) => {
    for (const box of all.filter(left)) keepChips(box, NO_CHIPS);
  });
}

/** Puts back the shown first mate's message once the window knows which it shows, and keeps each change after. */
export function keepWordsByFirstMate(
  get: ShellGet,
  set: ShellSet,
  subscribe: (listener: (state: ShellState, previous: ShellState) => void) => () => void,
): () => void {
  let shown: string | null = null;
  const settle = (state: ShellState) => {
    const now = state.firstMates?.shown ?? null;
    if (now === null || now === shown) return;
    shown = now;
    forgetLeft(state.firstMates?.rows ?? []);
    const box = boxOf(now);
    const kept = typedIn(box);
    // Letters typed while the window started go on after the kept words.
    if (kept)
      set((s) => ({
        inputText: s.inputText ? `${kept}\n${s.inputText}` : kept,
        inputCaret: kept.length + (s.inputText ? 1 + (s.inputCaret ?? s.inputText.length) : 0),
      }));
    else keepTyped(box, get().inputText);
    void chipsIn(box).then((chips) => {
      if (shown !== now) return;
      if (!anyChips(chips)) return keepChips(box, chipsOf(get()));
      set((s) => ({
        pastes: [...chips.pastes, ...s.pastes],
        attachedFiles: [...chips.files, ...s.attachedFiles],
        attachments: [...chips.images, ...s.attachments],
      }));
    });
  };
  settle(get());
  return subscribe((state, previous) => {
    settle(state);
    if (shown === null) return;
    const box = boxOf(shown);
    if (state.inputText !== previous.inputText) keepTyped(box, state.inputText);
    if (!sameChips(state, previous)) keepChips(box, chipsOf(state));
  });
}
