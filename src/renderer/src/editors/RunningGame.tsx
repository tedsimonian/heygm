import { type Json, sameValue } from "@shared/editors/data";
import type { EditorData } from "@shared/editors/editor";
import { type GameRun, gameRunSaysSchema } from "@shared/editors/gamePage";
import * as m from "@shared/i18n/messages.generated";
import { FRAME_ALLOW } from "@shared/plugins/containment";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { Button } from "../design";
import { STAGE_HEIGHT } from "../design/game/Showcase";

/** A game that has not drawn by then does not run here. */
const DRAWS_WITHIN_MS = 20_000;
/** A game made for a whole window gets at least this width, drawn smaller where there is less. */
const GAME_WIDTH = 960;
export type RunningGameProps = {
  repoId: string;
  /** The editor's id. */
  id: string;
  /** The numbers on the screen. */
  data: EditorData;
  /** The big picture the game stands in for. */
  picture: ReactNode;
};

/**
 * The person's own game in the picture's place, with the numbers on the screen
 * in it (docs/game-editors.md, "The running game"). It starts again only on a
 * press, never under the hands of someone playing.
 */
export function RunningGame({ repoId, id, data, picture }: RunningGameProps) {
  const [turn, setTurn] = useState(0);
  const [run, setRun] = useState<(GameRun & { data: EditorData }) | null>(null);
  const [state, setState] = useState<"starting" | "drew" | "broke">("starting");
  const frame = useRef<HTMLIFrameElement>(null);
  const numbers = useRef(data);
  numbers.current = data;
  // biome-ignore lint/correctness/useExhaustiveDependencies: `turn` starts it again with the numbers of that moment
  useEffect(() => {
    let here = true;
    let opened: string | null = null;
    const close = (run: string) => void window.heygm.game.closeRun(run).catch(() => {});
    const held = numbers.current;
    setState("starting");
    window.heygm.game.runInEditor({ repoId, id, data: held as Record<string, Json> }).then(
      (run) => {
        if (run) opened = run.id;
        if (!here) return run && close(run.id);
        if (run) setRun({ ...run, data: held });
        else setState("broke");
      },
      () => here && setState("broke"),
    );
    const late = setTimeout(
      () => setState((now) => (now === "starting" ? "broke" : now)),
      DRAWS_WITHIN_MS,
    );
    const heard = (event: MessageEvent) => {
      if (!frame.current || event.source !== frame.current.contentWindow) return;
      const says = gameRunSaysSchema.safeParse(event.data);
      if (says.success) setState((now) => (now === "starting" ? says.data.heygmGame : now));
    };
    window.addEventListener("message", heard);
    return () => {
      here = false;
      clearTimeout(late);
      window.removeEventListener("message", heard);
      setRun(null);
      if (opened) close(opened);
    };
  }, [repoId, id, turn]);

  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: GAME_WIDTH, height: 540 });
  const playing = state !== "broke";
  useEffect(() => {
    const element = box.current;
    if (!playing || !element) return;
    const watch = new ResizeObserver(() => {
      if (element.clientWidth > 0)
        setSize({ width: element.clientWidth, height: element.clientHeight });
    });
    watch.observe(element);
    return () => watch.disconnect();
  }, [playing]);
  const again = run && !sameValue(run.data as Json, data as Json) && (
    <Button size="sm" onClick={() => setTurn((n) => n + 1)}>
      {m.editorRunChanged()}
    </Button>
  );
  if (!playing)
    return (
      <div data-game-run={state}>
        {picture}
        <div>
          <span role="status">{m.editorRunFailed()}</span>
          {again}
        </div>
      </div>
    );
  const smaller = Math.min(1, size.width / GAME_WIDTH);
  return (
    <div ref={box} data-game-run={state} style={{ height: STAGE_HEIGHT }}>
      {run && (
        <iframe
          // A new address is a new game, never a page to go back to.
          key={run.id}
          ref={frame}
          title={m.editorViewGame()}
          src={run.url}
          sandbox="allow-scripts allow-same-origin allow-pointer-lock"
          allow={FRAME_ALLOW}
          style={{
            width: size.width / smaller,
            height: size.height / smaller,
            transform: `scale(${smaller})`,
          }}
        />
      )}
      {state === "starting" && <p role="status">{m.editorRunStarting()}</p>}
      {again && <div>{again}</div>}
    </div>
  );
}
