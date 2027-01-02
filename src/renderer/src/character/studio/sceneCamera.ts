export type Point = { x: number; y: number };
export type Room = { left: number; right: number; top: number; bottom: number };
export type Camera = Point & { scale: number };
/** `rest` holds the whole scene, and the view goes no further out; `closest` is as near as it comes. */
export type CameraFrame = { rest: Camera; room: Room; scene: Room; closest: number };

const clamp = (value: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, value));

export function roomCenter(room: Room): Point {
  return { x: (room.left + room.right) / 2, y: (room.top + room.bottom) / 2 };
}

export function boundCamera(frame: CameraFrame, camera: Camera): Camera {
  const { rest, room, scene } = frame;
  const scale = clamp(camera.scale, rest.scale, Math.max(rest.scale, frame.closest));
  const axis = (
    value: number,
    seat: number,
    lo: number,
    hi: number,
    start: number,
    end: number,
  ) => {
    const first = lo - start * scale;
    const last = hi - end * scale;
    return first <= last ? clamp(seat, first, last) : clamp(value, last, first);
  };
  return {
    scale,
    x: axis(camera.x, rest.x, room.left, room.right, scene.left, scene.right),
    y: axis(camera.y, rest.y, room.top, room.bottom, scene.top, scene.bottom),
  };
}

export function zoomCamera(frame: CameraFrame, camera: Camera, scale: number, at: Point): Camera {
  const next = clamp(scale, frame.rest.scale, Math.max(frame.rest.scale, frame.closest));
  const ratio = next / camera.scale;
  return boundCamera(frame, {
    scale: next,
    x: at.x - (at.x - camera.x) * ratio,
    y: at.y - (at.y - camera.y) * ratio,
  });
}

export function keepCameraPoint(frame: CameraFrame, camera: Camera, previousRoom: Room): Camera {
  const from = roomCenter(previousRoom);
  const to = roomCenter(frame.room);
  const scale = clamp(camera.scale, frame.rest.scale, Math.max(frame.rest.scale, frame.closest));
  return boundCamera(frame, {
    scale,
    x: to.x - ((from.x - camera.x) * scale) / camera.scale,
    y: to.y - ((from.y - camera.y) * scale) / camera.scale,
  });
}

/** Whether this is the whole board as it stands untouched. */
export function atRest({ rest }: CameraFrame, camera: Camera): boolean {
  return (
    camera.scale <= rest.scale * 1.002 &&
    Math.abs(camera.x - rest.x) < 0.5 &&
    Math.abs(camera.y - rest.y) < 0.5
  );
}

export function sameRoom(a: Room, b: Room): boolean {
  return a.left === b.left && a.right === b.right && a.top === b.top && a.bottom === b.bottom;
}
