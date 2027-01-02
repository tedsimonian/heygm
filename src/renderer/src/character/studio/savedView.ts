import { type Camera, type CameraFrame, roomCenter } from "./sceneCamera";

// The view of the board a person chose, kept in this window's own storage so
// the board opens the way they left it. It is kept as the point of the scene
// at the room's middle, so it holds in a window of any size.

const KEY = "heygm.boardView";

type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;
function windowStorage(): Store | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

/** The kept view in this room; null shows the whole board. */
export function savedView(room: CameraFrame["room"], storage = windowStorage()): Camera | null {
  try {
    const kept: unknown = JSON.parse(storage?.getItem(KEY) ?? "null");
    if (!Array.isArray(kept) || kept.length !== 3 || !kept.every(Number.isFinite)) return null;
    const [x, y, scale] = kept as [number, number, number];
    if (scale <= 0) return null;
    const middle = roomCenter(room);
    return { x: middle.x - x * scale, y: middle.y - y * scale, scale };
  } catch {
    return null;
  }
}

export function saveView(
  camera: Camera | null,
  room: CameraFrame["room"],
  storage = windowStorage(),
): void {
  try {
    if (!camera) {
      storage?.removeItem(KEY);
      return;
    }
    const middle = roomCenter(room);
    const { x, y, scale } = camera;
    storage?.setItem(KEY, JSON.stringify([(middle.x - x) / scale, (middle.y - y) / scale, scale]));
  } catch {
    // Without storage the view lasts until the window closes.
  }
}
