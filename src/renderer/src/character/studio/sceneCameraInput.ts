import { prefersReducedMotion } from "../reducedMotion";
import {
  atRest,
  boundCamera,
  type Camera,
  type CameraFrame,
  type Point,
  roomCenter,
  zoomCamera,
} from "./sceneCamera";

type CameraInput = {
  stage: (target: EventTarget | null) => target is Element;
  /** Whether a key pressed here is the view's. */
  keyed: (target: EventTarget | null) => boolean;
  frame: () => CameraFrame | null;
  current: (frame: CameraFrame) => Camera;
  change: (camera: Camera | null) => void;
  invalidate: () => void;
};

/** What moves the view besides the pointer: its buttons, and keys pressed on them. */
export type SceneCamera = {
  pan: (x: number, y: number) => void;
  /** One step in, or out. */
  zoom: (way: 1 | -1) => void;
  reset: () => void;
};

/** A step of the wheel, a key or a button glides there over about this many ms. */
const GLIDE_MS = 180;
/** What one press of a key or a button zooms, and a double click. */
const STEP = 1.4;
/** A wheel's step is at least this many px; a trackpad's pinch comes in smaller ones. */
const NOTCH = 40;
/** How much one px of the wheel zooms: a mouse's step of 100 px comes about a sixth closer. */
const WHEEL = 0.0015;

export function followSceneCamera(input: CameraInput): SceneCamera & { stop: () => void } {
  const scope = new AbortController();
  const { signal } = scope;
  let press: { id: number; x: number; y: number; moved: boolean } | null = null;
  let dragged = false;
  const root = document.documentElement;
  const update = (action: (frame: CameraFrame, current: Camera) => Camera) => {
    const frame = input.frame();
    if (!frame) return false;
    const current = input.current(frame);
    const next = action(frame, current);
    if (next.x === current.x && next.y === current.y && next.scale === current.scale) return false;
    input.change(atRest(frame, next) ? null : next);
    return true;
  };
  // The view on its way: the scale it goes to, and the point that holds still.
  let glide: { scale: number; at: Point; home: boolean; raf: number; last: number } | null = null;
  const halt = () => {
    if (glide) cancelAnimationFrame(glide.raf);
    glide = null;
  };
  const tick = (now: number) => {
    if (!glide) return;
    const { scale, at, home, last } = glide;
    glide.last = now;
    // The same way in the same time at any frame rate. A frame's own time can be
    // older than the press that started the glide, which must not send it backwards.
    const passed = Math.max(0, Math.min(64, now - last));
    const part = 1 - Math.exp((-4 * passed) / GLIDE_MS);
    let there = false;
    update((frame, camera) => {
      const next = camera.scale * (scale / camera.scale) ** part;
      there = Math.abs(next / scale - 1) < 0.004;
      if (!home) return zoomCamera(frame, camera, there ? scale : next, at);
      const { rest } = frame;
      there &&= Math.hypot(camera.x - rest.x, camera.y - rest.y) < 1;
      return there
        ? rest
        : {
            scale: next,
            x: camera.x + (rest.x - camera.x) * part,
            y: camera.y + (rest.y - camera.y) * part,
          };
    });
    if (there) halt();
    else glide.raf = requestAnimationFrame(tick);
  };
  const glideTo = (scale: number, at: Point, home = false) => {
    halt();
    glide = { scale, at, home, raf: requestAnimationFrame(tick), last: performance.now() };
  };
  const pan = (x: number, y: number) => {
    halt();
    return update((frame, camera) =>
      boundCamera(frame, { ...camera, x: camera.x + x, y: camera.y + y }),
    );
  };
  const zoom = (factor: number, at?: Point) => {
    halt();
    update((frame, camera) =>
      zoomCamera(frame, camera, camera.scale * factor, at ?? roomCenter(frame.room)),
    );
  };
  /** A whole step: steps that come while the view still glides add up. */
  const zoomStep = (factor: number, at?: Point) => {
    const frame = input.frame();
    if (!frame) return;
    if (prefersReducedMotion()) {
      zoom(factor, at);
      return;
    }
    const from = glide && !glide.home ? glide.scale : input.current(frame).scale;
    const scale = Math.max(frame.rest.scale, Math.min(frame.closest, from * factor));
    glideTo(scale, at ?? roomCenter(frame.room));
  };
  const reset = () => {
    const frame = input.frame();
    if (!frame || prefersReducedMotion()) {
      halt();
      input.change(null);
    } else glideTo(frame.rest.scale, frame.rest, true);
  };
  const end = () => {
    press = null;
    delete root.dataset.studioDragging;
  };
  window.addEventListener(
    "wheel",
    (e) => {
      if (!input.stage(e.target)) return;
      const pixels =
        e.deltaMode === WheelEvent.DOM_DELTA_LINE
          ? 16
          : e.deltaMode === WheelEvent.DOM_DELTA_PAGE
            ? window.innerHeight
            : 1;
      const at = { x: e.clientX, y: e.clientY };
      const down = e.deltaY * pixels;
      e.preventDefault();
      if (e.shiftKey && e.deltaX === 0) pan(-down, 0);
      else if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) pan(-e.deltaX * pixels, 0);
      else if (Math.abs(down) >= NOTCH) zoomStep(Math.exp(-down * WHEEL), at);
      // A pinch arrives as small steps with Ctrl held, and follows the fingers.
      else zoom(Math.exp(-down * (e.ctrlKey ? 0.01 : WHEEL)), at);
    },
    { signal, passive: false, capture: true },
  );
  window.addEventListener(
    "pointerdown",
    (e) => {
      if (e.button !== 0 || !e.isPrimary) return;
      dragged = false;
      if (input.stage(e.target))
        press = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false };
      if (press) halt();
    },
    { signal, capture: true },
  );
  window.addEventListener(
    "pointermove",
    (e) => {
      if (!press || press.id !== e.pointerId) return;
      if (e.buttons !== 1) {
        end();
        return;
      }
      const dx = e.clientX - press.x;
      const dy = e.clientY - press.y;
      if (!press.moved && Math.hypot(dx, dy) < 4) return;
      press = { id: press.id, x: e.clientX, y: e.clientY, moved: true };
      dragged = true;
      root.dataset.studioDragging = "";
      pan(dx, dy);
    },
    { signal, capture: true },
  );
  window.addEventListener("pointerup", end, { signal, capture: true });
  window.addEventListener("pointercancel", end, { signal, capture: true });
  window.addEventListener("blur", end, { signal });
  window.addEventListener(
    "click",
    (e) => {
      if (!dragged || e.detail === 0) return;
      dragged = false;
      e.preventDefault();
      e.stopImmediatePropagation();
    },
    { signal, capture: true },
  );
  window.addEventListener(
    "dblclick",
    (e) => {
      if (input.stage(e.target)) zoomStep(STEP, { x: e.clientX, y: e.clientY });
    },
    { signal, capture: true },
  );
  window.addEventListener(
    "keydown",
    (e) => {
      if (!input.keyed(e.target) || e.ctrlKey || e.altKey || e.metaKey) return;
      switch (e.key) {
        case "ArrowLeft":
          pan(44, 0);
          break;
        case "ArrowRight":
          pan(-44, 0);
          break;
        case "ArrowUp":
          pan(0, 44);
          break;
        case "ArrowDown":
          pan(0, -44);
          break;
        case "+":
        case "=":
          zoomStep(STEP);
          break;
        case "-":
          zoomStep(1 / STEP);
          break;
        case "0":
          reset();
          break;
        default:
          return;
      }
      e.preventDefault();
      e.stopImmediatePropagation();
    },
    { signal, capture: true },
  );
  // Outside the window the system draws the pointer, so the closed hand goes
  // with it; a press still held when it comes back marks it again on its next
  // move, and one let go outside ends on that move.
  document.addEventListener("pointerleave", () => delete root.dataset.studioDragging, { signal });
  const invalidate = () => input.invalidate();
  window.addEventListener("resize", invalidate, { signal });
  return {
    pan,
    zoom: (way) => zoomStep(STEP ** way),
    reset,
    stop: () => {
      halt();
      end();
      scope.abort();
    },
  };
}

export function followSceneBrowsing(input: {
  interactive: () => boolean;
  wrap: () => HTMLElement | null;
  reveal: (target: HTMLElement) => void;
}): () => void {
  const stopBrowsing = () => delete document.documentElement.dataset.studioBrowsing;
  const browse = () => {
    if (!input.interactive()) return;
    document.documentElement.dataset.studioBrowsing = "";
    input.wrap()?.focus({ preventScroll: true });
  };
  const onBrowseFocus = (e: FocusEvent) => {
    if (!document.documentElement.hasAttribute("data-studio-browsing")) return;
    const target = e.target;
    if (!(target instanceof HTMLElement) || !input.wrap()?.contains(target)) stopBrowsing();
    else if (target !== input.wrap()) input.reveal(target);
  };
  const browseKey = (e: KeyboardEvent) => {
    if (!document.documentElement.hasAttribute("data-studio-browsing")) return;
    if (e.key === "Escape") {
      stopBrowsing();
      return;
    }
    if (e.key === "Tab" && !e.ctrlKey && !e.metaKey && !e.altKey) {
      const targets = [
        ...(input
          .wrap()
          ?.querySelectorAll<HTMLElement>("[data-studio-model-name], [data-studio-place]") ?? []),
      ].filter((target) => target.tabIndex >= 0 && target.getClientRects().length > 0);
      const index = targets.indexOf(document.activeElement as HTMLElement);
      const next =
        index < 0
          ? e.shiftKey
            ? targets.length - 1
            : 0
          : (index + (e.shiftKey ? -1 : 1) + targets.length) % targets.length;
      targets[next]?.focus({ preventScroll: true });
    } else return;
    e.preventDefault();
    e.stopImmediatePropagation();
  };
  window.addEventListener("gm:browse-studio", browse);
  window.addEventListener("focusin", onBrowseFocus);
  window.addEventListener("keydown", browseKey, true);
  window.addEventListener("blur", stopBrowsing);
  return () => {
    stopBrowsing();
    window.removeEventListener("gm:browse-studio", browse);
    window.removeEventListener("focusin", onBrowseFocus);
    window.removeEventListener("keydown", browseKey, true);
    window.removeEventListener("blur", stopBrowsing);
  };
}
