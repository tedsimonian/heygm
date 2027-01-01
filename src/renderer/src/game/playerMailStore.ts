import type { PlayerMailSetup, PlayerMailView } from "@shared/game/playerPlaces";
import * as m from "@shared/i18n/messages.generated";
import { useEffect } from "react";
import { create } from "zustand";
import { readGameAgain } from "./gamePathStore";

/** What this window knows of a game's player messages (docs/game-path.md, "Player messages"). */
type MailState = {
  mail: PlayerMailView | null;
  busy: boolean;
  error: string | null;
  /** The setup sheet stands open. */
  setup: boolean;
};

export const usePlayerMail = create<MailState>()(() => ({
  mail: null,
  busy: false,
  error: null,
  setup: false,
}));
const { setState: set, getState: read } = usePlayerMail;

const words = (caught: unknown, fallback: string) =>
  caught instanceof Error && caught.message ? caught.message : fallback;

/** Keeps one game's player messages in view while its page is open. */
export function useMailOf(repoId: string): void {
  useEffect(() => {
    set({ mail: null, error: null, setup: false });
    let here = true;
    const take = (mail: PlayerMailView) => {
      if (!here || mail.repoId !== repoId) return;
      const finished = read().mail?.gathering && !mail.gathering;
      set({ mail });
      // The notes are in the game's own file, which the page reads with the game.
      if (finished) void readGameAgain();
    };
    window.heygm.game.mail(repoId).then(take, (caught: unknown) => {
      if (here) set({ error: words(caught, m.gameMailUnreadable()) });
    });
    const off = window.heygm.game.onMail(take);
    return () => {
      here = false;
      off();
    };
  }, [repoId]);
}

export const openSetup = (setup: boolean): void => set({ setup, error: null });

/** Saves the setup and gathers at once, or stops gathering with null. */
export async function saveMail(repoId: string, setup: PlayerMailSetup | null): Promise<void> {
  if (read().busy) return;
  set({ busy: true, error: null });
  try {
    const mail = await window.heygm.game.saveMail(repoId, setup);
    set({ mail, setup: false });
  } catch (caught) {
    set({ error: words(caught, m.gameSaveFailed()) });
    return;
  } finally {
    set({ busy: false });
  }
  if (setup) await gatherMail(repoId);
}

/** Reads the places now; `answer` is the person's answer to a question one of them asked. */
export async function gatherMail(
  repoId: string,
  answer?: { place: string; state: string; choice: string },
): Promise<void> {
  if (read().busy) return;
  set({ busy: true, error: null });
  try {
    const mail = await window.heygm.game.gatherMail(repoId, answer);
    if (read().mail?.repoId === repoId) set({ mail });
    await readGameAgain();
  } catch (caught) {
    set({ error: words(caught, m.gameMailSortFailed()) });
  } finally {
    set({ busy: false });
  }
}
