import consoleGm from "../cartridge/art/console-gm.webp";
import shells from "../cartridge/art/shells.webp";
import { CONSOLE_SHAPE, drawConsole, drawShell } from "../cartridge/figures";
import type { GmFace } from "../cartridge/pixels";
import { prefersReducedMotion } from "../reducedMotion";

// The stage part (INF-5609's approved plan; docs/card-authoring.md, "The
// app's own stage"): the home stage's own GM and a cartridge, drawn by the
// table's painters (../cartridge/figures.ts), small, inside the app's own
// first-run cards. The generator bundles this file and its two pictures into
// the app part `stage` (scripts/generate-runbook-parts.ts), which every
// reader puts in place of `<script data-inf-part="stage"></script>`; only the
// app's own cards may name it (`appPartProblem`).
//
// A body marks where the stage draws, and the part fills each mark with a
// canvas sized to the mark's width:
// - `data-inf-stage="firstmate"`: the GM's console, the mark's width square.
// - `data-inf-stage="crewmate"`: one cartridge, its film playing.
// - `data-inf-stage="sendoff"`: a cartridge leaves the console and clicks into
//   its slot, once, as on the table when work starts; its film then plays.
// Elements marked `data-inf-stage-still` are the drawings a reader without
// the part shows instead, and the part hides them; a mark that is `hidden`
// until then is shown.
//
// The captain chose calm motion for these cards, so the words stay the focus.
// The console here has no state machine and its eyes do not follow the
// pointer or answer a press. Reduced motion draws one settled frame, the
// cartridge already in its slot. Nothing draws while its mark is out of view
// or hidden.

/** The stage's proportions, as shares of a mark's width. */
export const CARD_STAGE = {
  firstmate: 0.86,
  crewmate: 0.95,
  /** The send-off's console, and its middle from the mark's. */
  console: { width: 0.54, x: -0.21, y: -0.06 },
  /** The send-off's cartridge, and where it stands in its slot. */
  cartridge: { width: 0.26, x: 0.31, y: 0.12 },
  slot: { width: 0.32, height: 0.09, y: 0.15 },
  /** How high the cartridge is carried. */
  lift: 0.16,
  /** How long the console is seen at rest before the cartridge leaves, ms. */
  sendoffDelayMs: 500,
  travelMs: 1100,
} as const;
/** A cartridge's picture is this many times as high as it is wide. */
const SHELL_SHAPE = 1.8 / 1.5;
/** The blue shell. */
const SHELL = 0;

function load(source: string, arrived: () => void): HTMLImageElement {
  const image = new Image();
  image.addEventListener("load", arrived);
  image.src = source;
  return image;
}
const ready = (image: HTMLImageElement) => image.complete && image.naturalWidth > 0;

type Art = { console: HTMLImageElement; shells: HTMLImageElement };
type Mark = {
  host: HTMLElement;
  /** Paint one frame; `settled` is the reduced-motion still. */
  draw(now: number, settled: boolean): void;
};

/** One canvas centered on its mark, `width` by `height` px, cleared with 0, 0 in its middle. */
function canvasOn(host: HTMLElement) {
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  // No room until its first frame sizes it: a canvas's own 300 by 150 would
  // reach past the card while its mark waits hidden.
  canvas.style.width = "0px";
  canvas.style.height = "0px";
  host.append(canvas);
  return (width: number, height: number): CanvasRenderingContext2D | null => {
    const ratio = window.devicePixelRatio || 1;
    const across = Math.round(width * ratio);
    const down = Math.round(height * ratio);
    if (canvas.width !== across || canvas.height !== down) {
      canvas.width = across;
      canvas.height = down;
    }
    if (canvas.style.width !== `${width}px`) canvas.style.width = `${width}px`;
    if (canvas.style.height !== `${height}px`) canvas.style.height = `${height}px`;
    const ctx = canvas.getContext("2d");
    ctx?.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx?.clearRect(0, 0, width, height);
    ctx?.translate(width / 2, height / 2);
    return ctx;
  };
}

function consoleAt(
  ctx: CanvasRenderingContext2D,
  art: Art,
  at: { x: number; y: number; width: number },
  on: { face: GmFace; now: number; look: number; still: boolean },
) {
  if (!ready(art.console)) return;
  ctx.save();
  ctx.translate(at.x - at.width / 2, at.y - at.width / CONSOLE_SHAPE / 2);
  drawConsole(ctx, art.console, at.width, {
    face: on.face,
    t: on.now / 1000,
    look: on.look,
    stars: 0,
    still: on.still,
  });
  ctx.restore();
}

function cartridgeAt(
  ctx: CanvasRenderingContext2D,
  art: Art,
  at: { x: number; y: number; width: number },
  now: number,
) {
  if (!ready(art.shells)) return;
  drawShell(
    ctx,
    art.shells,
    { ...at, height: at.width * SHELL_SHAPE },
    { shell: SHELL, look: "working", place: "art", t: now / 1000 },
  );
}

function firstmateMark(host: HTMLElement, art: Art): Mark {
  const canvas = canvasOn(host);
  return {
    host,
    draw(now, still) {
      const width = host.clientWidth;
      const ctx = canvas(width, width);
      if (!ctx) return;
      const at = { x: 0, y: 0, width: width * CARD_STAGE.firstmate };
      consoleAt(ctx, art, at, { face: "rest", now, look: 0, still });
    },
  };
}

function crewmateMark(host: HTMLElement, art: Art): Mark {
  const canvas = canvasOn(host);
  return {
    host,
    draw(now, still) {
      const width = host.clientWidth;
      // Room for the picture's height, which is more than its width.
      const ctx = canvas(width, Math.ceil(width * SHELL_SHAPE));
      if (ctx)
        cartridgeAt(ctx, art, { x: 0, y: 0, width: width * CARD_STAGE.crewmate }, still ? 0 : now);
    },
  };
}

/** The cartridge's way from the console to its slot, 0 to 1: up, across, down. */
export function sendoffPlace(along: number): { x: number; y: number } {
  const { console: from, cartridge: to, lift } = CARD_STAGE;
  const eased = along * along * (3 - 2 * along);
  return {
    x: from.x + (to.x - from.x) * eased,
    y: from.y + (to.y - from.y) * eased - lift * Math.sin(Math.PI * eased),
  };
}

function sendoffMark(host: HTMLElement, art: Art): Mark {
  const canvas = canvasOn(host);
  let start = Number.NaN;
  return {
    host,
    draw(now, still) {
      const width = host.clientWidth;
      const ctx = canvas(width, host.clientHeight);
      if (!ctx) return;
      if (Number.isNaN(start)) start = now + CARD_STAGE.sendoffDelayMs;
      const along = still ? 1 : Math.max(0, Math.min(1, (now - start) / CARD_STAGE.travelMs));
      const { slot, cartridge } = CARD_STAGE;
      const place = sendoffPlace(along);
      const film = along < 1 || still ? 0 : now;
      const at = { x: place.x * width, y: place.y * width, width: cartridge.width * width };
      const block = (inset: number, top: number, height: number, color: string) => {
        ctx.fillStyle = color;
        ctx.fillRect(
          (cartridge.x - slot.width / 2 + inset) * width,
          top * width,
          (slot.width - 2 * inset) * width,
          height * width,
        );
      };
      // The slot's back edge stands behind the cartridge and its front over its foot.
      block(0, slot.y - 0.025, 0.05, "#2b2530");
      // Until it leaves, the cartridge is inside the console.
      if (along > 0 && along < 0.35) cartridgeAt(ctx, art, at, film);
      const console = CARD_STAGE.console;
      consoleAt(
        ctx,
        art,
        { x: console.x * width, y: console.y * width, width: console.width * width },
        { face: "rest", now, look: along > 0 ? 2 : 0, still },
      );
      if (along >= 0.35) cartridgeAt(ctx, art, at, film);
      block(0, slot.y, slot.height, "#4b4152");
      block(0, slot.y, 0.012, "#6d5f76");
    },
  };
}

/** Whether a mark is drawn on screen: in the document, laid out and not hidden. */
function shown(host: HTMLElement): boolean {
  return host.offsetParent !== null && getComputedStyle(host).visibility !== "hidden";
}

/** Fills every stage mark in the document and runs them until the card goes. */
export function mountCardStage(doc: Document = document): void {
  const hosts = [...doc.querySelectorAll<HTMLElement>("[data-inf-stage]")];
  if (!hosts.length) return;
  for (const still of doc.querySelectorAll<HTMLElement>("[data-inf-stage-still]")) {
    still.style.display = "none";
  }
  const marks: Mark[] = [];
  // A still picture has no next frame to show a picture that arrives late.
  const art: Art = { console: load(consoleGm, () => run()), shells: load(shells, () => run()) };
  for (const host of hosts) {
    host.hidden = false;
    const kind = host.dataset.infStage;
    if (kind === "firstmate") marks.push(firstmateMark(host, art));
    else if (kind === "crewmate") marks.push(crewmateMark(host, art));
    else if (kind === "sendoff") marks.push(sendoffMark(host, art));
  }
  const inView = new Set<HTMLElement>(marks.map((mark) => mark.host));
  let raf = 0;
  const tick = () => {
    raf = 0;
    if (prefersReducedMotion()) return;
    const now = performance.now();
    for (const mark of marks) {
      if (inView.has(mark.host) && shown(mark.host)) mark.draw(now, false);
    }
    if (inView.size) raf = requestAnimationFrame(tick);
  };
  /** Moving, the next frame draws; reduced, every mark draws its one settled frame now. */
  const run = () => {
    if (prefersReducedMotion()) {
      cancelAnimationFrame(raf);
      raf = 0;
      const now = performance.now();
      for (const mark of marks) mark.draw(now, true);
    } else if (!raf && inView.size) raf = requestAnimationFrame(tick);
  };
  if (typeof IntersectionObserver === "function") {
    // Each mark pauses on its own while it is out of view.
    const watch = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        const host = entry.target as HTMLElement;
        if (entry.isIntersecting) inView.add(host);
        else inView.delete(host);
      }
      run();
    });
    for (const mark of marks) watch.observe(mark.host);
  }
  if (typeof ResizeObserver === "function") {
    new ResizeObserver(() => {
      if (prefersReducedMotion()) run();
    }).observe(doc.body);
  }
  window.matchMedia?.("(prefers-reduced-motion: reduce)").addEventListener?.("change", run);
  run();
}
