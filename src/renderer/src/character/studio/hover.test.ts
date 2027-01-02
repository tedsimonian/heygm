import { describe, expect, it } from "vitest";
import {
  inStudioZone,
  placeKeySummary,
  placeRowSummary,
  placeStudioSummary,
  STUDIO_HOVER,
  type SummaryRoom,
  studioHit,
  studioHitRadius,
} from "./hover";

const helper = (id: string, x: number, y: number, extra = {}) => ({
  id,
  x,
  y,
  size: 25,
  phase: "landed" as const,
  ...extra,
});

// The person's asks: the stage slows when the pointer comes close to the
// studio, and only then.
describe("the slow zone", () => {
  const studio = [helper("a", 200, 0), helper("b", -200, 40)];
  const margin = STUDIO_HOVER.zoneMarginPx;

  it("is round each helper, not the air between them", () => {
    expect(inStudioZone(studio, 200 + margin, 0)).toBe(true);
    expect(inStudioZone(studio, 200 + margin + 1, 0)).toBe(false);
    expect(inStudioZone(studio, -200, 40)).toBe(true);
    expect(inStudioZone(studio, 0, 0)).toBe(margin >= 200);
  });

  it("covers every point that would take the pointer, at any fit", () => {
    for (const scale of [0.4, 0.75, 1]) {
      const radius = studioHitRadius(25, scale);
      for (let k = 0; k < 8; k++) {
        const x = 200 * scale + radius * Math.cos((k * Math.PI) / 4);
        const y = radius * Math.sin((k * Math.PI) / 4);
        expect(inStudioZone(studio, x, y, scale)).toBe(true);
      }
    }
  });

  it("does not exist with nobody out, nor round one that is leaving", () => {
    expect(inStudioZone([], 0, 0)).toBe(false);
    expect(inStudioZone([helper("a", 0, 0, { phase: "leaving" })], 0, 0)).toBe(false);
  });
});

describe("the helper under the pointer", () => {
  it("acquires within half the glyph plus the pad, never less than the minimum", () => {
    expect(studioHitRadius(25)).toBe(20.5);
    expect(studioHitRadius(12)).toBe(STUDIO_HOVER.minPx);
    expect(studioHitRadius(30, 0.5)).toBe(STUDIO_HOVER.minPx);
    const studio = [helper("a", 100, 0)];
    expect(studioHit(studio, 120.5, 0)).toBe("a");
    expect(studioHit(studio, 121, 0)).toBeNull();
    expect(studioHit(studio, 100, -20)).toBe("a");
  });
  it("measures in screen pixels when the formation is fitted", () => {
    const studio = [helper("a", 200, 0)];
    // Painted at 150 px from the centre; the glyph is 18.75 px there.
    expect(studioHit(studio, 150, 0, 0.75)).toBe("a");
    expect(studioHit(studio, 200, 0, 0.75)).toBeNull();
    expect(studioHit(studio, 150 + studioHitRadius(25, 0.75), 0, 0.75)).toBe("a");
  });
  it("sticks to the held helper out to its release radius, then lets go", () => {
    const studio = [helper("a", 0, 0)];
    const release = 20.5 * STUDIO_HOVER.release;
    expect(studioHit(studio, 30, 0, 1, "a")).toBe("a");
    expect(studioHit(studio, release, 0, 1, "a")).toBe("a");
    expect(studioHit(studio, release + 0.1, 0, 1, "a")).toBeNull();
    // The same spot does not acquire it in the first place.
    expect(studioHit(studio, 30, 0)).toBeNull();
  });
  it("prefers the nearer centre", () => {
    const studio = [helper("left", -10, 0), helper("right", 10, 0)];
    expect(studioHit(studio, 4, 0)).toBe("right");
    expect(studioHit(studio, -4, 0)).toBe("left");
  });
  it("reaches a cartridge packed among others only as far as its own reach", () => {
    const studio = [helper("a", 0, 0, { reach: 6 })];
    expect(studioHit(studio, 6, 0)).toBe("a");
    expect(studioHit(studio, 7, 0)).toBeNull();
  });
  it("hands over to a neighbour only once the pointer has left the held one", () => {
    const studio = [helper("a", 0, 0), helper("b", 45, 0)];
    // Inside both: the held one keeps it.
    expect(studioHit(studio, 20, 0, 1, "a")).toBe("a");
    // Past a's acquire radius but still inside its release radius, on b.
    expect(studioHit(studio, 26, 0, 1, "a")).toBe("b");
  });
  it("never lands on a departing helper", () => {
    expect(studioHit([helper("a", 0, 0, { phase: "leaving" })], 0, 0)).toBeNull();
    expect(studioHit([helper("a", 0, 0, { phase: "leaving" })], 0, 0, 1, "a")).toBeNull();
  });
  it("lets go when the held helper is no longer there", () => {
    expect(studioHit([], 0, 0, 1, "gone")).toBeNull();
    expect(studioHit([helper("b", 0, 0)], 0, 0, 1, "gone")).toBe("b");
  });
});

describe("where the summary sits", () => {
  const panel = { width: 240, height: 110 };
  const within = { left: -600, top: -340, right: 600, bottom: 260 };
  const roomy: SummaryRoom = { within, avoid: [] };
  const reach = 16;
  const lead = STUDIO_HOVER.leadPx;
  const around = (x: number, y: number) => ({
    left: x - reach,
    top: y - reach,
    right: x + reach,
    bottom: y + reach,
  });
  const place = (x: number, y: number, room = roomy, clear = around(x, y)) => {
    const at = placeStudioSummary({ x, y }, reach, clear, panel, room);
    expect(at, "This geometry has space for the summary").not.toBeNull();
    if (!at) throw new Error("The summary has no placement");
    return at;
  };
  const inside = (at: { x: number; y: number }, box = within) =>
    at.x >= box.left &&
    at.x + panel.width <= box.right &&
    at.y >= box.top &&
    at.y + panel.height <= box.bottom;

  it("sits beside the helper on the side away from the character, level with it", () => {
    expect(place(150, -40)).toMatchObject({ x: 150 + reach + lead, y: -95 });
    expect(place(-150, 40)).toMatchObject({ x: -150 - reach - lead - 240, y: -15 });
  });
  it("joins the brackets to the panel with a level hairline", () => {
    const right = place(150, -40);
    expect(right.line.x).toBeCloseTo(150 + reach);
    expect(right.line.y).toBeCloseTo(-40);
    expect(right.line.length).toBeCloseTo(lead);
    expect(right.line.angle).toBeCloseTo(0);
    const left = place(-150, 40);
    expect(left.line.x).toBeCloseTo(-150 - reach);
    expect(Math.abs(left.line.angle)).toBeCloseTo(Math.PI);
  });
  it("clears the helper's name as well as its brackets", () => {
    const named = { left: 86, top: -76, right: 214, bottom: -24 };
    const at = place(150, -40, roomy, named);
    expect(at.x).toBe(214 + lead);
    // The hairline still starts at the brackets and runs under the name.
    expect(at.line.x).toBeCloseTo(150 + reach);
    expect(at.line.length).toBeCloseTo(214 + lead - 150 - reach);
  });
  it("stays level with the helper as far as the window allows", () => {
    const low = place(150, 240);
    expect(low.y).toBe(within.bottom - panel.height);
    expect(low.line.length).toBeCloseTo(lead);
    expect(place(150, -330).y).toBe(within.top);
  });
  it("goes under or over the helper, away from the character, when beside it has no room", () => {
    const narrow = { within: { ...within, left: -150, right: 150 }, avoid: [] };
    const under = place(120, 100, narrow);
    expect(under).toMatchObject({ x: -90, y: 100 + reach + lead });
    expect(under.line.angle).toBeCloseTo(Math.PI / 2);
    const over = place(-120, -100, narrow);
    expect(over).toMatchObject({ x: -150, y: -100 - reach - lead - 110 });
    // Under has no room near the input: over it instead.
    expect(place(120, 200, narrow)).toMatchObject({ x: -90, y: 200 - reach - lead - 110 });
    for (const at of [under, over]) expect(inside(at, narrow.within)).toBe(true);
  });
  it("never sits under a rail's panel", () => {
    // A tall panel docked on the right: beside has no room, over does.
    const docked = { within, avoid: [{ left: 300, top: -340, right: 600, bottom: 40 }] };
    expect(place(150, -40, docked)).toMatchObject({ x: 30, y: -40 - reach - lead - 110 });
    // Over and under are taken too: the character's side is what is left.
    const boxed = {
      within,
      avoid: [
        { left: 170, top: -340, right: 600, bottom: 260 },
        { left: 140, top: -340, right: 600, bottom: -60 },
        { left: 140, top: -20, right: 600, bottom: 260 },
      ],
    };
    expect(place(150, -40, boxed)).toMatchObject({ x: 150 - reach - lead - 240, y: -95 });
  });
  it("reports no clear place for the minimum-height dependency-and-plan summary", () => {
    // Inputs read from the real paired-computer fixture at minimum height:
    // formation-relative boxes and the dependency-and-plan summary's size.
    const anchor = {
      x: 130.4091796875,
      y: 9.787103271484398,
    };
    const targetReach = 13.6953125;
    const clear = {
      left: 116.7138671875,
      right: 144.1044921875,
      top: -14.4200439453125,
      bottom: 23.482415771484398,
    };
    const summary = { width: STUDIO_HOVER.maxWidthPx, height: 290 };
    const room: SummaryRoom = {
      within: {
        left: -472,
        right: 472,
        top: -226,
        bottom: 282,
      },
      avoid: [
        {
          left: -476,
          right: -184,
          top: -46,
          bottom: 346,
        },
        {
          left: 184,
          right: 476,
          top: -230,
          bottom: 346,
        },
      ],
    };
    expect(placeStudioSummary(anchor, targetReach, clear, summary, room)).toBeNull();
    // The chosen overlay drops only the rail obstacles, keeping the same
    // window bounds and clearance around the helper and its name.
    const overlay = placeStudioSummary(anchor, targetReach, clear, summary, { ...room, avoid: [] });
    expect(overlay).not.toBeNull();
    if (!overlay) throw new Error("The overlay has no window-contained placement");
    expect(overlay.x).toBeGreaterThanOrEqual(room.within.left);
    expect(overlay.x + summary.width).toBeLessThanOrEqual(room.within.right);
    expect(overlay.y).toBeGreaterThanOrEqual(room.within.top);
    expect(overlay.y + summary.height).toBeLessThanOrEqual(room.within.bottom);
  });
  it("still lands inside the window when nowhere has room", () => {
    const tiny = { within: { left: -100, top: -60, right: 100, bottom: 60 }, avoid: [] };
    const at = place(40, 0, tiny);
    expect(at.x).toBe(-100);
    expect(at.y).toBe(-55);
  });
});

describe("where a Tasks row's summary sits", () => {
  // A 1200 x 800 window under a 40 px top bar, with the Tasks panel in the
  // right rail and the summary 240 x 110.
  const window = { left: 0, top: 40, right: 1200, bottom: 800 };
  const rightPanel = { left: 900, right: 1180 };
  const panel = { width: 240, height: 110 };
  const lead = STUDIO_HOVER.leadPx;
  const row = (top: number) => ({ top, bottom: top + 26 });

  it("sits outside the panel on the stage's side, centred on the row, its hairline across the lead", () => {
    const at = placeRowSummary(row(300), rightPanel, panel, { within: window, avoid: [] });
    expect(at).toMatchObject({ x: 900 - lead - 240, y: 313 - 55 });
    expect(at.line).toMatchObject({ x: 900, y: 313, length: lead });
    expect(at.line.angle).toBeCloseTo(Math.PI);
    // A panel in the left rail opens it on the right.
    const left = placeRowSummary(row(300), { left: 20, right: 300 }, panel, {
      within: window,
      avoid: [],
    });
    expect(left).toMatchObject({ x: 300 + lead, y: 258 });
    expect(left.line).toMatchObject({ x: 300, y: 313, length: lead, angle: 0 });
  });

  it("stays under the top bar and inside the window, its hairline still reaching the row", () => {
    const top = placeRowSummary(row(44), rightPanel, panel, { within: window, avoid: [] });
    expect(top.y).toBe(40);
    const bottom = placeRowSummary(row(770), rightPanel, panel, { within: window, avoid: [] });
    expect(bottom.y).toBe(800 - 110);
    expect(bottom.line).toMatchObject({ x: 900, y: 783, length: lead });
  });

  it("rises above the input where the input is in the way", () => {
    const input = { left: 500, top: 700, right: 800, bottom: 790 };
    const at = placeRowSummary(row(700), rightPanel, panel, { within: window, avoid: [input] });
    expect(at).toMatchObject({ x: 646, y: 700 - 110 });
    // The hairline climbs from the row's middle to the summary's corner.
    expect(at.line.x).toBe(900);
    expect(at.line.y).toBe(713);
    expect(at.line.angle).toBeLessThan(-Math.PI / 2);
  });

  it("takes the other side where something fills the stage's side from top to bottom", () => {
    const within = { left: 0, top: 40, right: 1000, bottom: 800 };
    const tall = { left: 200, top: 0, right: 500, bottom: 800 };
    const at = placeRowSummary(row(300), { left: 500, right: 700 }, panel, {
      within,
      avoid: [tall],
    });
    expect(at).toMatchObject({ x: 700 + lead, y: 258 });
    expect(at.line).toMatchObject({ x: 700, y: 313, length: lead, angle: 0 });
  });

  it("still lands inside the window when neither side has room", () => {
    const tiny = { left: 0, top: 40, right: 400, bottom: 800 };
    const at = placeRowSummary(row(300), { left: 120, right: 380 }, panel, {
      within: tiny,
      avoid: [],
    });
    expect(at.x).toBeGreaterThanOrEqual(0);
    expect(at.x + 240).toBeLessThanOrEqual(400);
  });
});

describe("where a task key's summary sits", () => {
  // A 1200 x 800 window under a 40 px top bar, a card in the middle with a
  // key on one of its lines, and the summary 240 x 110.
  const window = { left: 0, top: 40, right: 1200, bottom: 800 };
  const card = { left: 400, right: 800 };
  const panel = { width: 240, height: 110 };
  const lead = STUDIO_HOVER.leadPx;
  const key = { left: 520, top: 300, right: 580, bottom: 318 };

  it("sits beside the card, level with the key, its hairline from the card's edge on the key's line", () => {
    const at = placeKeySummary(key, card, panel, { within: window, avoid: [] });
    expect(at).toMatchObject({ x: 800 + lead, y: 309 - 55 });
    expect(at.line).toMatchObject({ x: 800, y: 309, length: lead, angle: 0 });
  });

  it("takes the card's other side where a rail fills this one", () => {
    const rail = { left: 820, top: 40, right: 1200, bottom: 800 };
    const at = placeKeySummary(key, card, panel, { within: window, avoid: [rail] });
    expect(at).toMatchObject({ x: 400 - lead - 240, y: 254 });
    expect(at.line).toMatchObject({ x: 400, y: 309, length: lead });
    expect(at.line.angle).toBeCloseTo(Math.PI);
  });

  it("sits under the key's line where neither side of the card has room, never over the key", () => {
    const narrow = { left: 0, top: 40, right: 820, bottom: 800 };
    const wide = { left: 10, right: 810 };
    const at = placeKeySummary(key, wide, panel, { within: narrow, avoid: [] });
    expect(at).toMatchObject({ x: 550 - 120, y: 318 + lead });
    // The hairline drops from the key's foot to the summary.
    expect(at.line).toMatchObject({ x: 550, y: 318, length: lead });
    expect(at.line.angle).toBeCloseTo(Math.PI / 2);
    // With the input under the key, it sits over the key's line instead.
    const input = { left: 0, top: 400, right: 820, bottom: 800 };
    const over = placeKeySummary(key, wide, panel, { within: narrow, avoid: [input] });
    expect(over).toMatchObject({ x: 430, y: 300 - lead - 110 });
    expect(over.line).toMatchObject({ x: 550, y: 300, length: lead });
  });
});
