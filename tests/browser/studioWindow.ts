import type { DeviceView } from "@shared/devices";
import { SMALLEST_WINDOW } from "@shared/smallestWindow";
import { inject } from "vitest";
import { page } from "vitest/browser";
import type { StoryPush } from "../helpers/browserProvided";
import { type FakeBridge, fakeBridge } from "./bridge";
import { freshHome, subscribed } from "./freshHome";
import { openWindow } from "./window";

/**
 * The studio on the table round the GM (src/renderer/src/character/studio/),
 * read off the real far and near canvases, so a test exercises the real
 * wiring, loop and painter. The window boots on a fresh home and
 * then hears the very pushes the core sent as one helper went out and was
 * cancelled (`StudioStory`, tests/helpers/browserFreshHome.ts), and reads each
 * board the core read on the way. A test file draws one window, so each case
 * is a file of its own, as each was a fresh app.
 */

export type Paint = {
  /** Pixels carrying visible ink across both layers. */
  count: number;
  /** Summed channels over those pixels. */
  r: number;
  g: number;
  b: number;
  /** Centroid of the ink, canvas px. */
  x: number;
  y: number;
  digest: string;
};

function layers(): HTMLCanvasElement[] {
  return ["far", "near"].map((layer) => {
    const canvas = document.querySelector<HTMLCanvasElement>(
      `canvas[data-studio-layer="${layer}"]`,
    );
    if (!canvas) throw new Error(`studio ${layer} layer missing`);
    return canvas;
  });
}

export function paint(): Paint {
  const out = { count: 0, r: 0, g: 0, b: 0, x: 0, y: 0, digest: "" };
  for (const canvas of layers()) {
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("a studio layer has no 2d context");
    const { width, height } = canvas;
    const data = ctx.getImageData(0, 0, width, height).data;
    for (let i = 0; i < data.length; i += 4) {
      if ((data[i + 3] ?? 0) < 40) continue;
      const p = i / 4;
      out.count += 1;
      out.r += data[i] ?? 0;
      out.g += data[i + 1] ?? 0;
      out.b += data[i + 2] ?? 0;
      out.x += p % width;
      out.y += Math.floor(p / width);
    }
    out.digest += canvas.toDataURL("image/png");
  }
  if (out.count > 0) {
    out.x /= out.count;
    out.y /= out.count;
  }
  return out;
}

function replay(bridge: FakeBridge, push: StoryPush): void {
  switch (push.channel) {
    case "gm:event":
      bridge.push(push.channel, push.payload);
      break;
    case "gm:tasks":
      bridge.push(push.channel, push.payload);
      break;
    case "gm:tasks:delta":
      bridge.push(push.channel, push.payload);
      break;
  }
}

export type StudioWindow = {
  /** The helper goes out and goes idle, as the core told the window. */
  arrive(): void;
  cancel(): void;
  /** The window's bridge, for the answers and pushes a test adds to the story. */
  bridge: FakeBridge;
};

/**
 * Opens the window on a fresh home whose person connected a subscription,
 * as a launched app with a model is, with no studio yet.
 */
export async function openStudioWindow(): Promise<StudioWindow> {
  const story = inject("studioStory");
  const home = freshHome();
  const firstRun = home["gm:app:first-run"];
  if (!firstRun || typeof firstRun === "function")
    throw new Error("A fresh home answers its first run");
  let board = story.fresh;
  const bridge = fakeBridge({
    ...home,
    "gm:app:first-run": { ...firstRun, gateOpen: false },
    "gm:tasks:board": () => board,
  });
  await page.viewport(SMALLEST_WINDOW.width, SMALLEST_WINDOW.height);
  await openWindow(bridge);
  const play = (pushes: StoryPush[], after: typeof board) => {
    board = after;
    for (const push of pushes) replay(bridge, push);
  };
  return {
    arrive: () => play(story.arrive, story.staffed),
    cancel: () => play(story.cancel, story.dropped),
    bridge,
  };
}

/**
 * Opens the window with the story's idle helper at work on each of the
 * paired computers named in `staffed`, out of the `count` in reach:
 * `computer-1` to `computer-<count>`, in pairing order. A helper takes its
 * computer's name for its id.
 */
export async function openStudioOnComputers(count: number, staffed: string[]): Promise<void> {
  const { staffed: board } = inject("studioStory");
  const [task] = board.tasks;
  if (!task) throw new Error("The helpers story's board holds no helper");
  const devices = Array.from({ length: count }, (_, at): DeviceView => {
    const id = `computer-${at + 1}`;
    return {
      id,
      kind: "mac",
      name: `Computer ${at + 1}`,
      pairedAt: 1_700_000_000_000 + at,
      onThisMac: false,
      inReach: true,
      seenAt: 1_700_000_100_000,
      tasks: staffed.includes(id) ? 1 : 0,
      runs: [],
    };
  });
  const tasks = staffed.map((id) => ({ ...task, id, executionDeviceId: id }));
  await page.viewport(SMALLEST_WINDOW.width, SMALLEST_WINDOW.height);
  await openWindow(
    fakeBridge({
      ...subscribed(freshHome()),
      "gm:devices:list": () => devices,
      "gm:tasks:board": () => ({ ...board, tasks }),
    }),
  );
}
