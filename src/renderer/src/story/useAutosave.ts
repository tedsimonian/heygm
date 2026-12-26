import { useCallback, useEffect, useRef, useState } from "react";

/** How long typing rests before it is saved. */
const REST_MS = 600;

type Saved = { saved: true; revision: number } | { saved: false };

/**
 * A value typed here and saved as typing rests, each save naming the
 * revision it was made from. What the home changed meanwhile is adopted
 * while nothing here waits to be saved; otherwise `moved` says so and the
 * person chooses. `epoch` rises with each adoption, to redraw a field that
 * keeps its own text.
 */
export function useAutosave<T>(
  kept: { value: T; revision: number },
  save: (value: T, revision: number) => Promise<Saved>,
) {
  const [value, setValue] = useState(kept.value);
  const [epoch, setEpoch] = useState(0);
  const [trouble, setTrouble] = useState<"moved" | "failed" | null>(null);
  const live = useRef({ value: kept.value, revision: kept.revision, dirty: false, kept, save });
  live.current.kept = kept;
  live.current.save = save;
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const saving = useRef<Promise<number | null>>(Promise.resolve(kept.revision));

  const adopt = useCallback(() => {
    const { kept: now } = live.current;
    live.current = { ...live.current, value: now.value, revision: now.revision, dirty: false };
    setValue(now.value);
    setEpoch((n) => n + 1);
    setTrouble(null);
  }, []);

  /** Saves what waits, one save after another: the revision now kept, or null when it did not land. */
  const flush = useCallback((): Promise<number | null> => {
    clearTimeout(timer.current);
    saving.current = saving.current.then(async () => {
      const held = live.current;
      if (!held.dirty) return held.revision;
      held.dirty = false;
      const sent = held.value;
      const answer = await held.save(sent, held.revision).catch(() => null);
      if (answer?.saved) {
        live.current.revision = answer.revision;
        setTrouble(null);
        return answer.revision;
      }
      live.current.dirty = true;
      setTrouble(answer ? "moved" : "failed");
      return null;
    });
    return saving.current;
  }, []);

  const change = useCallback(
    (next: T) => {
      live.current.value = next;
      live.current.dirty = true;
      setValue(next);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => void flush(), REST_MS);
    },
    [flush],
  );

  /** Saves over the version another window made. */
  const keepMine = useCallback(() => {
    live.current.revision = live.current.kept.revision;
    return flush();
  }, [flush]);

  useEffect(() => {
    const held = live.current;
    if (kept.revision <= held.revision || held.dirty) return;
    // The home's word of this window's own save: redrawing would take the cursor from the field.
    if (JSON.stringify(held.kept.value) === JSON.stringify(held.value))
      held.revision = kept.revision;
    else adopt();
  }, [kept.revision, adopt]);
  useEffect(() => () => void flush(), [flush]);

  return { value, epoch, trouble, change, flush, adopt, keepMine };
}
