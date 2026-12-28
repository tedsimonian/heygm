import { create } from "zustand";

/**
 * Whether Advanced information stands beside the cards, and beside the jobs
 * (docs/advanced-information.md): two choices, so someone who studies a job
 * keeps short cards. Each is closed for a new person, then as this window
 * last left it.
 */
export type AdvancedPlace = "card" | "job";
const KEYS: Record<AdvancedPlace, string> = {
  card: "heygm.advancedOpen.card",
  job: "heygm.advancedOpen.job",
};

function kept(place: AdvancedPlace): boolean {
  try {
    return globalThis.localStorage?.getItem(KEYS[place]) === "1";
  } catch {
    return false;
  }
}

/** The choices made since the window opened, and the tab last read, which the next card or job starts on. */
const useChosen = create<Partial<Record<AdvancedPlace, boolean>> & { tab?: string }>()(() => ({}));

export const useAdvancedTab = (): string | undefined => useChosen((chosen) => chosen.tab);

export function chooseAdvancedTab(tab: string): void {
  useChosen.setState({ tab });
}

export function useAdvancedOpen(place: AdvancedPlace): boolean {
  return useChosen((chosen) => chosen[place]) ?? kept(place);
}

export function setAdvancedOpen(place: AdvancedPlace, open: boolean): void {
  useChosen.setState({ [place]: open });
  try {
    globalThis.localStorage?.setItem(KEYS[place], open ? "1" : "0");
  } catch {
    // A window that keeps nothing still opens and closes it.
  }
}
