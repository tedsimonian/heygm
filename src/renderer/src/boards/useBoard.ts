import type { BoardData, BoardView } from "@shared/boards/board";
import { type BoardEdit, type Json, sameValue, valueAt, withValue } from "@shared/boards/data";
import { useCallback, useEffect, useRef, useState } from "react";

/** How long the hand rests before what it changed is saved. */
const REST_MS = 400;
/** Typing in one place within this time is one step to undo. */
const ONE_STEP_MS = 1_000;
/** How often an open board looks for what a helper changed in the game. */
const LOOK_MS = 10_000;
const STEPS_MAX = 200;

type Step = { edits: BoardEdit[]; at: number };
export type BoardTrouble = { kind: "moved" } | { kind: "failed"; why: string };

const samePlace = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && a.every((key, n) => key === b[n]);

/** Adds an edit to a list, as one with the last when both are at the same place. */
function added(edits: BoardEdit[], edit: BoardEdit): BoardEdit[] {
  const last = edits.at(-1);
  return last && samePlace(last.at, edit.at)
    ? [...edits.slice(0, -1), { ...last, now: edit.now }]
    : [...edits, edit];
}

/**
 * One open board (docs/game-boards.md, "Edits"): the game's data as the person
 * is changing it, saved as the hand rests, with steps to undo. When the game's
 * files moved under them, the files win and the board says so.
 */
export function useBoard(repoId: string, id: string) {
  const [view, setView] = useState<BoardView | null>(null);
  const [data, setData] = useState<BoardData>({});
  const [trouble, setTrouble] = useState<BoardTrouble | null>(null);
  const [busy, setBusy] = useState(false);
  const [steps, setSteps] = useState({ undo: 0, redo: 0 });
  const live = useRef({
    data: {} as BoardData,
    waiting: [] as BoardEdit[],
    undo: [] as Step[],
    redo: [] as Step[],
    saving: false,
  });
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const chain = useRef<Promise<void>>(Promise.resolve());

  const counted = useCallback(() => {
    const { undo, redo } = live.current;
    setSteps({ undo: undo.length, redo: redo.length });
  }, []);
  /** Shows the game's files as they are; the steps no longer fit another's change. */
  const adopt = useCallback(
    (next: BoardView) => {
      setView(next);
      if (sameValue(live.current.data, next.data)) return;
      Object.assign(live.current, { data: next.data, waiting: [], undo: [], redo: [] });
      setData(next.data);
      counted();
    },
    [counted],
  );
  const look = useCallback(async () => {
    if (live.current.waiting.length > 0 || live.current.saving) return;
    try {
      const next = await window.heygm.game.board(repoId, id);
      if (live.current.waiting.length === 0 && !live.current.saving) adopt(next);
    } catch (caught) {
      setTrouble({ kind: "failed", why: (caught as Error).message });
    }
  }, [repoId, id, adopt]);

  const flush = useCallback((): Promise<void> => {
    clearTimeout(timer.current);
    chain.current = chain.current.then(async () => {
      const edits = live.current.waiting;
      if (edits.length === 0) return;
      live.current.waiting = [];
      live.current.saving = true;
      setBusy(true);
      try {
        const answer = await window.heygm.game.saveBoard({ repoId, id, edits });
        if (answer.saved) {
          // What was typed meanwhile stands on this save, and goes with the next.
          if (live.current.waiting.length === 0) adopt(answer.view);
          else setView(answer.view);
          setTrouble(null);
        } else {
          live.current.waiting = [];
          adopt(answer.view);
          setTrouble({ kind: "moved" });
        }
      } catch (caught) {
        live.current.waiting = [];
        setTrouble({ kind: "failed", why: (caught as Error).message });
        const kept = await window.heygm.game.board(repoId, id).catch(() => null);
        if (kept) adopt(kept);
      } finally {
        live.current.saving = false;
        setBusy(false);
      }
    });
    return chain.current;
  }, [repoId, id, adopt]);

  /** Applies one edit here and lines it up for the next save. */
  const apply = useCallback(
    (at: string[], now: Json | undefined): BoardEdit | null => {
      const was = valueAt(live.current.data, at);
      if (sameValue(was, now)) return null;
      const next = withValue(live.current.data, at, now);
      if (next === null) return null;
      const edit = { at, was, now };
      live.current.data = next as BoardData;
      live.current.waiting = added(live.current.waiting, edit);
      setData(next as BoardData);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => void flush(), REST_MS);
      return edit;
    },
    [flush],
  );

  const together = useRef(false);
  const edit = useCallback(
    (at: string[], now: Json | undefined) => {
      const made = apply(at, now);
      if (!made) return;
      const { undo } = live.current;
      const last = undo.at(-1);
      const typing =
        last?.edits.length === 1 &&
        Date.now() - last.at < ONE_STEP_MS &&
        samePlace(last.edits[0]?.at ?? [], at);
      // Edits a part makes in one go, such as a point's x and y, are one step.
      if (last && (together.current || typing)) {
        last.edits = added(last.edits, made);
        last.at = Date.now();
      } else live.current.undo = [...undo, { edits: [made], at: Date.now() }].slice(-STEPS_MAX);
      together.current = true;
      queueMicrotask(() => {
        together.current = false;
      });
      live.current.redo = [];
      counted();
    },
    [apply, counted],
  );

  const step = useCallback(
    (from: "undo" | "redo") => {
      const taken = live.current[from].at(-1);
      if (!taken) return;
      const back = from === "undo";
      live.current[from] = live.current[from].slice(0, -1);
      const edits = back ? [...taken.edits].reverse() : taken.edits;
      for (const { at, was, now } of edits) apply(at, back ? was : now);
      const other = back ? "redo" : "undo";
      live.current[other] = [...live.current[other], { ...taken, at: 0 }];
      counted();
    },
    [apply, counted],
  );

  useEffect(() => {
    void look();
    const again = () => void look();
    window.addEventListener("focus", again);
    const every = setInterval(again, LOOK_MS);
    return () => {
      window.removeEventListener("focus", again);
      clearInterval(every);
      void flush().then(() => window.heygm.game.boardDone(repoId, id).catch(() => {}));
    };
  }, [look, flush, repoId, id]);

  return {
    view,
    data,
    trouble,
    busy: busy || live.current.waiting.length > 0,
    edit,
    undo: useCallback(() => step("undo"), [step]),
    redo: useCallback(() => step("redo"), [step]),
    canUndo: steps.undo > 0,
    canRedo: steps.redo > 0,
    flush,
  };
}
