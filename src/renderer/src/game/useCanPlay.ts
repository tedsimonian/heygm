import { useEffect, useState } from "react";
import { useShellStore } from "../app/store";
import { isView } from "../devices/viewWords";
import type { PlayWhat } from "./gamePathStore";

/**
 * Whether `openGameToPlay` has something to open, so a Play button stands only
 * where it works. A game opens on the computer HeyGM runs on, so it is false
 * in a window on another one. `news` is anything that changes with the work.
 */
export function useCanPlay({ projectId, taskId }: Partial<PlayWhat>, news: unknown = null) {
  const view = useShellStore((s) => isView(s.thisMac));
  const [can, setCan] = useState(false);
  // biome-ignore lint/correctness/useExhaustiveDependencies: `news` asks again when the work moved on.
  useEffect(() => {
    setCan(false);
    if (!projectId || view) return;
    let live = true;
    void window.heygm.game.playable(projectId, taskId ?? null).then(
      (found) => live && setCan(found),
      () => {},
    );
    return () => {
      live = false;
    };
  }, [projectId, taskId, view, news]);
  return can;
}
