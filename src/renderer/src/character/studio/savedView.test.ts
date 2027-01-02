import { expect, test } from "vitest";
import { savedView, saveView } from "./savedView";

const storage = () => {
  const held = new Map<string, string>();
  return {
    held,
    getItem: (key: string) => held.get(key) ?? null,
    setItem: (key: string, value: string) => void held.set(key, value),
    removeItem: (key: string) => void held.delete(key),
  };
};
const room = { left: 0, right: 960, top: 80, bottom: 500 };

test("the board opens on the point it was left at, in a window of another size too", () => {
  const store = storage();
  saveView({ x: 200, y: 400, scale: 1.5 }, room, store);
  expect(savedView(room, store)).toEqual({ x: 200, y: 400, scale: 1.5 });
  const wide = { left: 100, right: 1900, top: 80, bottom: 900 };
  expect(savedView(wide, store)).toEqual({ x: 720, y: 600, scale: 1.5 });
});

test("a reset forgets it, and storage nobody can read shows the whole board", () => {
  const store = storage();
  saveView({ x: 200, y: 400, scale: 1.5 }, room, store);
  saveView(null, room, store);
  expect(store.held.size).toBe(0);
  for (const kept of ["", "{", "[1,2]", '[1,2,"3"]', "[1,2,0]", "null"]) {
    store.held.set("heygm.boardView", kept);
    expect(savedView(room, store), kept).toBeNull();
  }
  expect(savedView(room, null)).toBeNull();
});
