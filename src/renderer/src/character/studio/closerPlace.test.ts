import { describe, expect, test } from "vitest";
import { closerPlace } from "./closerPlace";
import type { Box, SummaryRoom } from "./hover";

const room: SummaryRoom = { within: { left: 0, top: 40, right: 960, bottom: 500 }, avoid: [] };
const size = { width: 380, height: 300 };
const box = (left: number, top: number): Box => ({
  left,
  top,
  right: left + 80,
  bottom: top + 60,
});

describe("where a place's list opens", () => {
  test("beside what was pressed, toward the middle, so both show", () => {
    const left = box(100, 200);
    expect(closerPlace(left, size, room).x).toBeGreaterThan(left.right);
    const right = box(780, 200);
    expect(closerPlace(right, size, room).x + size.width).toBeLessThan(right.left);
  });

  test("always whole inside the open room, whatever was pressed and beside what keeps its place", () => {
    const panel = { left: 700, top: 0, right: 960, bottom: 640 };
    for (const avoid of [[], [panel]])
      for (let left = 0; left <= 880; left += 40)
        for (let top = 40; top <= 440; top += 40) {
          const { x, y, most } = closerPlace(box(left, top), size, { ...room, avoid });
          expect(x).toBeGreaterThan(0);
          expect(x + size.width).toBeLessThan(avoid.length ? panel.left : 960);
          expect(y).toBeGreaterThan(40);
          expect(y + Math.min(size.height, most)).toBeLessThan(500);
        }
  });

  test("above the line of facts, where one stands at the room's foot", () => {
    const { y, most } = closerPlace(box(440, 380), size, { ...room, foot: 440 });
    expect(y + Math.min(size.height, most)).toBeLessThan(440);
  });

  test("a list taller than the room says how much of it can show", () => {
    const { y, most } = closerPlace(box(440, 200), { width: 380, height: 900 }, room);
    expect(most).toBeLessThan(460);
    expect(y + most).toBeLessThan(500);
  });
});
