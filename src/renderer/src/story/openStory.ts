import { useShellStore } from "../app/store";

/** The project whose story was open last, kept while the window runs. */
let last: string | null = null;

export const lastStory = (): string | null => last;

export function rememberStory(projectId: string): void {
  last = projectId;
}

/** Opens the Story screen at one project's story. */
export function openStory(projectId: string): void {
  rememberStory(projectId);
  useShellStore.getState().setView("story");
}
