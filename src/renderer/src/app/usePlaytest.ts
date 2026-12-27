import type { PlaytestView } from "@shared/playtest";
import { useEffect, useState } from "react";

/** The playtester as the first mate's computer last said it (docs/playtest.md); null until it answers. */
export function usePlaytest(): [PlaytestView | null, (view: PlaytestView) => void] {
  const [view, setView] = useState<PlaytestView | null>(null);
  useEffect(() => {
    const api = window.heygm.playtest;
    let live = true;
    const stop = api.onChanged(setView);
    void api
      .get()
      .then((first) => live && setView((newer) => newer ?? first))
      // An older first mate has no playtester: nothing shows.
      .catch(() => undefined);
    return () => {
      live = false;
      stop();
    };
  }, []);
  return [view, setView];
}
