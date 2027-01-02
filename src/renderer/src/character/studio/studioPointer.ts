import type { RefObject } from "react";
import { studioHit } from "./hover";
import { boundCamera, type Camera, type CameraFrame } from "./sceneCamera";
import { followSceneBrowsing, followSceneCamera, type SceneCamera } from "./sceneCameraInput";
import type { StageFrame } from "./stageFrame";

// The pointer over the studio (./StudioStage.tsx): which helper
// it rests on, the press that opens one, and the camera's drags and keys. The
// studio canvases ignore the pointer, so pointing is a hit test (./hover.ts)
// against the painted frames, run on pointer movement only: a helper
// drifting under a still pointer triggers nothing. A click on the helper
// being read opens its task.

/** The class a helper's name button takes while it stands in for its glyph. */
export const GLYPH_TARGET_CLASS = "gm-computer-studio-target";
/** The number on an area with more helpers than it shows (./StudioPlaces.tsx). */
const PILE = "[data-studio-pile]";
/** What Tab stops at on the table. */
const REACHED = "[data-studio-model-name], [data-studio-place]";
const targetId = (target: Element | null) => target?.getAttribute("data-studio-model-name") ?? null;

/** The painted stage a pointer is read against, and what its rest and its press change. */
export type StudioPointer = {
  /** Whether the pointer is over the stage rather than over something in front of it. */
  onStage: (target: EventTarget | null) => target is Element;
  wrapRef: RefObject<HTMLDivElement | null>;
  /** The open summary, which counts as the stage but not as the bare stage. */
  layerRef: RefObject<HTMLDivElement | null>;
  interactiveRef: RefObject<boolean>;
  /** The last painted frame and its fit, for the hit tests. */
  viewRef: RefObject<{ frame: StageFrame; scale: number } | null>;
  cameraFrame: RefObject<CameraFrame | null>;
  camera: RefObject<Camera | null>;
  /** Set here, for the view's own buttons (./StudioView.tsx). */
  sceneRef: RefObject<SceneCamera | null>;
  paintedCenter: RefObject<{ x: number; y: number } | null>;
  chooseCamera: (next: Camera | null, frame?: CameraFrame | null) => void;
  /** The pointer, in px from the formation's centre, while it is on the stage. */
  pointerRef: RefObject<{ x: number; y: number; movedAt: number } | null>;
  /** A helper dismissed with Esc stays closed until the pointer leaves it. */
  dismissedRef: RefObject<string | null>;
  hoveredRef: RefObject<string | null>;
  setHovered: (id: string | null) => void;
  nameRefs: RefObject<Map<string, HTMLButtonElement>>;
  onOpenRef: RefObject<((taskId: string) => void) | undefined>;
};

/** Follows the pointer, and the keyboard's browsing, over the painted studio until the returned stop runs. */
export function followStudioPointer({
  onStage,
  wrapRef,
  layerRef,
  interactiveRef,
  viewRef,
  cameraFrame,
  camera,
  sceneRef,
  paintedCenter,
  chooseCamera,
  pointerRef,
  dismissedRef,
  hoveredRef,
  setHovered,
  nameRefs,
  onOpenRef,
}: StudioPointer): () => void {
  // The formation's box is re-measured on layout changes and at most every
  // quarter second of movement, so a sweep never forces a layout per event;
  // while the scene glides it is measured on every move.
  let rect: DOMRect | null = null;
  let measuredAt = 0;
  let gliding = false;
  const invalidate = () => {
    rect = null;
  };
  const leave = () => {
    pointerRef.current = null;
    dismissedRef.current = null;
    setHovered(null);
  };
  const onBareStage = (target: EventTarget | null): target is Element =>
    onStage(target) &&
    !layerRef.current?.contains(target) &&
    !target.closest(".gm-row-summary-layer, .gm-studio-summary-layer");
  const view = followSceneCamera({
    stage: onBareStage,
    keyed: (target) =>
      document.documentElement.hasAttribute("data-studio-browsing") ||
      (target instanceof Element && target.closest("[data-studio-view]") !== null),
    frame: () => cameraFrame.current,
    current: (frame) => camera.current ?? frame.rest,
    change: (next) => {
      chooseCamera(next);
      invalidate();
      leave();
    },
    invalidate,
  });
  sceneRef.current = view;
  const focusTarget = (target: HTMLElement) => {
    const frame = cameraFrame.current;
    if (!frame) return;
    const box = target.getBoundingClientRect();
    const room = frame.room;
    const dx =
      box.left < room.left
        ? room.left - box.left
        : box.right > room.right
          ? room.right - box.right
          : 0;
    const dy =
      box.top < room.top
        ? room.top - box.top
        : box.bottom > room.bottom
          ? room.bottom - box.bottom
          : 0;
    if (dx || dy) {
      const current = camera.current ?? frame.rest;
      chooseCamera(boundCamera(frame, { ...current, x: current.x + dx, y: current.y + dy }), frame);
      invalidate();
    }
  };
  const stopBrowsing = followSceneBrowsing({
    interactive: () => interactiveRef.current,
    wrap: () => wrapRef.current,
    reveal: focusTarget,
  });
  const onMove = (e: PointerEvent) => {
    const wrap = wrapRef.current;
    if (!wrap || !onStage(e.target)) {
      leave();
      return;
    }
    const real = performance.now();
    if (!rect || gliding || real - measuredAt > 250) {
      rect = wrap.getBoundingClientRect();
      measuredAt = real;
    }
    const center = camera.current ? paintedCenter.current : null;
    const x = e.clientX - (center?.x ?? rect.left + rect.width / 2);
    const y = e.clientY - (center?.y ?? rect.top + rect.height / 2);
    pointerRef.current = { x, y, movedAt: real };
    const view = viewRef.current;
    // A name is part of its helper: pointing at it points at the helper.
    // A glyph target is only the keyboard's way to a helper: it keeps at
    // least 24 px where a crowded case holds studio closer than that, so
    // the pointer takes the nearest painted helper under it instead.
    const named = e.target.closest("[data-studio-model-name]");
    // The number on a full area stands for everyone it counts, not for the helper under it.
    if (e.target.closest(PILE)) {
      setHovered(null);
      return;
    }
    const glyphTarget = named?.classList.contains(GLYPH_TARGET_CLASS) ?? false;
    const own = targetId(named);
    let id =
      (named && !glyphTarget) || !view
        ? own
        : (studioHit(
            view.frame.studio,
            x,
            y,
            view.scale,
            hoveredRef.current ?? dismissedRef.current,
          ) ?? own);
    if (dismissedRef.current) {
      if (id === dismissedRef.current) id = null;
      else dismissedRef.current = null;
    }
    setHovered(id);
  };
  // Entering anything that is not the stage lets go, even where no further
  // movement would say so (a panel's own frame swallows it).
  const onOver = (e: PointerEvent) => {
    if (!onStage(e.target)) leave();
  };
  const onVisibility = () => {
    if (document.hidden) leave();
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key !== "Escape" || !hoveredRef.current) return;
    dismissedRef.current = hoveredRef.current;
    setHovered(null);
  };
  // A press on the helper being read is for the helper, not a tap on
  // the character it happens to be passing in front of.
  let landed: string | null = null;
  const onDown = (e: PointerEvent) => {
    if (e.button !== 0 || !e.isPrimary) return;
    landed = null;
    const wrap = wrapRef.current;
    const view = viewRef.current;
    if (!wrap || !view || !onBareStage(e.target) || e.target.closest(PILE)) return;
    const named = e.target.closest("[data-studio-model-name]");
    if (named && !named.classList.contains(GLYPH_TARGET_CLASS)) return;
    const box = wrap.getBoundingClientRect();
    // Measured from where the stage is painted, as a pointer's move is.
    const center = camera.current ? paintedCenter.current : null;
    landed =
      studioHit(
        view.frame.studio,
        e.clientX - (center?.x ?? box.left + box.width / 2),
        e.clientY - (center?.y ?? box.top + box.height / 2),
        view.scale,
        null,
      ) ?? targetId(named);
    if (landed) e.stopPropagation();
  };
  // Preserve native button focus unless a different button covers the painted helper.
  const onPress = (e: MouseEvent) => {
    if (e.button !== 0 || !landed || !(e.target instanceof Element)) return;
    const target = e.target.closest(`.${GLYPH_TARGET_CLASS}`);
    if (!target || targetId(target) === landed) return;
    const button = nameRefs.current.get(landed);
    if (!button) return;
    e.preventDefault();
    button.focus({ preventScroll: true });
  };
  // A press on a glyph target opens the helper it landed on, which is the
  // target's own unless a neighbour's target covers that helper.
  const onClick = (e: MouseEvent) => {
    if (e.detail === 0) return;
    const id = landed;
    landed = null;
    if (!id || !onBareStage(e.target)) return;
    // Its own record opens, not the list of the area it stands in.
    if (e.target.closest(`.${GLYPH_TARGET_CLASS}, [data-studio-place]`)) e.stopPropagation();
    onOpenRef.current?.(id);
  };
  // Tab in a view that stands closer brings what it reached into the room.
  const onReach = (e: FocusEvent) => {
    const { target } = e;
    if (!camera.current || !(target instanceof HTMLElement) || !target.matches(REACHED)) return;
    if (wrapRef.current?.contains(target) && target.matches(":focus-visible")) focusTarget(target);
  };
  window.addEventListener("focusin", onReach);
  window.addEventListener("pointermove", onMove, { passive: true });
  window.addEventListener("pointerover", onOver, { passive: true });
  window.addEventListener("pointerdown", onDown, true);
  window.addEventListener("click", onClick, true);
  window.addEventListener("mousedown", onPress, true);
  window.addEventListener("keydown", onKey);
  document.addEventListener("pointerleave", leave);
  window.addEventListener("blur", leave);
  document.addEventListener("visibilitychange", onVisibility);
  window.addEventListener("resize", invalidate);
  const wrapNow = wrapRef.current;
  const glideStarts = (e: TransitionEvent) => {
    if (e.target !== wrapNow) return;
    gliding = true;
    rect = null;
  };
  const glideEnds = (e: TransitionEvent) => {
    if (e.target !== wrapNow) return;
    gliding = false;
    rect = null;
  };
  wrapNow?.addEventListener("transitionrun", glideStarts);
  wrapNow?.addEventListener("transitionend", glideEnds);
  wrapNow?.addEventListener("transitioncancel", glideEnds);
  return () => {
    view.stop();
    sceneRef.current = null;
    stopBrowsing();
    wrapNow?.removeEventListener("transitionrun", glideStarts);
    wrapNow?.removeEventListener("transitionend", glideEnds);
    wrapNow?.removeEventListener("transitioncancel", glideEnds);
    window.removeEventListener("focusin", onReach);
    window.removeEventListener("pointermove", onMove);
    window.removeEventListener("pointerover", onOver);
    window.removeEventListener("pointerdown", onDown, true);
    window.removeEventListener("click", onClick, true);
    window.removeEventListener("mousedown", onPress, true);
    window.removeEventListener("keydown", onKey);
    document.removeEventListener("pointerleave", leave);
    window.removeEventListener("blur", leave);
    document.removeEventListener("visibilitychange", onVisibility);
    window.removeEventListener("resize", invalidate);
  };
}
