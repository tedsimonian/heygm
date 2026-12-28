import * as m from "@shared/i18n/messages.generated";
import { useEffect, useRef, useState } from "react";
import { CLOSEST } from "../crew/crewCanvas";
import {
  takeCharacterEmote,
  takeCharacterMove,
  takeCharacterNotice,
  takeStageClearedFidget,
} from "../emoteSignal";
import { heldFace } from "../heldFace";
import { FirstmateMachine, type MachineSnapshot } from "../machine";
import { figuresGiveBack, releaseCanvas, useAnimationLoop } from "../motion";
import { onPixelRatioChange } from "../pixelRatio";
import { prefersReducedMotion } from "../reducedMotion";
import { onCharacterRequest } from "../requests";
import { stageClock, stageNow } from "../stageClock";
import { picture, ready, usePictures } from "./art";
import "./cartridge.css";
import type { GmFace } from "@shared/gmFace";
import { drawConsole, MAX_STARS } from "./figures";
import { CONSOLE } from "./places";
import { type CartridgeTable, CONSOLE_SEEN } from "./table";

// The GM on the home stage: a handheld console whose screen is its face. The
// machine (../machine.ts) decides what it shows. The console itself moves only when a cartridge leaves it or comes back.

const WIDTH = Math.round(4.8 * CONSOLE.size * CONSOLE_SEEN.unit);
const HEIGHT = Math.round(3 * CONSOLE.size * CONSOLE_SEEN.unit);
const PRESS_MS = 260;

export type CartridgeGmProps = {
  table: CartridgeTable;
  /** Nobody is out and the stage greets: the console stands in the middle. */
  alone: boolean;
  /** A cartridge has popped out to ask the person something. */
  asked: boolean;
  /** Attention is on the GM: voice recording or text in the input. */
  listening: boolean;
  /** The GM's own turn is running. */
  busy: boolean;
  /** The GM is shortening its conversation. */
  folding: boolean;
  /** Cards cover the stage. */
  hidden: boolean;
  /** Monotonic counter; each increment is a submitted turn. */
  submitSignal: number;
  /** Whether the view stands closer than full size. */
  near: boolean;
};

export function faceOf(snap: Pick<MachineSnapshot, "state" | "folding">, asked: boolean): GmFace {
  switch (snap.state) {
    case "listening":
      return "listen";
    case "working":
      return snap.folding ? "think" : "work";
    case "greet":
    case "aww":
      return "hello";
    case "celebrate":
      return "star";
    case "ponder":
      return "think";
    case "confused":
      return "oops";
    case "nod":
    case "salute":
    case "tick":
      return "yes";
    case "tuck":
    case "fidget":
      return "wink";
    case "idle":
      return asked ? "ask" : "rest";
  }
}

export function CartridgeGm({
  table,
  alone,
  asked,
  listening,
  busy,
  folding,
  hidden,
  submitSignal,
  near,
}: CartridgeGmProps) {
  const ref = useRef<HTMLCanvasElement>(null);
  const inputs = useRef({ listening, busy, folding, hidden, asked });
  inputs.current = { listening, busy, folding, hidden, asked };
  const pictures = usePictures();
  const [ratio, setRatio] = useState(window.devicePixelRatio);
  const submit = useRef(submitSignal);
  submit.current = submitSignal;
  const lastSubmit = useRef(submitSignal);
  const machineRef = useRef<FirstmateMachine | null>(null);
  const pressedAt = useRef(Number.NEGATIVE_INFINITY);
  const look = useRef(0);
  const nextChange = useRef(0);

  const step = useAnimationLoop(
    (real, paint) => {
      window.clearTimeout(nextChange.current);
      const canvas = ref.current;
      if (!canvas) return;
      const now = stageClock.advance(real);
      const still = prefersReducedMotion();
      if (!machineRef.current) {
        machineRef.current = new FirstmateMachine(now);
        machineRef.current.requestEmote("greet", now);
      }
      const machine = machineRef.current;
      if (submit.current !== lastSubmit.current) {
        lastSubmit.current = submit.current;
        machine.noteSubmit(now);
      }
      machine.setInputs(inputs.current, now);
      for (let e = takeCharacterEmote(); e; e = takeCharacterEmote()) machine.requestEmote(e, now);
      if (takeStageClearedFidget() && !still) machine.stageCleared(now);
      // A cartridge leaves, one comes back or a message lands: the console gives a little.
      const touched = [takeCharacterNotice(), takeCharacterMove()];
      if (touched.some(Boolean)) pressedAt.current = now;
      const snap = machine.update(now);
      // A still picture cannot play a passing face, so it shows and says what is going on.
      const at = inputs.current;
      const steady = at.listening ? "listening" : at.busy ? "working" : "idle";
      const label = m.crewFirstmateLabel({ state: still ? steady : snap.state });
      if (canvas.getAttribute("aria-label") !== label) canvas.setAttribute("aria-label", label);
      if (!paint) {
        const due = machine.nextChangeAt();
        if (due !== null) nextChange.current = window.setTimeout(step, Math.max(0, due - now) + 1);
        if (figuresGiveBack(true)) {
          releaseCanvas(canvas);
          return;
        }
      }
      const held = heldFace();
      const face =
        held?.face ?? faceOf(still ? { state: steady, folding: at.folding } : snap, at.asked);
      const press = still ? 1 : (now - pressedAt.current) / PRESS_MS;
      draw(canvas, face, {
        // A held mouth stands at its own dot: the pixels light seven of them a second.
        t: held?.dots === undefined ? now / 1000 : (held.dots + 0.5) / 7,
        look: still ? 0 : look.current,
        press: press < 1 ? Math.sin(press * Math.PI) * 4 : 0,
        stars: Math.min(MAX_STARS, table.stars),
        still: still && held?.dots === undefined,
        near,
      });
    },
    `${near}:${listening}:${busy}:${folding}:${asked}:${pictures}:${ratio}`,
    { followsCards: true },
  );

  // While the loop is stopped, each input and each request steps it once.
  // biome-ignore lint/correctness/useExhaustiveDependencies: each listed prop is a step's input
  useEffect(step, [step, listening, busy, folding, hidden, submitSignal]);
  useEffect(() => {
    const offs = [
      onCharacterRequest(step),
      onPixelRatioChange(() => setRatio(window.devicePixelRatio)),
    ];
    return () => {
      for (const off of offs) off();
      window.clearTimeout(nextChange.current);
    };
  }, [step]);

  // The eyes turn to the side the pointer is on.
  useEffect(() => {
    const onMove = (event: PointerEvent) => {
      const box = ref.current?.getBoundingClientRect();
      if (!box?.width) return;
      const away = (event.clientX - (box.left + box.width / 2)) / box.width;
      look.current = Math.max(-2, Math.min(2, Math.round(away * 1.5)));
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => window.removeEventListener("pointermove", onMove);
  }, []);

  return (
    <canvas
      ref={ref}
      role="img"
      className="fm-cartridge-gm"
      data-alone={alone}
      aria-label={m.crewFirstmateLabel({ state: "idle" })}
      onPointerDown={() => machineRef.current?.tap(stageNow())}
      style={{
        left: -WIDTH / 2,
        top: -HEIGHT / 2,
        width: WIDTH,
        height: HEIGHT,
      }}
    />
  );
}

function draw(
  canvas: HTMLCanvasElement,
  face: GmFace,
  on: { t: number; look: number; press: number; stars: number; still: boolean; near: boolean },
): void {
  const own = window.devicePixelRatio || 1;
  // Seen closer than full size, the console is drawn finer (../crew/crewCanvas.ts).
  const ratio = on.near ? Math.max(CLOSEST, own) : own;
  const width = Math.round(WIDTH * ratio);
  const height = Math.round(HEIGHT * ratio);
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  if (canvas.dataset.face !== face) canvas.dataset.face = face;
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  ctx.clearRect(0, 0, WIDTH, HEIGHT);
  const art = picture("console-gm").image;
  if (!ready(art)) return;
  ctx.translate(0, on.press);
  drawConsole(ctx, art, WIDTH, { face, ...on });
}
