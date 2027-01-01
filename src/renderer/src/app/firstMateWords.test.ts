import type { FirstMatesView } from "@shared/firstMates";
import { afterEach, describe, expect, it, vi } from "vitest";
import { keepWordsByFirstMate } from "./firstMateWords";
import type { ShellState } from "./store";

// Intent (the several first mates plan, docs/view.md "Several first mates"):
// words in the message box stay with the first mate they were typed for, though
// showing another first mate starts the window over. They outlive a closed
// window too (docs/composer.md, "Kept across a close").

type Listener = (state: ShellState, previous: ShellState) => void;

/** The list as the shell sends it, showing `shown`. */
function list(shown: string): FirstMatesView {
  return {
    shown,
    rows: [
      {
        id: "own",
        name: "Mac mini",
        own: true,
        reach: "answers" as const,
        runsWork: false,
        listedAsWork: false,
      },
      {
        id: "home",
        name: "MacBook Pro",
        own: false,
        reach: "answers" as const,
        runsWork: false,
        listedAsWork: false,
      },
    ].map((row) => ({ ...row, reach: row.id === shown ? ("shown" as const) : row.reach })),
    joinsByAddress: true,
    keeps: true,
  };
}

/** A window's store as it starts: empty box, and no list until the shell answers. */
function windowStarts(typed = "") {
  let state = {
    inputText: typed,
    inputCaret: null,
    firstMates: null,
    pastes: [],
    attachedFiles: [],
    attachments: [],
  } as unknown as ShellState;
  let listener: Listener = () => {};
  const change = (next: Partial<ShellState>) => {
    const previous = state;
    state = { ...state, ...next };
    listener(state, previous);
  };
  keepWordsByFirstMate(
    () => state,
    (update) =>
      change(typeof update === "function" ? (update(state) as Partial<ShellState>) : update),
    (next) => {
      listener = next;
      return () => {};
    },
  );
  return { change, now: () => state };
}

/** This computer's own storage, which every start of the window reads. */
function storageOfThisComputer() {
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
  return kept;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("words in the message box across a switch", () => {
  it("puts back each first mate's unsent words when it is shown again, and none of another's", () => {
    storageOfThisComputer();
    const onPro = windowStarts();
    onPro.change({ firstMates: list("home") });
    onPro.change({ inputText: "Ship the harbour chart" });

    // Showing its own first mate starts the window over: the box is empty there.
    const onOwn = windowStarts();
    onOwn.change({ firstMates: list("own") });
    expect(onOwn.now().inputText).toBe("");
    onOwn.change({ inputText: "Paint the boathouse" });

    // Back on MacBook Pro, its words are back with the caret at their end.
    const back = windowStarts();
    back.change({ firstMates: list("home") });
    expect(back.now()).toMatchObject({ inputText: "Ship the harbour chart", inputCaret: 22 });

    // Sent there, the box empties, and nothing comes back for it.
    back.change({ inputText: "" });
    const again = windowStarts();
    again.change({ firstMates: list("home") });
    expect(again.now().inputText).toBe("");
  });

  it("puts letters typed while the window starts after the kept words, and loses neither", () => {
    storageOfThisComputer();
    const before = windowStarts();
    before.change({ firstMates: list("own") });
    before.change({ inputText: "Paint the boathouse" });

    const after = windowStarts("and the pier");
    after.change({ firstMates: list("own") });
    expect(after.now()).toMatchObject({
      inputText: "Paint the boathouse\nand the pier",
      inputCaret: 32,
    });
    const again = windowStarts();
    again.change({ firstMates: list("own") });
    expect(again.now().inputText).toBe("Paint the boathouse\nand the pier");
  });

  it("lets go of the words for a first mate this computer left", () => {
    const kept = storageOfThisComputer();
    const onPro = windowStarts();
    onPro.change({ firstMates: list("home") });
    onPro.change({ inputText: "Ship the harbour chart" });
    expect(Object.values(kept)).toEqual(["Ship the harbour chart"]);

    const left = list("own");
    const onOwn = windowStarts();
    onOwn.change({ firstMates: { ...left, rows: left.rows.filter(({ own }) => own) } });
    expect(Object.values(kept)).toEqual([]);
  });
});
