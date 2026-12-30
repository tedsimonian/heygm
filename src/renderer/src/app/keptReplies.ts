import { pageQueue } from "../cards/markedPictures";
import { anyChips, type Chips, chipBoxes, chipsIn, keepChips, NO_CHIPS } from "./keptChips";
import type { ShellGet, ShellSet, ShellState } from "./store";
import { wordsTaken } from "./takenDrafts";
import { keepTyped, typedBoxes, typedIn } from "./typedWords";

/**
 * What is written under a card, or to a helper on its running work, and not
 * sent yet (docs/composer.md, "Kept across a close"): its words, pastes, files
 * and pictures wait on this computer, so a close, a quit or an update loses
 * none of them. The first mate's computer keeps an open card's words too, for
 * every window (./cardDrafts.ts); these are the last ones, which it may not
 * have heard yet, and what it never keeps.
 */

const BOXES = "reply:";
const boxOf = (owner: string) => `${BOXES}${owner}`;
const ownerOf = (box: string) => box.slice(BOXES.length);
const ofPage = (owner: string) => owner.startsWith(pageQueue(""));

/** The words this window last held for each card and each helper. */
export const savedReplyDrafts = (): Record<string, string> =>
  Object.fromEntries(typedBoxes(BOXES).map((box) => [ownerOf(box), typedIn(box)]));

const chipsOf = (state: ShellState, owner: string): Chips => ({
  pastes: state.replyPastes[owner] ?? [],
  files: state.replyFiles[owner] ?? [],
  images: state.replyImages[owner] ?? [],
});

/** The owners whose value differs between two of the shell's records. */
const changed = <T>(now: Record<string, T>, was: Record<string, T>): string[] =>
  now === was
    ? []
    : [...new Set([...Object.keys(now), ...Object.keys(was)])].filter(
        (owner) => now[owner] !== was[owner],
      );

/** Follows the words of every reply, in the window and in the card overlay alike. */
export function mirrorReplyDrafts(
  now: Record<string, string>,
  previous: Record<string, string>,
): void {
  for (const owner of changed(now, previous)) {
    const words = now[owner] ?? "";
    // Another window's words are kept at the first mate's computer, and come back from there.
    keepTyped(boxOf(owner), wordsTaken(owner, words) ? "" : words);
  }
}

/** Puts back the chips of every reply, keeps each change after, and lets a closed card's reply go. */
export function keepReplies(
  get: ShellGet,
  set: ShellSet,
  subscribe: (listener: (state: ShellState, previous: ShellState) => void) => () => void,
): () => void {
  const forget = (owners: readonly string[]) => {
    for (const owner of owners) {
      keepTyped(boxOf(owner), "");
      keepChips(boxOf(owner), NO_CHIPS);
    }
  };
  /** The cards that closed while the app did, once this window shows the only first mate there is. */
  const sweep = (state: ShellState) => {
    if (!state.cardsSnapshotLoaded || state.firstMates?.rows.length !== 1) return;
    const open = new Set(state.ownedCards.map((card) => card.id));
    const closed = (box: string) =>
      box.startsWith(BOXES) && !open.has(ownerOf(box)) && !ofPage(ownerOf(box));
    forget(typedBoxes(BOXES).filter(closed).map(ownerOf));
    void chipBoxes().then((boxes) => forget(boxes.filter(closed).map(ownerOf)));
  };
  void chipBoxes().then(async (boxes) => {
    for (const box of boxes.filter((one) => one.startsWith(BOXES))) {
      const chips = await chipsIn(box);
      const owner = ownerOf(box);
      // Chips given to the reply while the window started are newer, and stay alone.
      if (!anyChips(chips) || anyChips(chipsOf(get(), owner))) continue;
      set((s) => ({
        replyPastes: { ...s.replyPastes, [owner]: [...chips.pastes] },
        replyFiles: { ...s.replyFiles, [owner]: [...chips.files] },
        replyImages: { ...s.replyImages, [owner]: [...chips.images] },
      }));
    }
  });
  return subscribe((state, previous) => {
    const owners = new Set([
      ...changed(state.replyPastes, previous.replyPastes),
      ...changed(state.replyFiles, previous.replyFiles),
      ...changed(state.replyImages, previous.replyImages),
    ]);
    for (const owner of owners) keepChips(boxOf(owner), chipsOf(state, owner));
    if (state.ownedCards !== previous.ownedCards) {
      const open = new Set(state.ownedCards.map((card) => card.id));
      forget(previous.ownedCards.map((card) => card.id).filter((id) => !open.has(id)));
    }
    if (
      state.cardsSnapshotLoaded !== previous.cardsSnapshotLoaded ||
      state.firstMates !== previous.firstMates
    )
      sweep(state);
  });
}
