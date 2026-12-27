import {
  editsBetween,
  type Json,
  sameValue,
  withEdits,
  withEditsOver,
  withValue,
} from "@shared/editors/data";
import { EDITOR_FILE, type EditorData, type EditorView, editedOf } from "@shared/editors/editor";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { draftOf, keepDraft } from "./drafts";

/** Typing in one place within this time is one step to undo. */
const ONE_STEP_MS = 1_000;
/** How long the hand rests before what is unsaved is kept on this computer. */
const DRAFT_REST_MS = 300;
/** How often an open editor looks for what a helper changed in the game. */
const LOOK_MS = 10_000;
const STEPS_MAX = 200;

export type EditorTrouble =
  /** A helper changed the same thing in the game meanwhile; the person picks whose stands. */
  { kind: "moved" } | { kind: "failed"; why: string };

type Live = {
  /** What the game's files held when last read. */
  saved: EditorData;
  /** What the person sees: `saved` with their changes. */
  data: EditorData;
  undo: EditorData[];
  redo: EditorData[];
  /** The place edited last, and when: more typing there is the same step. */
  last: { at: string; when: number } | null;
  /** The game's newer files, while the person has not picked. */
  newer: EditorView | null;
  saving: boolean;
};

/**
 * One open editor (docs/game-editors.md, "Saving"): the game's data as the
 * person is changing it. Nothing reaches the game until they save; until then
 * it is a draft on this computer, with steps to undo.
 */
export function useEditor(repoId: string, id: string) {
  const key = `${repoId}/${id}`;
  const [view, setView] = useState<EditorView | null>(null);
  const [trouble, setTrouble] = useState<EditorTrouble | null>(null);
  const [, draw] = useState(0);
  const [savedOnce, setSavedOnce] = useState(false);
  const live = useRef<Live>({
    saved: {},
    data: {},
    undo: [],
    redo: [],
    last: null,
    newer: null,
    saving: false,
  });
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const read = useRef(false);

  const keep = useCallback(() => {
    clearTimeout(timer.current);
    // Left before its files were read, it says nothing about what was unsaved.
    if (!read.current) return;
    keepDraft(key, editsBetween(live.current.saved, live.current.data));
  }, [key]);
  /** Takes the next state in, draws it, and keeps the draft once the hand rests. */
  const now = useCallback(
    (next: Partial<Live>) => {
      Object.assign(live.current, next);
      if (next.saved) read.current = true;
      draw((n) => n + 1);
      clearTimeout(timer.current);
      timer.current = setTimeout(keep, DRAFT_REST_MS);
    },
    [keep],
  );
  /** Shows the game's files as they are now, with these changes over them. */
  const adopt = useCallback(
    (next: EditorView, data?: EditorData) => {
      const saved = editedOf(next);
      const held = live.current;
      // Steps from before a helper's change would undo that change too.
      const steps = sameValue(saved, held.saved) ? {} : { undo: [], redo: [], last: null };
      setView(next);
      now({ ...steps, saved, data: data ?? saved, newer: null });
    },
    [now],
  );

  const look = useCallback(async () => {
    const { saved, data, saving } = live.current;
    if (saving || !sameValue(saved, data)) return;
    try {
      const next = await window.heygm.game.editor(repoId, id);
      const here = live.current;
      if (here.saving || !sameValue(here.saved, here.data)) return;
      adopt(next);
    } catch (caught) {
      setTrouble({ kind: "failed", why: (caught as Error).message });
    }
  }, [repoId, id, adopt]);

  /** Opens the editor with what the person left unsaved on it. */
  const start = useCallback(async () => {
    try {
      const next = await window.heygm.game.editor(repoId, id);
      const from = editedOf(next);
      const edits = draftOf(key);
      const fits = withEdits(from, edits);
      if (fits) return adopt(next, fits as EditorData);
      // What they saw is each edit's own `was`, so the draft stands as if on those files.
      const was = edits.reduce<Json>(
        (held, { at, was: seen }) => withValue(held, at, seen) ?? held,
        from,
      );
      setView(next);
      now({
        saved: was as EditorData,
        data: withEditsOver(was as EditorData, was as EditorData, edits) as EditorData,
        newer: next,
      });
      setTrouble({ kind: "moved" });
    } catch (caught) {
      setTrouble({ kind: "failed", why: (caught as Error).message });
    }
  }, [repoId, id, key, adopt, now]);

  const save = useCallback(async () => {
    const { saved, data: sent, saving } = live.current;
    const edits = editsBetween(saved, sent);
    if (saving || edits.length === 0) return;
    now({ saving: true, last: null });
    try {
      const answer = await window.heygm.game.saveEditor({ repoId, id, edits });
      if (answer.saved) {
        // What was changed while it saved stays, unsaved, on top of this save.
        const since = editsBetween(sent, live.current.data);
        const after = editedOf(answer.view);
        const steps = live.current;
        const kept = sameValue(after, sent) ? { undo: steps.undo, redo: steps.redo } : {};
        adopt(answer.view, withEditsOver(sent, after, since) as EditorData);
        now(kept);
        setTrouble(null);
        setSavedOnce(true);
      } else {
        now({ newer: answer.view });
        setTrouble({ kind: "moved" });
      }
    } catch (caught) {
      setTrouble({ kind: "failed", why: (caught as Error).message });
    } finally {
      now({ saving: false });
      keep();
    }
  }, [repoId, id, adopt, now, keep]);

  /** After a helper changed the same thing: the person's changes go over the game's files as they are now. */
  const keepMine = useCallback(() => {
    const { newer, saved, data } = live.current;
    if (!newer) return;
    adopt(newer, withEditsOver(saved, editedOf(newer), editsBetween(saved, data)) as EditorData);
    setTrouble(null);
    void save();
  }, [adopt, save]);

  /** Drops what is unsaved, and shows what the game holds. */
  const discard = useCallback(() => {
    const { newer, saved, data, undo } = live.current;
    setTrouble(null);
    if (newer) adopt(newer);
    // One step, so a discard by mistake can be undone.
    else now({ data: saved, undo: [...undo, data].slice(-STEPS_MAX), redo: [], last: null });
  }, [adopt, now]);

  const together = useRef(false);
  const edit = useCallback(
    (at: string[], value: Json | undefined) => {
      const { data, undo, last } = live.current;
      const next = withValue(data, at, value);
      if (next === null || sameValue(next, data)) return;
      const place = at.join("/");
      const typing = last?.at === place && Date.now() - last.when < ONE_STEP_MS;
      // Edits a part makes in one go, such as a point's x and y, are one step.
      const same = undo.length > 0 && (together.current || typing);
      now({
        data: next as EditorData,
        undo: same ? undo : [...undo, data].slice(-STEPS_MAX),
        redo: [],
        last: { at: place, when: Date.now() },
      });
      together.current = true;
      queueMicrotask(() => {
        together.current = false;
      });
    },
    [now],
  );
  const step = useCallback(
    (from: "undo" | "redo", to: "undo" | "redo") => {
      const data = live.current[from].at(-1);
      if (!data) return;
      now({
        data,
        last: null,
        [from]: live.current[from].slice(0, -1),
        [to]: [...live.current[to], live.current.data],
      });
    },
    [now],
  );

  useEffect(() => {
    void start();
    const again = () => void look();
    window.addEventListener("focus", again);
    window.addEventListener("pagehide", keep);
    const every = setInterval(again, LOOK_MS);
    return () => {
      window.removeEventListener("focus", again);
      window.removeEventListener("pagehide", keep);
      clearInterval(every);
      keep();
    };
  }, [start, look, keep]);

  const { saved, data, undo, redo, saving } = live.current;
  const files = useMemo(() => {
    const { [EDITOR_FILE]: _own, ...rest } = data;
    return rest as EditorData;
  }, [data]);
  return {
    view,
    /** The editor's own file, with the properties the person changed. */
    file: data[EDITOR_FILE],
    data: files,
    trouble,
    saving,
    unsaved: !sameValue(saved, data),
    savedOnce,
    edit,
    save,
    keepMine,
    discard,
    undo: useCallback(() => step("undo", "redo"), [step]),
    redo: useCallback(() => step("redo", "undo"), [step]),
    canUndo: undo.length > 0,
    canRedo: redo.length > 0,
  };
}
