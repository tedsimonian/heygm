import type { TaskBoard, TaskView } from "@shared/tasks";
import { useEffect, useMemo, useState } from "react";
import { create } from "zustand";
import type { JobPlace } from "../../character/cartridge/places";
import { useBoardTasks } from "../../character/studio/useStudioBoard";
import { useRailLayout } from "../../plugins/railStore";
import { appReadExecutor } from "../../plugins/reads/appExecutor";
import { focusHoldsBack, useProjectFocus } from "../projectFocus";
import { useShellStore } from "../store";
import { type StudioCards, studioCards } from "./studioCount";

/** The lists a fact opens over the studio. */
export type TrayKind = "need" | "bad" | "finished" | "working";

/** What is open over the studio, and which area All work shows. */
type Studio = { tray: TrayKind | "game" | null; area: JobPlace | null };
export const useStudio = create<Studio>()(() => ({ tray: null, area: null }));

export const openTray = (tray: Studio["tray"]): void => useStudio.setState({ tray });

/** Opens All work, on one area's work or on everything. */
export function openWork(area: JobPlace | null = null): void {
  useStudio.setState({ tray: null, area });
  useShellStore.getState().setView("work");
}

/** The cards behind the facts, in the project the window is on. */
export function useStudioCards(): StudioCards {
  const cards = useShellStore((s) => s.cards);
  const going = useShellStore((s) => s.goingAsideCardIds);
  const newsWaits = useRailLayout().newsAsCards !== true;
  const focus = useProjectFocus();
  // biome-ignore lint/correctness/useExhaustiveDependencies: the focus is what `focusHoldsBack` reads
  return useMemo(
    () =>
      studioCards(
        cards.filter((card) => !focusHoldsBack(card)),
        newsWaits,
      ),
    [cards, going, newsWaits, focus],
  );
}

function useInFocus(tasks: readonly TaskView[]): readonly TaskView[] {
  const { focus } = useProjectFocus();
  return useMemo(
    () => (focus === null ? tasks : tasks.filter((task) => task.projectId === focus)),
    [tasks, focus],
  );
}

/** The live tasks, in the project the window is on. */
export const useStudioTasks = (): readonly TaskView[] => useInFocus(useBoardTasks());

/** Every task of the week, finished ones too, in the project the window is on; null until read. */
export function useWholeBoard(): readonly TaskView[] | null {
  const [tasks, setTasks] = useState<readonly TaskView[] | null>(null);
  useEffect(
    () =>
      appReadExecutor().subscribe(
        "tasks.board",
        {},
        { onValue: (value) => setTasks((value as TaskBoard).tasks), onError: () => {} },
      ),
    [],
  );
  const shown = useInFocus(tasks ?? []);
  return tasks && shown;
}
