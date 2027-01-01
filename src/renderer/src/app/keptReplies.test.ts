import type { FirstMatesView } from "@shared/firstMates";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { keepReplies, mirrorReplyDrafts, savedReplyDrafts } from "./keptReplies";
import type { ShellState } from "./store";
import { forgetTaken, markTaken } from "./takenDrafts";

// Intent (docs/composer.md, "Kept across a close"): what is written under a
// card or to a helper outlives a closed window, and goes once it is sent or
// its card closes.

type Listener = (state: ShellState, previous: ShellState) => void;

beforeEach(() => {
  const kept: Record<string, string> = {};
  const as = (value: unknown) => ({ value, enumerable: false });
  vi.stubGlobal(
    "localStorage",
    Object.defineProperties(kept, {
      getItem: as((key: string) => (Object.hasOwn(kept, key) ? kept[key] : null)),
      setItem: as((key: string, value: string) => {
        kept[key] = value;
      }),
      removeItem: as((key: string) => void delete kept[key]),
    }),
  );
});
afterEach(() => vi.unstubAllGlobals());

const cards = (...ids: string[]) => ids.map((id) => ({ id })) as ShellState["ownedCards"];
const mates = (count: number) =>
  ({
    shown: "own",
    rows: Array.from({ length: count }, (_, at) => ({ id: `${at}` })),
  }) as unknown as FirstMatesView;

/** A window's replies, as the shell follows them. */
function windowStarts() {
  let state = {
    replyDrafts: savedReplyDrafts(),
    replyPastes: {},
    replyFiles: {},
    replyImages: {},
    ownedCards: [],
    cardsSnapshotLoaded: false,
    firstMates: null,
  } as unknown as ShellState;
  let listener: Listener = () => {};
  const change = (next: Partial<ShellState>) => {
    const previous = state;
    state = { ...state, ...next };
    mirrorReplyDrafts(state.replyDrafts, previous.replyDrafts);
    listener(state, previous);
  };
  keepReplies(
    () => state,
    (update) =>
      change(typeof update === "function" ? (update(state) as Partial<ShellState>) : update),
    (next) => {
      listener = next;
      return () => {};
    },
  );
  return { change };
}

it("gives a new window each reply's words, and none once they are sent", () => {
  const { change } = windowStarts();
  change({ replyDrafts: { harbour: "After the tide", "page:lamp": "Keep it yellow" } });
  expect(savedReplyDrafts()).toEqual({ harbour: "After the tide", "page:lamp": "Keep it yellow" });
  change({ replyDrafts: { "page:lamp": "" } });
  expect(savedReplyDrafts()).toEqual({});
});

it("leaves words typed in another window to the first mate's computer, which keeps them", () => {
  const { change } = windowStarts();
  change({ replyDrafts: { harbour: "Typed here" } });
  markTaken("harbour", { words: "Typed on the other computer" });
  change({ replyDrafts: { harbour: "Typed on the other computer" } });
  // Kept here too, the older words could go back over the newer ones.
  expect(savedReplyDrafts()).toEqual({});
  forgetTaken("harbour");
});

it("lets a reply go with its card, closed while the window is open or while it was closed", () => {
  const first = windowStarts();
  first.change({ ownedCards: cards("harbour", "pier"), cardsSnapshotLoaded: true });
  first.change({ replyDrafts: { harbour: "One", pier: "Two", "page:lamp": "Three" } });
  first.change({ ownedCards: cards("pier") });
  expect(savedReplyDrafts()).toEqual({ pier: "Two", "page:lamp": "Three" });

  // The pier's card closed too, before this window opened.
  const second = windowStarts();
  second.change({ firstMates: mates(2), cardsSnapshotLoaded: true });
  // Its card may be another first mate's, which this window does not show now.
  expect(savedReplyDrafts()).toEqual({ pier: "Two", "page:lamp": "Three" });
  second.change({ firstMates: mates(1) });
  expect(savedReplyDrafts()).toEqual({ "page:lamp": "Three" });
});
