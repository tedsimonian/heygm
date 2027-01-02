import type { StudioWord } from "@shared/firstRun";
import { formatNumber } from "@shared/i18n/format";
import * as m from "@shared/i18n/messages.generated";
import type { Theme } from "@shared/preferences";
import { TOP_BAR_HEIGHT } from "@shared/topBar";
import type React from "react";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { createPortal } from "react-dom";
import { useThemeColorsDrawn } from "../../app/colorTheme";
import { motionToken } from "../../design/motion";
import { litTask, useLitTaskId } from "../../plugins/point/litTask";
import { usePictures } from "../cartridge/art";
import { paintTable, publishTable } from "../cartridge/paint";
import type { CartridgeTable } from "../cartridge/table";
import { requestCharacterMove } from "../emoteSignal";
import {
  figuresGiveBack,
  figuresSeen,
  onFiguresSeenChange,
  releaseCanvas,
  useAnimationLoop,
} from "../motion";
import { onPixelRatioChange } from "../pixelRatio";
import { prefersReducedMotion } from "../reducedMotion";
import { stageClock, stageRateTarget } from "../stageClock";
import "./computers.css";
import "./scene.css";
import { ViewControls } from "../../design/core/ViewControls";
import type { SpotFrame } from "../cartridge/spots";
import { ComputerPages } from "./ComputerPages";
import { closerPlace, HOLE_AIR } from "./closerPlace";
import { type FocusLightInput, type FocusLightState, lightFrame, restedLight } from "./focusLight";
import {
  type Box,
  inStudioZone,
  placeStudioSummary,
  STUDIO_HOVER,
  type SummaryRoom,
} from "./hover";
import type { StudioRoster } from "./roster";
import { StudioCloser } from "./StudioCloser";
import { NOTHING_SAID, placeSpots, StudioPlaces, type TableSaid } from "./StudioPlaces";
import { StudioSummary } from "./StudioSummary";
import { savedView, saveView } from "./savedView";
import {
  boundCamera,
  type Camera,
  type CameraFrame,
  keepCameraPoint,
  sameRoom,
} from "./sceneCamera";
import type { SceneCamera } from "./sceneCameraInput";
import {
  FRAME_SCENE_OFFSET_CSS,
  frameScene,
  frameSceneScaleCss,
  LANE_CSS,
  reservedIn,
  roomKeyOf,
  STUDIO_FIT,
  sceneGlide,
  sceneHeightFit,
  sceneHeightFitCss,
} from "./sceneFrame";
import { markOf, type StageFrame } from "./stageFrame";
import {
  NO_STATE_WORD,
  STUDIO_STATE_WORD,
  type StateWordView,
  stepStateWord,
  studioStateWordPlacement,
} from "./stateWords";
import { type CanvasBox, CLOSEST, layerOf } from "./studioCanvas";
import { followStudioPointer, GLYPH_TARGET_CLASS } from "./studioPointer";
import {
  moveSummary,
  openSummary,
  poseOf,
  useSummaryFade,
  useSummaryPresence,
} from "./summaryMotion";
import type { StudioFacts } from "./useStudioBoard";
import "./modelLabels.css";
import "./stateWords.css";

// The studio round the GM: two canvases with the GM between them, so what lies
// behind it on the table is drawn behind it. One loop drives both, pausing
// when hidden and collapsing to one still frame under reduced motion, like
// every character loop; a new pixel ratio paints that still again.
//
// The roster (./roster.ts) says who is out and what each is doing, and the
// table (../cartridge/table.ts) where each one stands. This component paints
// what they say, places names, brackets and summaries on it as DOM layers,
// and forwards what the GM does about it to the character's side channel
// (../emoteSignal.ts), never through React state.
//
// Both loops read the one stage clock (../stageClock.ts), and this component
// watches the pointer for it: near a helper the stage slows, and on one it
// pauses and that helper's summary opens beside it (./studioPointer.ts).

/** Whether the view left the whole board, and what it can still do. */
type ViewState = { moved: boolean; canZoomIn: boolean; canZoomOut: boolean };
const WHOLE_VIEW: ViewState = { moved: false, canZoomIn: true, canZoomOut: false };

export type StudioStageProps = {
  model: StudioRoster;
  /** The stage's square round the GM, px. */
  extent?: number;
  /** The GM, painted between the far and near layers. */
  children?: React.ReactNode;
  /** Display labels only; identity and routing remain on the task board. */
  names?: Readonly<Record<string, string>>;
  /** The labels are task keys, which sit in the code font as keys do everywhere. */
  labelsInMono?: boolean;
  /** What each helper's summary says, by task id. */
  facts?: Readonly<Record<string, StudioFacts>>;
  /** A click on the helper being read. */
  onOpen?: (taskId: string) => void;
  /** Starts a message to the GM about an area nobody works in yet. */
  onAskGm?: (place: string) => void;
  /** Where a computer that is away can be looked after. */
  onDevices?: () => void;
  /** Where the view's own buttons are drawn: over the stage, not in the scene that moves. */
  viewHost?: HTMLElement | null | undefined;
  /** Whether the view comes closer than full size, or leaves it. */
  onNear?: ((near: boolean) => void) | undefined;
  /** Where a summary may sit, in window coordinates; anywhere in the window when absent. */
  summaryRoom?: () => SummaryRoom;
  /** Room changes need placement even when neither the summary nor window resizes. */
  observeSummaryRoom?: (changed: () => void) => () => void;
  /** Background studio under a card do not take focus or the pointer. */
  interactive?: boolean;
  theme?: Theme;
  /**
   * Naming the colors for someone new (./stateWords.ts): the words not yet
   * taught on this profile, and where a completed showing is written.
   * Absent once both are taught.
   */
  teach?: {
    taught: Readonly<Record<StudioWord, boolean>>;
    onTaught: (word: StudioWord) => void;
  } | null;
  /**
   * The project in light (./focusLight.ts, docs/project-focus.md): helpers
   * of other projects dim, their names with them. Absent lights everyone.
   */
  focus?: FocusLightInput;
  /** Where each helper's cartridge stands (../cartridge/table.ts). */
  table: CartridgeTable;
};

const NO_FOCUS: FocusLightInput = { project: null, projectOf: () => undefined };

/** Clear air between a summary and the edge of where it may sit, px. */
const SUMMARY_MARGIN_PX = 8;

/** A gap in stage time longer than this was a stop, not a slow frame. */
const STOOD_MS = 100;

/** What was drawn, as a data attribute, so a journey reads it instead of the pixels. */
function publish(canvas: HTMLCanvasElement, name: string, value: string): void {
  if ((canvas.dataset[name] ?? "") !== value) canvas.dataset[name] = value;
}

function writeStyle(element: HTMLElement, property: string, value: string): void {
  if (element.style.getPropertyValue(property) !== value)
    element.style.setProperty(property, value);
}

/** Holds what reaches past the stage's square, as ink: no box round it has more to hold. */
const PAINTED: React.CSSProperties = {
  position: "absolute",
  left: 0,
  top: 0,
  width: 0,
  height: 0,
  contain: "layout",
};

export function StudioStage({
  model,
  extent = STUDIO_FIT.extentPx,
  children,
  names,
  labelsInMono = false,
  facts,
  onOpen,
  onAskGm,
  onDevices,
  viewHost,
  onNear,
  summaryRoom,
  observeSummaryRoom,
  interactive = true,
  theme,
  teach = null,
  focus,
  table,
}: StudioStageProps) {
  // A command bumps the version: the loop restarts on it, so a reduced-motion
  // still repaints the new roster.
  const version = useSyncExternalStore(model.subscribe, () => model.version);
  const computers = model.multiple ? model : null;
  const clusters = computers?.labeled() ?? [];
  const pictures = usePictures();
  const wrapRef = useRef<HTMLDivElement>(null);
  const cameraFrame = useRef<CameraFrame | null>(null);
  const camera = useRef<Camera | null>(null);
  const cameraIntent = useRef<{ camera: Camera; room: CameraFrame["room"] } | null>(null);
  const paintedCenter = useRef<{ x: number; y: number } | null>(null);
  // The view's own buttons, and what they can still do.
  const sceneRef = useRef<SceneCamera | null>(null);
  const [view, setView] = useState<ViewState>(WHOLE_VIEW);
  const onNearRef = useRef(onNear);
  onNearRef.current = onNear;
  const kept = useRef(false);
  // A still frame is drawn again for the view it is seen from.
  const [stillFrom, setStillFrom] = useState("");
  const applyCamera = useCallback((next: Camera | null) => {
    camera.current = next;
    const wrap = wrapRef.current;
    const frame = cameraFrame.current;
    if (!wrap || !frame) return;
    const center = next ?? frame.rest;
    paintedCenter.current = center;
    if (viewRef.current) viewRef.current.scale = center.scale;
    const state = {
      moved: next !== null,
      canZoomIn: center.scale < frame.closest * 0.998,
      canZoomOut: center.scale > frame.rest.scale * 1.002,
    };
    setView((was) => (JSON.stringify(was) === JSON.stringify(state) ? was : state));
    document.documentElement.toggleAttribute("data-studio-closer-view", state.moved);
    onNearRef.current?.(center.scale > 1);
    if (prefersReducedMotion()) setStillFrom(next ? `${next.scale}:${next.x}:${next.y}` : "");
    const parent = wrap.parentElement;
    if (next) {
      writeStyle(wrap, "--studio-camera-scale", String(next.scale));
      writeStyle(wrap, "--studio-camera-x", `${next.x - innerWidth / 2}px`);
      if (parent) {
        writeStyle(parent, "--stage-lift-duration", "0s");
        writeStyle(parent, "--studio-camera-top", `${next.y}px`);
      }
    } else if (wrap.style.getPropertyValue("--studio-camera-scale")) {
      wrap.style.removeProperty("--studio-camera-scale");
      wrap.style.removeProperty("--studio-camera-x");
      parent?.style.removeProperty("--studio-camera-top");
      parent?.style.removeProperty("--stage-lift-duration");
    }
  }, []);
  const chooseCamera = useCallback(
    (next: Camera | null, frame = cameraFrame.current) => {
      cameraIntent.current = next && frame ? { camera: next, room: frame.room } : null;
      if (frame) saveView(next, frame.room);
      applyCamera(next);
    },
    [applyCamera],
  );
  const rootRef = useRef<HTMLDivElement>(null);
  const farRef = useRef<HTMLCanvasElement>(null);
  const nearRef = useRef<HTMLCanvasElement>(null);
  const nameRefs = useRef(new Map<string, HTMLButtonElement>());
  // Where the table's names and buttons are, and what they say.
  const spotRefs = useRef(new Map<string, HTMLElement>());
  const spotsRef = useRef<SpotFrame[]>([]);
  const saidRef = useRef("");
  const [said, setSaid] = useState<TableSaid>(NOTHING_SAID);
  // The area or computer whose list is open: it stays lit while the rest goes dim.
  const [openPlace, setOpenPlace] = useState<string | null>(null);
  const closerRef = useRef<HTMLDivElement>(null);
  const holeRef = useRef<HTMLDivElement>(null);
  const openRef = useRef(openPlace);
  openRef.current = openPlace;
  // The helper the pointer is on, and the one whose name has the keyboard.
  const [hovered, setHoveredState] = useState<string | null>(null);
  const hoveredRef = useRef<string | null>(null);
  const setHovered = useCallback((id: string | null) => {
    if (hoveredRef.current === id) return;
    hoveredRef.current = id;
    setHoveredState(id);
  }, []);
  const [focused, setFocused] = useState<string | null>(null);
  const inspecting = interactive ? (focused ?? hovered) : null;
  const inspectingRef = useRef(inspecting);
  inspectingRef.current = inspecting;
  // The helper inspected is the task lit everywhere; its rest ends it.
  useEffect(() => {
    if (inspecting) litTask.set(inspecting, "stage");
    else litTask.release("stage");
    return () => litTask.release("stage");
  }, [inspecting]);
  // A rest elsewhere - a Tasks row, a key - lights its helper with the
  // brackets alone: no summary, no hairline, and the stage neither slows nor pauses.
  const litId = useLitTaskId();
  const litStudioId = interactive && litId !== null && litId !== inspecting ? litId : null;
  const litStudioRef = useRef(litStudioId);
  litStudioRef.current = litStudioId;
  const litTargetRef = useRef<HTMLDivElement>(null);
  // The stage pauses the moment a helper is acquired; its summary opens a
  // beat later, moves to the next helper at once, and fades as it goes
  // (./summaryMotion).
  const { shown, leaving } = useSummaryPresence(inspecting);
  const summary = shown !== null ? (facts?.[shown] ?? null) : null;
  const layerRef = useRef<HTMLDivElement>(null);
  const summaryStageRef = useRef<HTMLDivElement>(null);
  // React keeps one portal target, so moving its owned container never
  // remounts StudioSummary or drops its record, project or relationship facts.
  const [summaryHost] = useState(() => {
    if (typeof document === "undefined") return null;
    const host = document.createElement("div");
    host.style.display = "contents";
    return host;
  });
  useLayoutEffect(() => () => summaryHost?.remove(), [summaryHost]);
  const [aboveRails, setAboveRails] = useState(false);
  const aboveRailsRef = useRef(false);
  const targetRef = useRef<HTMLDivElement>(null);
  const lineRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  /** The hairline's angle as last placed: the way the summary slides in. */
  const angleRef = useRef(0);
  /** The panel last placed and the helper it was placed for, so a new one moves it. */
  const placedFor = useRef<{ panel: HTMLElement; target: string } | null>(null);
  const shownRef = useRef<string | null>(null);
  shownRef.current = summary ? shown : null;
  /**
   * The last painted frame, its stage time, its fit and its canvas box: for
   * hit tests between frames, and to paint the reduced-motion still again.
   */
  const viewRef = useRef<{
    frame: StageFrame;
    now: number;
    scale: number;
    box: CanvasBox;
  } | null>(null);
  /** The pointer, in px from the formation's centre, while it is on the stage. */
  const pointerRef = useRef<{ x: number; y: number; movedAt: number } | null>(null);
  /** A helper dismissed with Esc stays closed until the pointer leaves it. */
  const dismissedRef = useRef<string | null>(null);
  const interactiveRef = useRef(interactive);
  interactiveRef.current = interactive;
  // The state word (./stateWords.ts) rides a clock of its own: the painted
  // frames are read at 5 Hz, so it works while a reduced-motion stage is one
  // still frame, and its 6 s are real seconds, whatever the stage rate. The
  // clock runs only while the studio can be seen, like the stage's own loop:
  // one read as the studio goes unseen cuts a showing, and a stretch unseen
  // longer than the rule's stall restarts every hold.
  const teachRef = useRef(teach);
  teachRef.current = teach;
  const [word, setWord] = useState<StateWordView | null>(null);
  const wordRef = useRef<StateWordView | null>(null);
  const wordStateRef = useRef(NO_STATE_WORD);
  const wordElementRef = useRef<HTMLDivElement>(null);
  const placeWord = useCallback(() => {
    const view = viewRef.current;
    const anchor = wordElementRef.current?.parentElement;
    const cm = view?.frame.studio.find((c) => c.id === wordRef.current?.id);
    if (!anchor || !cm) return;
    const at = studioStateWordPlacement(cm, extent);
    const transform = `translate(${at.x}px, ${at.y}px)`;
    if (anchor.style.transform !== transform) anchor.style.setProperty("transform", transform);
  }, [extent]);
  const wordLive = teach !== null || word !== null;
  useEffect(() => {
    if (!wordLive) {
      wordStateRef.current = NO_STATE_WORD;
      return;
    }
    const read = () => {
      const t = teachRef.current;
      const step = stepStateWord(wordStateRef.current, {
        now: performance.now(),
        studio: viewRef.current?.frame.studio ?? [],
        taught: t?.taught ?? { working: true, idle: true },
        visible: interactiveRef.current && figuresSeen(true),
        summaryOf: shownRef.current,
      });
      wordStateRef.current = step.state;
      const same = (a: StateWordView | null, b: StateWordView | null) =>
        a === b ||
        (a !== null && b !== null && a.id === b.id && a.word === b.word && a.on === b.on);
      if (!same(wordRef.current, step.view)) {
        wordRef.current = step.view;
        setWord(step.view);
      }
      if (step.taught) t?.onTaught(step.taught);
    };
    let clock = 0;
    const follow = () => {
      window.clearInterval(clock);
      clock = 0;
      read();
      if (figuresSeen(true)) clock = window.setInterval(read, 200);
    };
    const unbindSeen = onFiguresSeenChange(true, follow);
    follow();
    return () => {
      window.clearInterval(clock);
      unbindSeen();
    };
  }, [wordLive]);
  useLayoutEffect(() => {
    if (word) placeWord();
  }, [word, placeWord]);
  const onOpenRef = useRef(onOpen);
  onOpenRef.current = onOpen;
  const roomRef = useRef(summaryRoom);
  roomRef.current = summaryRoom;
  const [viewportHeight, setViewportHeight] = useState(window.innerHeight);
  const [viewportWidth, setViewportWidth] = useState(window.innerWidth);
  useEffect(() => {
    const resize = () => {
      setViewportHeight(window.innerHeight);
      setViewportWidth(window.innerWidth);
    };
    window.addEventListener("resize", resize);
    return () => window.removeEventListener("resize", resize);
  }, []);
  // A panel opening or folding moves the scene through the stylesheet; the
  // loop starts again so a still frame under reduced motion re-reads the
  // scale its hit tests, brackets and names use.
  const [roomKey, setRoomKey] = useState("");
  useEffect(() => {
    const read = () => setRoomKey(roomKeyOf(wrapRef.current));
    read();
    return observeSummaryRoom?.(read);
  }, [observeSummaryRoom]);
  const nameKey = JSON.stringify(names);
  // A reroute names another model on the same button. Its fade
  // (./modelLabels.css) replays there, so the keyboard focus stays on it.
  const namesShown = useRef(names);
  useLayoutEffect(() => {
    const before = namesShown.current;
    namesShown.current = names;
    for (const [id, name] of Object.entries(names ?? {})) {
      const element = nameRefs.current.get(id);
      if (!element || before?.[id] === undefined || before[id] === name) continue;
      element.style.animation = "none";
      void element.offsetWidth;
      element.style.removeProperty("animation");
    }
  }, [names]);
  // The base and the color theme over it: either one changes what a still shows.
  const colorsDrawn = useThemeColorsDrawn();
  const shownColors = `${theme ?? ""}:${colorsDrawn}`;
  const ariaRef = useRef("");
  /** The stage time the model last stepped to, so a loop shown again knows how long it stood. */
  const steppedRef = useRef<number | null>(null);
  /** Whether the layers hold a frame, so a stage that mounted or was given back while unseen draws once. */
  const pictureRef = useRef(false);

  // The summary, its brackets and its hairline follow the painted helper.
  // Every write compares first, so unchanged geometry touches no DOM.
  const placeSummary = useCallback(() => {
    const view = viewRef.current;
    const wrap = wrapRef.current;
    const layer = layerRef.current;
    const target = targetRef.current;
    const line = lineRef.current;
    const panel = panelRef.current;
    const cm = view && markOf(view.frame.studio, shownRef.current);
    if (!view || !cm || !wrap || !layer || !target || !line || !panel) return;
    const rect = wrap.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    // Window coordinates to the layer's own, with clear air round each edge.
    const local = (box: Box, grow: number): Box => ({
      left: box.left - cx - grow,
      top: box.top - cy - grow,
      right: box.right - cx + grow,
      bottom: box.bottom - cy + grow,
    });
    const room = roomRef.current?.() ?? {
      within: { left: 0, top: 0, right: window.innerWidth, bottom: window.innerHeight },
      avoid: [],
    };
    const reach = (cm.size * view.scale) / 2 + STUDIO_HOVER.bracketPadPx;
    const anchor = { x: cm.x * view.scale, y: cm.y * view.scale };
    // The summary covers neither the brackets nor the helper's own name.
    const clear: Box = {
      left: anchor.x - reach,
      top: anchor.y - reach,
      right: anchor.x + reach,
      bottom: anchor.y + reach,
    };
    const name = nameRefs.current.get(cm.id)?.parentElement?.querySelector("[data-studio-job]");
    if (name) {
      const label = local(name.getBoundingClientRect(), 0);
      clear.left = Math.min(clear.left, label.left);
      clear.top = Math.min(clear.top, label.top);
      clear.right = Math.max(clear.right, label.right);
      clear.bottom = Math.max(clear.bottom, label.bottom);
    }
    const size = { width: panel.offsetWidth, height: panel.offsetHeight };
    const localRoom = {
      within: local(room.within, -SUMMARY_MARGIN_PX),
      avoid: room.avoid.map((box) => local(box, SUMMARY_MARGIN_PX)),
    };
    const clearPlace = placeStudioSummary(anchor, reach, clear, size, localRoom);
    const over = clearPlace === null;
    // Only the no-clear-place case moves to the window-wide summary layer.
    // Hide the old holder until the container moves, never painting one frame
    // at window coordinates inside the formation (or the reverse).
    if (over !== aboveRailsRef.current) {
      layer.removeAttribute("data-placed");
      setAboveRails(over);
      return;
    }
    const at =
      clearPlace ??
      placeStudioSummary(anchor, reach, clear, size, {
        ...localRoom,
        avoid: [],
      });
    if (!at) return;
    const origin = over ? { x: cx, y: cy } : { x: 0, y: 0 };
    const px = (value: number) => `${Math.round(value * 10) / 10}px`;
    writeStyle(target, "width", px(reach * 2));
    writeStyle(target, "height", px(reach * 2));
    writeStyle(
      target,
      "transform",
      `translate(${px(anchor.x - reach + origin.x)}, ${px(anchor.y - reach + origin.y)})`,
    );
    writeStyle(
      panel,
      "transform",
      `translate(${Math.round(at.x + origin.x)}px, ${Math.round(at.y + origin.y)}px)`,
    );
    writeStyle(line, "width", px(at.line.length));
    writeStyle(
      line,
      "transform",
      `translate(${px(at.line.x + origin.x)}, ${px(at.line.y + origin.y)}) rotate(${Math.round(at.line.angle * 1000) / 1000}rad)`,
    );
    angleRef.current = at.line.angle;
    if (!layer.hasAttribute("data-placed")) layer.setAttribute("data-placed", "");
  }, []);
  // The lit helper's brackets follow the painted helper as the summary's
  // do; every write compares first, so a paused stage touches no DOM. A lit
  // task that is no helper here draws nothing.
  const placeLit = useCallback(() => {
    const view = viewRef.current;
    const root = rootRef.current;
    const target = litTargetRef.current;
    const shownStudio = view && markOf(view.frame.studio, litStudioRef.current);
    // One inside a closed console lights the console.
    const cm = shownStudio ?? (litStudioRef.current ? table.insideAt(litStudioRef.current) : null);
    const present = Boolean(cm && shownStudio?.phase !== "leaving");
    if (root) {
      if (present && root.getAttribute("data-studio-lit") !== litStudioRef.current)
        root.setAttribute("data-studio-lit", litStudioRef.current ?? "");
      else if (!present && root.hasAttribute("data-studio-lit"))
        root.removeAttribute("data-studio-lit");
    }
    if (!target) return;
    writeStyle(target, "display", present ? "" : "none");
    if (!view || !cm) return;
    const reach = (cm.size * view.scale) / 2 + STUDIO_HOVER.bracketPadPx;
    const px = (value: number) => `${Math.round(value * 10) / 10}px`;
    writeStyle(target, "width", px(reach * 2));
    writeStyle(target, "height", px(reach * 2));
    writeStyle(
      target,
      "transform",
      `translate(${px(cm.x * view.scale - reach)}, ${px(cm.y * view.scale - reach)})`,
    );
  }, [table]);
  // Under reduced motion no frame would place it.
  // biome-ignore lint/correctness/useExhaustiveDependencies: litStudioId is the thing to place for
  useLayoutEffect(() => {
    placeLit();
  }, [litStudioId, placeLit]);

  // The open list and the light on what it belongs to follow the table.
  const placeCloser = useCallback(() => {
    const wrap = wrapRef.current;
    const view = viewRef.current;
    const panel = closerRef.current;
    const hole = holeRef.current;
    const spot = spotsRef.current.find(({ key }) => key === openRef.current);
    if (!wrap || !view || !panel || !hole || !spot) return;
    const rect = wrap.getBoundingClientRect();
    const middle = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    const box = {
      left: middle.x + spot.x * view.scale,
      top: middle.y + spot.y * view.scale,
      right: middle.x + (spot.x + spot.width) * view.scale,
      bottom: middle.y + (spot.y + spot.height) * view.scale,
    };
    const room = roomRef.current?.() ?? {
      within: { left: 0, top: 0, right: window.innerWidth, bottom: window.innerHeight },
      avoid: [],
    };
    const px = (value: number) => `${Math.round(value)}px`;
    writeStyle(hole, "width", px(box.right - box.left + HOLE_AIR * 2));
    writeStyle(hole, "height", px(box.bottom - box.top + HOLE_AIR * 2));
    writeStyle(
      hole,
      "transform",
      `translate(${px(box.left - middle.x - HOLE_AIR)}, ${px(box.top - middle.y - HOLE_AIR)})`,
    );
    const size = { width: panel.offsetWidth, height: panel.scrollHeight + 4 };
    const at = closerPlace(box, size, room);
    writeStyle(panel, "max-height", px(at.most));
    writeStyle(panel, "transform", `translate(${px(at.x - middle.x)}, ${px(at.y - middle.y)})`);
    if (panel.hasAttribute("data-placed")) return;
    panel.setAttribute("data-placed", "");
    // Shown now, so it can take the focus: its first Tab is its first control.
    panel.querySelector("h2")?.focus({ preventScroll: true });
  }, []);
  // biome-ignore lint/correctness/useExhaustiveDependencies: what the list shows sets its size
  useLayoutEffect(() => {
    if (!openPlace) return;
    placeCloser();
    const panel = closerRef.current;
    if (!panel) return;
    const observer = new ResizeObserver(placeCloser);
    for (const part of panel.children) observer.observe(part);
    const stopObservingRoom = observeSummaryRoom?.(placeCloser);
    return () => {
      observer.disconnect();
      stopObservingRoom?.();
    };
  }, [openPlace, said, placeCloser, observeSummaryRoom]);
  const closePlace = useCallback(() => {
    const key = openRef.current;
    const held = closerRef.current?.contains(document.activeElement);
    setOpenPlace(null);
    if (key && held) spotRefs.current.get(key)?.focus({ preventScroll: true });
  }, []);
  const backTo = useRef<string | null>(null);
  useEffect(() => {
    if (!interactive || !backTo.current) return;
    const key = backTo.current;
    // After the message box, which takes the keyboard as a card goes.
    const frame = requestAnimationFrame(() => {
      backTo.current = null;
      const { activeElement } = document;
      if (activeElement === document.body || activeElement?.closest("[data-prompt-dock]"))
        spotRefs.current.get(key)?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [interactive]);
  // Escape closes it wherever the focus is, and so does a press anywhere else;
  // a press on another area opens that one's.
  useEffect(() => {
    if (!openPlace) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      closePlace();
    };
    const onDown = (event: PointerEvent) => {
      const { target } = event;
      if (!(target instanceof Element) || closerRef.current?.contains(target)) return;
      if (!target.closest("[data-studio-place]")) setOpenPlace(null);
    };
    window.addEventListener("keydown", onKey, true);
    window.addEventListener("pointerdown", onDown, true);
    return () => {
      window.removeEventListener("keydown", onKey, true);
      window.removeEventListener("pointerdown", onDown, true);
    };
  }, [openPlace, closePlace]);

  // Placed before its first paint, and again whenever its text changes its
  // size or the window changes; under reduced motion no frame would do it.
  // A first placement slides it in; a new helper moves it from where it stood.
  useLayoutEffect(() => {
    const parent = aboveRails
      ? document.querySelector("[data-summary-overlay-root]")
      : summaryStageRef.current;
    if (summaryHost && parent && summaryHost.parentNode !== parent) parent.appendChild(summaryHost);
    aboveRailsRef.current = aboveRails;
    const panel = panelRef.current;
    const line = lineRef.current;
    if (!summary || !panel || !line || !shown) return;
    const from = poseOf(panel, line);
    placeSummary();
    const before = placedFor.current?.panel === panel ? placedFor.current.target : null;
    if (before === null) openSummary(panel, line, angleRef.current);
    else if (before !== shown) moveSummary(panel, line, from, true);
    placedFor.current = { panel, target: shown };
    const observer = new ResizeObserver(placeSummary);
    observer.observe(panel);
    const stopObservingRoom = observeSummaryRoom?.(placeSummary);
    window.addEventListener("resize", placeSummary);
    return () => {
      observer.disconnect();
      stopObservingRoom?.();
      window.removeEventListener("resize", placeSummary);
    };
  }, [summary, shown, placeSummary, aboveRails, summaryHost, observeSummaryRoom]);
  useSummaryFade(layerRef, leaving);

  useEffect(() => {
    // The pointer counts only on the formation itself or on the bare stage
    // behind it: a rail, the input or a card over the zone is someone else's.
    const onStage = (target: EventTarget | null): target is Element => {
      const wrap = wrapRef.current;
      return (
        interactiveRef.current &&
        wrap !== null &&
        target instanceof Element &&
        !target.closest(
          "[data-rail], [data-topbar], [data-prompt-dock], [data-stage-entry], [role=dialog]",
        ) &&
        (wrap.contains(target) || layerRef.current?.contains(target) || target.contains(wrap))
      );
    };
    const stop = followStudioPointer({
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
    });
    return () => {
      stop();
      // Nobody is watching the pointer any more: the stage runs at full speed.
      stageClock.target = 1;
    };
  }, [chooseCamera, setHovered]);
  useEffect(() => {
    if (interactive) return;
    delete document.documentElement.dataset.studioBrowsing;
    pointerRef.current = null;
    dismissedRef.current = null;
    setHovered(null);
    setFocused(null);
    setOpenPlace(null);
  }, [interactive, setHovered]);

  // The project focus's light per helper, eased in real time over the
  // surface move, whatever the stage's own rate. An open summary lights its
  // helper's project in place of the window's light; it follows the
  // summary, not the pointer, so a sweep across the studio waits its beat.
  const byProject = computers?.byProject === true;
  const lit = useMemo(
    () =>
      restedLight(
        focus ?? NO_FOCUS,
        shown !== null && !leaving ? shown : null,
        byProject ? (id) => model.computerOf(id) : undefined,
      ),
    [focus, shown, leaving, byProject, model],
  );
  const focusRef = useRef(lit);
  focusRef.current = lit;
  const lightRef = useRef<{ state: FocusLightState; at: number; duration: number | null }>({
    state: new Map(),
    at: 0,
    duration: null,
  });

  const paged = (computers?.pages ?? 1) > 1;
  const step = useAnimationLoop(
    (real, paint, resumed) => {
      const reducedMotion = prefersReducedMotion();
      // Everything painted below reads stage time; only the theme re-read and
      // the pointer's rest are real time.
      const now = stageClock.advance(real);
      const studioFrame = model.update(now, reducedMotion);
      // What the GM would have done while its loop stood is past.
      const stood = steppedRef.current;
      if (resumed && stood !== null && now - stood > STOOD_MS) model.takeMove();
      steppedRef.current = now;
      const light = lightRef.current;
      light.duration ??= motionToken(document.documentElement, "--dur-med");
      const { rails: railsNow, lane } = sceneGlide(wrapRef.current);
      table.room = {
        width: Math.max(1, viewportWidth - railsNow.left - railsNow.right),
        height: Math.max(1, viewportHeight - reservedIn(viewportHeight, paged) - lane),
      };
      const frame = lightFrame(
        table.arrange(studioFrame, model.clusters(), now, reducedMotion),
        focusRef.current,
        light.state,
        light.at === 0 ? 0 : real - light.at,
        reducedMotion ? 0 : light.duration,
      );
      light.at = real;
      table.light(frame.studio);
      if (model.takeMove()) requestCharacterMove();
      const label = m.studioOrbitLabel({
        working: formatNumber(frame.working),
        idle: formatNumber(frame.idle),
      });
      if (label !== ariaRef.current) {
        ariaRef.current = label;
        nearRef.current?.setAttribute("aria-label", label);
      }
      // Stopped while nothing can be seen, a step keeps the model, its cues
      // to the character and the label current, and draws nothing: it gives
      // back both layers' pixels, or, while nobody is present with the page
      // still drawn, keeps the frame they hold.
      if (!paint && (pictureRef.current || figuresGiveBack(true))) {
        stageClock.target = stageRateTarget(null);
        if (figuresGiveBack(true)) {
          for (const canvas of [nearRef.current, farRef.current]) if (canvas) releaseCanvas(canvas);
          pictureRef.current = false;
        }
        return;
      }
      const box = table.box();
      const middle = table.middle();
      for (const canvas of [nearRef.current, farRef.current]) {
        if (!canvas) continue;
        writeStyle(canvas, "width", `${box.width}px`);
        writeStyle(canvas, "height", `${box.height}px`);
        writeStyle(canvas, "left", `${extent / 2 - middle.x}px`);
        writeStyle(canvas, "top", `${extent / 2 - middle.y}px`);
      }
      const scaleNow = camera.current?.scale ?? 0;
      const near = layerOf(nearRef.current, box, scaleNow);
      const far = layerOf(farRef.current, box, scaleNow);
      if (!near || !far) return;
      pictureRef.current = true;
      // The scene fits the room the open panels leave and slides into it
      // (./sceneFrame.ts). The stylesheet glides the room and the reach and
      // holds the same rule over them, so the scale here is read from the
      // glide as it stands.
      const wrapNow = wrapRef.current;
      if (wrapNow) {
        const reach = table.reach();
        writeStyle(wrapNow, "--studio-console-y", `${table.consoleY()}px`);
        writeStyle(wrapNow, "--studio-reach-left", `${reach.left}px`);
        writeStyle(wrapNow, "--studio-reach-right", `${reach.right}px`);
        writeStyle(
          wrapNow,
          "--studio-rest-scale",
          frameSceneScaleCss(sceneHeightFitCss(frame.scene, paged)),
        );
      }
      const glide = sceneGlide(wrapNow);
      // The first reach lands before the glide is switched on (./scene.css).
      if (wrapNow && !wrapNow.hasAttribute("data-studio-reach-glides"))
        wrapNow.setAttribute("data-studio-reach-glides", "");
      const { scale: fit, offset } = frameScene({
        width: viewportWidth,
        rails: glide.rails,
        reach: glide.reach,
        heightFit: sceneHeightFit(frame.scene, viewportHeight, paged, glide.lane),
      });
      if (wrapNow) {
        const parent = wrapNow.parentElement?.getBoundingClientRect();
        const intent = cameraIntent.current;
        const halfHeight = Math.max(extent / 2, frame.scene.halfHeight);
        const roomHeight = Math.max(
          0,
          viewportHeight - reservedIn(viewportHeight, paged) - glide.lane,
        );
        // The moved room keeps its vertical origin; only the viewport and the messages change its height.
        const top = intent
          ? intent.room.top
          : (parent ? parent.top + parent.height / 2 : viewportHeight / 2) - roomHeight / 2;
        const y = top + roomHeight / 2;
        if (wrapNow.parentElement)
          writeStyle(
            wrapNow.parentElement,
            "--studio-top-least",
            table.alone ? "0px" : `${TOP_BAR_HEIGHT + frame.scene.halfHeight * fit}px`,
          );
        const next: CameraFrame = {
          rest: { x: viewportWidth / 2 + offset, y, scale: fit },
          room: {
            left: glide.rails.left,
            right: viewportWidth - glide.rails.right,
            top,
            bottom: top + roomHeight,
          },
          scene: {
            left: -Math.max(150, glide.reach.left),
            right: Math.max(150, glide.reach.right),
            top: -halfHeight,
            bottom: halfHeight,
          },
          closest: CLOSEST,
        };
        const previous = cameraFrame.current;
        cameraFrame.current = next;
        if (!kept.current) {
          // The board opens as it was left.
          kept.current = true;
          const own = savedView(next.room);
          if (own) {
            cameraIntent.current = { camera: own, room: next.room };
            applyCamera(boundCamera(next, own));
          }
        }
        const current = camera.current;
        // Rebounding during a resize, a panel's glide or the board's growth must not discard the chosen scene point.
        if (
          intent &&
          previous &&
          !(sameRoom(previous.room, next.room) && sameRoom(previous.scene, next.scene))
        ) {
          applyCamera(keepCameraPoint(next, intent.camera, intent.room));
        } else if (current) applyCamera(current);
        const root = document.documentElement;
        writeStyle(root, "--studio-outline-left", `${next.room.left}px`);
        writeStyle(root, "--studio-outline-right", `${viewportWidth - next.room.right}px`);
        writeStyle(root, "--studio-outline-top", `${next.room.top}px`);
        writeStyle(root, "--studio-outline-bottom", `${viewportHeight - next.room.bottom}px`);
      }
      const scale = camera.current?.scale ?? fit;
      viewRef.current = { frame, now, scale, box };
      // A helper that is gone, or going, lets its summary and its pause go.
      const inspected = inspectingRef.current;
      const there =
        inspected !== null && frame.studio.some((c) => c.id === inspected && c.phase !== "leaving");
      if (inspected !== null && !there) {
        setHovered(null);
        setFocused(null);
      }
      // What the stage eases toward from the next frame on. Reduced motion has
      // no rate: its one settled frame is already still.
      const pointer = pointerRef.current;
      if (reducedMotion) stageClock.settle();
      else
        stageClock.target = stageRateTarget(
          interactiveRef.current
            ? {
                studio: frame.studio.length > 0,
                inZone: pointer !== null && inStudioZone(frame.studio, pointer.x, pointer.y, scale),
                onHelper: there,
                restedMs: pointer ? real - pointer.movedAt : Number.POSITIVE_INFINITY,
              }
            : null,
        );
      publish(near.canvas, "stageRate", String(Math.round(stageClock.rate * 1000) / 1000));
      publish(
        near.canvas,
        "studioArrows",
        frame.links.map((link) => `${link.kind}:${link.fromId}>${link.toId}`).join(" "),
      );
      const spots = table.spots(scale);
      spotsRef.current = spots;
      const { boards, piles } = table.shown();
      const saidNow: TableSaid = {
        places: table.said(),
        boards: boards.map(({ id, side, closed, working, asks, on }) => ({
          id,
          side,
          closed,
          working,
          asks,
          dark: on < 0.5,
        })),
        piles: [...piles],
      };
      const saidKey = JSON.stringify(saidNow);
      if (saidRef.current !== saidKey) {
        saidRef.current = saidKey;
        setSaid(saidNow);
      }
      placeSpots(spotRefs.current, spots, extent);
      if (openRef.current) {
        // A computer that was unplugged, or a tray nobody rests in, takes their list with them.
        if (spots.some(({ key }) => key === openRef.current)) placeCloser();
        else setOpenPlace(null);
      }
      if (shownRef.current) placeSummary();
      placeLit();
      const present = new Set<string>();
      for (const cm of frame.studio) {
        const element = nameRefs.current.get(cm.id);
        if (!element) continue;
        if (element.parentElement && !element.parentElement.hasAttribute("data-painted"))
          element.parentElement.setAttribute("data-painted", "");
        present.add(cm.id);
        const transform = `translate(${extent / 2 + cm.x}px, ${extent / 2 + cm.y}px)`;
        if (element.parentElement?.style.transform !== transform)
          element.parentElement?.style.setProperty("transform", transform);
        const size = `${Math.max(24 / scale, cm.size)}px`;
        if (element.style.width !== size) element.style.width = size;
        if (element.style.height !== size) element.style.height = size;
        if (element.parentElement) writeStyle(element.parentElement, "--helper-size", size);
        if (cm.computerId && element.dataset.studioComputer !== cm.computerId)
          element.dataset.studioComputer = cm.computerId;
        else if (!cm.computerId && element.dataset.studioComputer)
          delete element.dataset.studioComputer;
        if (element.hidden) element.hidden = false;
        const opacity = String(cm.alpha);
        if (element.parentElement?.style.opacity !== opacity)
          element.parentElement?.style.setProperty("opacity", opacity);
      }
      for (const [id, element] of nameRefs.current) if (!present.has(id)) element.hidden = true;
      if (wordRef.current) placeWord();
      publishTable(near.canvas, table);
      paintTable(near, far, box, table, now, reducedMotion);
    },
    `${extent}:${version}:${viewportWidth}:${viewportHeight}:${paged}:${roomKey}:${nameKey}:${shownColors}:${lit.project ?? ""}:${table.key}:${pictures}:${stillFrom}`,
    { followsCards: true },
  );
  // While the loop is stopped, each change to the studio steps it once, so the
  // label and the character's cues stay current.
  useEffect(() => model.subscribe(step), [model, step]);

  // A move to another display, or the size control's zoom, changes the pixel
  // ratio. The moving loop refits on its next frame; the reduced-motion still
  // has no next frame, so its last frame is painted again from its own inputs
  // at the new sharpness.
  useEffect(() => {
    let raf = 0;
    const unwatch = onPixelRatioChange(() => {
      if (!prefersReducedMotion()) return;
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const view = viewRef.current;
        // Given-back layers hold no picture; their first frame seen draws the still.
        if (!view || figuresGiveBack(true)) return;
        const near = layerOf(nearRef.current, view.box, view.scale);
        const far = layerOf(farRef.current, view.box, view.scale);
        if (!near || !far) return;
        paintTable(near, far, view.box, table, view.now, true);
      });
    });
    return () => {
      unwatch();
      cancelAnimationFrame(raf);
    };
  }, [table]);

  // The loop sizes and places the canvases; the stage's square until its
  // first frame.
  const layerStyle: React.CSSProperties = {
    position: "absolute",
    left: 0,
    top: 0,
    width: extent,
    height: extent,
    display: "block",
    pointerEvents: "none",
  };
  // One mounted summary, brackets and hairline move with their container.
  // Only a no-clear-placement summary uses the root beside PeekSummary.
  const summaryLayer =
    summary && shown ? (
      <div
        ref={layerRef}
        className={aboveRails ? "gm-row-summary-layer" : "gm-studio-summary-layer"}
        aria-hidden={leaving || undefined}
        inert={!interactive || leaving}
        style={{ "--studio-summary-max": `${STUDIO_HOVER.maxWidthPx}px` } as React.CSSProperties}
      >
        <div
          ref={targetRef}
          className="gm-studio-target"
          data-studio-target={shown}
          aria-hidden="true"
        >
          <i />
          <i />
          <i />
          <i />
        </div>
        <div ref={lineRef} className="gm-studio-summary-line" aria-hidden="true" />
        <div ref={panelRef}>
          <StudioSummary taskId={shown} facts={summary} />
        </div>
      </div>
    ) : null;
  return (
    <div
      ref={wrapRef}
      data-studio-scene=""
      tabIndex={-1}
      style={
        {
          position: "relative",
          width: extent,
          height: extent,
          pointerEvents: "none",
          // The room the open panels leave, gliding as a rail opens or folds
          // (./scene.css), and the fit and slide that read it; the loop
          // writes the scene's reach and, with several computers, its fit.
          "--studio-room-left": "var(--studio-stage-rail-left)",
          "--studio-room-right": "var(--studio-stage-rail-right)",
          "--studio-lane": LANE_CSS,
          "--studio-reach-left": "0px",
          "--studio-reach-right": "0px",
          "--studio-rest-scale": frameSceneScaleCss("1"),
          "--studio-fit-scale": "var(--studio-camera-scale, var(--studio-rest-scale))",
          translate: `var(--studio-camera-x, ${FRAME_SCENE_OFFSET_CSS})`,
        } as React.CSSProperties
      }
    >
      <div
        ref={rootRef}
        data-studio-formation
        data-studio-inspecting={inspecting ?? undefined}
        style={
          {
            position: "relative",
            width: extent,
            height: extent,
            pointerEvents: "none",
            contain: "layout",
            // The scene's fit is declared on the wrap above, so the slide
            // and every counter-scaled label read the same one.
            transform: "scale(var(--studio-fit-scale))",
          } as React.CSSProperties
        }
      >
        <div style={PAINTED}>
          <canvas ref={farRef} data-studio-layer="far" style={layerStyle} />
        </div>
        <div
          style={{
            position: "absolute",
            left: "50%",
            top: "50%",
            transform: "translate(-50%,-50%)",
            pointerEvents: "auto",
          }}
        >
          {children}
        </div>
        <div style={PAINTED}>
          <canvas
            ref={nearRef}
            data-studio-layer="near"
            role="img"
            aria-label={m.studioOrbitLabel({ working: formatNumber(0), idle: formatNumber(0) })}
            style={layerStyle}
          />
        </div>
        <fieldset
          className="gm-studio-model-names"
          aria-label={m.studioLabels()}
          data-studio-labels-mono={labelsInMono ? "" : undefined}
        >
          {/* The console alone shows no cartridge, so none can be reached. */}
          {Object.entries(
            table.alone
              ? {}
              : computers
                ? Object.fromEntries(
                    model.present().map((id) => [id, names?.[id] ?? facts?.[id]?.task.title ?? id]),
                  )
                : (names ?? {}),
          ).map(([id, name]) => (
            <div className="gm-studio-model-anchor" data-studio-model-anchor={id} key={id}>
              <button
                ref={(node) => {
                  if (node) nameRefs.current.set(id, node);
                  else nameRefs.current.delete(id);
                }}
                type="button"
                className={`gm-studio-model-name ${GLYPH_TARGET_CLASS}`}
                data-studio-model-name={id}
                aria-label={name}
                aria-expanded={inspecting === id}
                tabIndex={interactive ? 0 : -1}
                style={{ pointerEvents: interactive ? "auto" : "none" }}
                onFocus={() => setFocused(id)}
                onBlur={() => setFocused(null)}
                onClick={() => onOpen?.(id)}
                onKeyDown={(event) => {
                  if (event.key === "Escape") event.currentTarget.blur();
                }}
              >
                <span className="gm-computer-studio-accessible">{name}</span>
              </button>
              {inspecting === id && names?.[id] && (
                <span className="gm-studio-job" data-studio-job="" aria-hidden="true">
                  {name}
                </span>
              )}
            </div>
          ))}
        </fieldset>
        <StudioPlaces
          said={said}
          clusters={clusters}
          homeNamed={byProject}
          open={openPlace}
          interactive={interactive}
          onPress={(key) => setOpenPlace((now) => (now === key ? null : key))}
          hold={(key, node) => {
            if (!node) {
              spotRefs.current.delete(key);
              return;
            }
            spotRefs.current.set(key, node);
            placeSpots(new Map([[key, node]]), spotsRef.current, extent);
          }}
        />
        <div className="gm-studio-state-words" aria-live="off">
          <div className="gm-studio-state-word-anchor">
            {word && (
              <div
                ref={wordElementRef}
                className="gm-studio-state-word"
                data-studio-state-word={word.word}
                data-studio-state-word-for={word.id}
                data-on={word.on ? "true" : "false"}
                style={
                  {
                    "--studio-state-word-gap": `${STUDIO_STATE_WORD.gapPx}px`,
                    "--studio-state-word-fade-in": `${STUDIO_STATE_WORD.fadeInMs}ms`,
                    "--studio-state-word-fade-out": `${STUDIO_STATE_WORD.fadeOutMs}ms`,
                  } as React.CSSProperties
                }
              >
                {STUDIO_STATE_WORD.words[word.word]}
              </div>
            )}
          </div>
        </div>
      </div>
      {computers && paged && (
        <ComputerPages
          computers={computers}
          byProject={byProject}
          interactive={interactive}
          extent={extent}
          viewportHeight={viewportHeight}
        />
      )}
      {openPlace && (
        <>
          <div ref={holeRef} className="gm-studio-lit" aria-hidden="true" />
          <StudioCloser
            ref={closerRef}
            key={openPlace}
            place={openPlace}
            said={said}
            clusters={clusters}
            facts={facts}
            onOpen={(id) => {
              // Reached from the keyboard, the place takes the focus back once the card has gone.
              backTo.current = closerRef.current?.querySelector(":focus-visible")
                ? openPlace
                : null;
              setOpenPlace(null);
              onOpen?.(id);
            }}
            onClose={closePlace}
            onAskGm={
              onAskGm &&
              ((place) => {
                setOpenPlace(null);
                onAskGm(place);
              })
            }
            // Only a computer has a row in Devices; a project's group has none.
            onDevices={byProject ? undefined : onDevices}
          />
        </>
      )}
      {/* The lit helper's brackets: the summary's brackets alone. */}
      {litStudioId && (
        <div className="gm-studio-summary-layer" data-placed="" aria-hidden="true">
          <div
            ref={litTargetRef}
            className="gm-studio-target"
            data-studio-lit-target={litStudioId}
            style={{ display: "none" }}
          >
            <i />
            <i />
            <i />
            <i />
          </div>
        </div>
      )}
      {/* A permanent last slot keeps the summary above later-mounted stage
          controls, outside the fitted formation so its type is never scaled. */}
      <div ref={summaryStageRef} style={{ display: "contents" }} />
      {viewHost &&
        interactive &&
        createPortal(
          <>
            {/* The board, closer up, goes under the top bar; the bar's words stay readable. */}
            <div className="gm-studio-view-top" data-shown={view.moved} aria-hidden="true" />
            <div className="gm-studio-view" data-studio-view="">
              <ViewControls
                {...view}
                onZoom={(way) => sceneRef.current?.zoom(way)}
                onReset={() => {
                  // The buttons go once the view is back, so the keyboard stays on the stage.
                  wrapRef.current?.focus({ preventScroll: true });
                  sceneRef.current?.reset();
                }}
              />
            </div>
          </>,
          viewHost,
        )}
      {summaryLayer && summaryHost ? createPortal(summaryLayer, summaryHost) : null}
    </div>
  );
}
