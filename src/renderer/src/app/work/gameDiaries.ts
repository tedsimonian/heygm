import type { GameDiary, GameShot } from "@shared/game/diary";
import type { GameMemory } from "@shared/game/pastChoices";
import { countsAsWorking } from "@shared/nowPanel";
import type { TaskView } from "@shared/tasks";
import { useEffect, useMemo } from "react";
import { create } from "zustand";

/**
 * The pictures of games being built (docs/game-path.md, "The picture diary"):
 * what the core took, and the bytes of each picture once it was shown.
 */
type Diaries = {
  all: readonly GameDiary[];
  pictures: Readonly<Record<string, string>>;
  /** What the person said to new pictures: null before they were asked, undefined until it is read. */
  wanted: boolean | null | undefined;
  /** The person hid the corner card; its fact above the message box brings it back. */
  hidden: boolean;
};
const useDiaries = create<Diaries>()(() => ({
  all: [],
  pictures: {},
  wanted: undefined,
  hidden: false,
}));

const keyOf = (taskId: string, id: number) => `${taskId}/${id}`;

function take(all: readonly GameDiary[]): void {
  const kept = new Set(
    all.flatMap(({ taskId, shots }) => shots.map(({ id }) => keyOf(taskId, id))),
  );
  const { pictures } = useDiaries.getState();
  useDiaries.setState({
    all,
    pictures: Object.fromEntries(Object.entries(pictures).filter(([key]) => kept.has(key))),
  });
}

let listening = false;
function listen(): void {
  if (listening) return;
  listening = true;
  let pushed = false;
  let heard = false;
  const answer = ({ pictures }: GameMemory) => useDiaries.setState({ wanted: pictures ?? null });
  window.heygm.game.onMemory((memory) => {
    heard = true;
    answer(memory);
  });
  window.heygm.game.memory().then(
    (memory) => heard || answer(memory),
    () => {},
  );
  window.heygm.game.onDiaries((all) => {
    pushed = true;
    take(all);
  });
  // An older home keeps no diaries.
  window.heygm.game.diaries().then(
    (all) => pushed || take(all),
    () => {},
  );
}

/** What the person said to new pictures; undefined until it is read. */
export function usePicturesWanted(): boolean | null | undefined {
  useEffect(listen, []);
  return useDiaries((s) => s.wanted);
}

/** The one writer of that answer, for the question, each switch and Settings. */
export async function wantPictures(wanted: boolean): Promise<void> {
  const { pictures = null } = await window.heygm.game.remember({ pictures: wanted });
  useDiaries.setState({ wanted: pictures, hidden: false });
}

export const useCornerHidden = (): boolean => useDiaries((s) => s.hidden);
export const hideCorner = (hidden: boolean): void => useDiaries.setState({ hidden });

export type ShownDiary = GameDiary & { task: TaskView; newest: GameShot | null };

/** The game being built that the facts line shows: the one with the newest picture. */
export function useShownDiary(tasks: readonly TaskView[]): ShownDiary | null {
  useEffect(listen, []);
  const all = useDiaries((s) => s.all);
  return useMemo(() => {
    const shown = all.flatMap((diary): ShownDiary[] => {
      const task = tasks.find(({ id }) => id === diary.taskId);
      const newest = diary.shots.at(-1) ?? null;
      // Before its first picture a game is only being built while someone works on it.
      return task && (newest || countsAsWorking(task)) ? [{ ...diary, task, newest }] : [];
    });
    return shown.toSorted((a, b) => (b.newest?.at ?? 0) - (a.newest?.at ?? 0))[0] ?? null;
  }, [all, tasks]);
}

/** A picture as an image's address; null until it is read. */
export function useShot(taskId: string, id: number | undefined): string | null {
  const key = id === undefined ? "" : keyOf(taskId, id);
  const data = useDiaries((s) => s.pictures[key]);
  useEffect(() => {
    if (id === undefined || data !== undefined) return;
    void window.heygm.game.diaryPicture(taskId, id).then(
      (read) =>
        read &&
        useDiaries.setState(({ pictures }) => ({
          pictures: { ...pictures, [key]: `data:image/png;base64,${read}` },
        })),
      () => {},
    );
  }, [taskId, id, key, data]);
  return data ?? null;
}

/** Which minute of the work a picture is from, counting the first as 1. */
export const minuteOf = ({ since }: Pick<GameDiary, "since">, { at }: GameShot): number =>
  Math.max(1, Math.ceil((at - since) / 60_000));
