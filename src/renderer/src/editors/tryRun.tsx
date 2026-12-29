import type { Json } from "@shared/editors/data";
import type { EditorData } from "@shared/editors/editor";
import { FRAME_BRIDGE_VERSION } from "@shared/plugins/bridge";
import { FRAME_SANDBOX } from "@shared/plugins/containment";
import type { FrameMount } from "@shared/plugins/frameDocument";
import { useCallback, useEffect, useRef, useState } from "react";
import { z } from "zod";

/** How long one run may take before its frame is thrown away, and how long a frame may take to start. */
const RUN_MS = 3_000;
const START_MS = 15_000;

const answerSchema = z.object({
  heygmTry: z.union([z.literal("ready"), z.number()]),
  results: z
    .array(z.object({ value: z.unknown().optional(), problem: z.string().optional() }))
    .optional(),
});
export type TryResult = { value?: unknown; problem?: string | undefined };
export type TryAsk = { many: boolean; numbers: EditorData[]; pick?: Json | undefined };

/**
 * Runs the script behind a Try part (docs/game-editors.md, "Trying a change"),
 * in the frame a card's own script runs in: sandboxed, with no network, at a
 * host and in a process of its own, so one that never ends stops nothing else.
 */
export function useTryRun(code: string | undefined, title: string) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [mount, setMount] = useState<FrameMount | null>(null);
  const [ready, setReady] = useState(false);
  const [stuck, setStuck] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const asked = useRef({ last: 0, waiting: new Map<number, (results: TryResult[]) => void>() });

  // biome-ignore lint/correctness/useExhaustiveDependencies: attempt asks for a fresh frame
  useEffect(() => {
    if (!code) return;
    let mountId: string | null = null;
    let here = true;
    const drop = () => mountId && void window.heygm.plugins.unmountFrame(mountId).catch(() => {});
    const slow = setTimeout(() => setStuck(true), START_MS);
    const heard = ({ source, data }: MessageEvent) => {
      if (!source || source !== frame.current?.contentWindow) return;
      const answer = answerSchema.safeParse(data);
      if (!answer.success) return;
      if (answer.data.heygmTry === "ready") {
        clearTimeout(slow);
        setStuck(false);
        setReady(true);
      } else asked.current.waiting.get(answer.data.heygmTry)?.(answer.data.results ?? []);
    };
    window.addEventListener("message", heard);
    window.heygm.plugins
      .mountFrame({
        kind: "card",
        title,
        theme: "dark",
        style: "",
        template: { html: `<script>${code}</script>` },
      })
      .then((made) => {
        if ("refused" in made) return setStuck(true);
        mountId = made.mountId;
        if (here) setMount(made);
        else drop();
      })
      .catch(() => setStuck(true));
    return () => {
      here = false;
      clearTimeout(slow);
      window.removeEventListener("message", heard);
      drop();
      setMount(null);
      setReady(false);
    };
  }, [code, title, attempt]);

  /** What each set of numbers gives, or null when it took too long. */
  const run = useCallback((ask: TryAsk): Promise<TryResult[] | null> => {
    const { waiting } = asked.current;
    const n = ++asked.current.last;
    return new Promise((done) => {
      const settle = (results: TryResult[] | null) => {
        clearTimeout(timer);
        waiting.delete(n);
        done(results);
      };
      const timer = setTimeout(() => {
        settle(null);
        setAttempt((was) => was + 1);
      }, RUN_MS);
      waiting.set(n, settle);
      frame.current?.contentWindow?.postMessage({ heygmTry: n, ...ask }, "*");
    });
  }, []);

  return {
    ready,
    stuck,
    run,
    view: mount && (
      <iframe
        ref={frame}
        key={mount.mountId}
        title={title}
        src={mount.url}
        sandbox={FRAME_SANDBOX}
        hidden
        onLoad={({ currentTarget }) =>
          currentTarget.contentWindow?.postMessage(
            { fm: FRAME_BRIDGE_VERSION, type: "activate" },
            "*",
          )
        }
      />
    ),
  };
}
