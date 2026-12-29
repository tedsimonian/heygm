import {
  editsBetween,
  isObject,
  type Json,
  namedEdits,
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
/** The steps of the editors the person left, while the window runs. */
const left = new Map<string, Live>();

export type EditorTrouble =
  /** A helper changed the same thing in the game meanwhile; the person picks whose stands. */
  { kind: "moved" } | { kind: "failed"; why: string };

const gameFiles = ({ [EDITOR_FILE]: _own, ...files }: EditorData): EditorData => files;

/** The data at one moment, and how many changes it is away from the game. */
type Step = { data: EditorData; count: number };
type Live = {
  /** What the game's files held when last read. */
  saved: EditorData;
  /** What the person sees: `saved` with their changes. */
  data: EditorData;
  /** How many changes the person made since the last save. */
  count: number;
  undo: Step[];
  redo: Step[];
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
  const live = useRef<Live>({
    saved: {},
    data: {},
    count: 0,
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
    const { saved, data, count } = live.current;
    keepDraft(key, { edits: namedEdits(saved, data), count });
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
      const { edits, count } = draftOf(key);
      live.current.count = count;
      const fits = withEdits(from, edits);
      if (fits) {
        setTrouble(null);
        adopt(next, fits as EditorData);
        const was = left.get(key);
        if (was && sameValue(was.saved, from) && sameValue(was.data, fits))
          now({ undo: was.undo, redo: was.redo });
        return;
      }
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

  /** Whether it is in the game now. */
  const save = useCallback(async (): Promise<boolean> => {
    const { saved, data: sent, saving } = live.current;
    const edits = namedEdits(saved, sent);
    if (saving || edits.length === 0) return false;
    now({ saving: true, last: null });
    try {
      const answer = await window.heygm.game.saveEditor({ repoId, id, edits });
      if (answer.saved) {
        // What was changed while it saved stays, unsaved, on top of this save.
        const since = namedEdits(sent, live.current.data);
        const after = editedOf(answer.view);
        const steps = live.current;
        // Null when a helper changed the same place while it saved: then this save stays what
        // the person last saw, and their next one asks instead of writing over the helper's.
        const fits = withEdits(after, since);
        // A step back from here is one change away from the game again, two steps are two.
        const away = (list: Step[]) =>
          list.map(({ data }, n) => ({ data, count: list.length - n }));
        const kept =
          !fits || sameValue(after, sent) ? { undo: away(steps.undo), redo: away(steps.redo) } : {};
        if (fits) adopt(answer.view, withEditsOver(sent, after, since) as EditorData);
        else {
          setView(answer.view);
          now({ saved: sent, newer: null });
        }
        now({ ...kept, count: since.length > 0 ? 1 : 0 });
        setTrouble(null);
        return true;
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
    return false;
  }, [repoId, id, adopt, now, keep]);

  /** After a helper changed the same thing: the person's changes go over the game's files as they are now. */
  const keepMine = useCallback(async () => {
    const { newer, saved, data } = live.current;
    if (!newer) return false;
    adopt(newer, withEditsOver(saved, editedOf(newer), editsBetween(saved, data)) as EditorData);
    setTrouble(null);
    return save();
  }, [adopt, save]);

  /** Leaves the question open for later: the next Save asks it again. */
  const later = useCallback(() => setTrouble(null), []);

  /** Drops what is unsaved, and shows what the game holds. */
  const discard = useCallback(() => {
    const { newer, saved, data, count, undo } = live.current;
    setTrouble(null);
    // One step, so a discard by mistake can be undone.
    const back = [...undo, { data, count }].slice(-STEPS_MAX);
    if (newer) adopt(newer);
    else now({ data: saved, undo: back, redo: [], last: null });
    now({ count: 0 });
  }, [adopt, now]);

  const together = useRef(false);
  const edit = useCallback(
    (at: string[], value: Json | undefined) => {
      const { data, count, undo, last } = live.current;
      const next = withValue(data, at, value);
      if (next === null || sameValue(next, data)) return;
      const place = at.join("/");
      // Rows added or moved in a hurry are still a step each; nobody types those.
      const rows = Array.isArray(value) && value.some(isObject);
      // A number typed again is still the one change, though a pause makes it a step of its own.
      const again = !rows && last?.at === place;
      const typing = again && Date.now() - last.when < ONE_STEP_MS;
      // Edits a part makes in one go, such as a point's x and y, are one step.
      const same = undo.length > 0 && (together.current || typing);
      now({
        data: next as EditorData,
        count: same || again ? Math.max(1, count) : count + 1,
        undo: same ? undo : [...undo, { data, count }].slice(-STEPS_MAX),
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
      const step = live.current[from].at(-1);
      const { data, count } = live.current;
      if (!step) return;
      now({
        ...step,
        last: null,
        [from]: live.current[from].slice(0, -1),
        [to]: [...live.current[to], { data, count }],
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
      if (read.current) left.set(key, live.current);
    };
  }, [start, look, keep, key]);

  const { saved, data, count, newer, undo, redo, saving } = live.current;
  const files = useMemo(() => gameFiles(data), [data]);
  const before = useMemo(() => gameFiles(saved), [saved]);
  return {
    view,
    /** The editor's own file, with the properties the person changed. */
    file: data[EDITOR_FILE],
    data: files,
    /** The same without the person's changes: what the game holds. */
    saved: before,
    trouble,
    saving,
    /** How many changes are not in the game yet. */
    unsaved: sameValue(saved, data) ? 0 : Math.max(1, count),
    /** What the question is about, while a helper changed the same thing. */
    clash: trouble?.kind === "moved" && newer ? { saved, data, newer: editedOf(newer) } : null,
    again: start,
    later,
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
