import { describe, expect, test } from "vitest";
import type { CrewMember, RosterFrame } from "../crew/roster";
import { jobPlaceOf, savedSteps } from "./places";
import { CartridgeTable } from "./table";

const mate = (id: string, over: Partial<CrewMember> = {}): CrewMember => ({
  id,
  status: "working",
  phase: "landed",
  leaveMode: null,
  wait: null,
  asks: false,
  stumbledAt: Number.NEGATIVE_INFINITY,
  seed: 0.3,
  ...over,
});
const crewed = (...crew: CrewMember[]): RosterFrame => ({ crew, links: [], working: 0, idle: 0 });
const table = () =>
  new CartridgeTable({
    placeOf: (id) => (id === "hero" ? "art" : "code"),
    stepsOf: () => 0,
    checks: () => false,
  });
/** Runs the table from `from` to `to` ms at 50 frames a second. */
function run(stage: CartridgeTable, frame: RosterFrame, from: number, to: number): void {
  for (let now = from; now <= to; now += 20) stage.arrange(frame, [], now, false);
}
const where = (stage: CartridgeTable, id: string) => {
  const cart = stage.shown().cartridges.find((shown) => shown.id === id);
  if (!cart) throw new Error(`${id} is not on the table`);
  return { x: Math.round(cart.x), y: Math.round(cart.y) };
};

describe("the cartridge table", () => {
  test("a cartridge that has arrived holds still while its crewmate works", () => {
    const stage = table();
    run(stage, crewed(mate("hero")), 0, 0);
    const first = where(stage, "hero");
    run(stage, crewed(mate("hero", { tier: "high" })), 20, 6000);
    expect(where(stage, "hero")).toEqual(first);
    expect(stage.shown().cartridges[0]).toMatchObject({ place: "art", look: "working" });
  });

  test("a new cartridge flies out of the console and lands in its slot", () => {
    const stage = table();
    run(stage, crewed(), 0, 100);
    const out = crewed(mate("hero", { phase: "spawning" }));
    run(stage, out, 120, 400);
    expect(stage.shown().cartridges[0]?.flying).not.toBeNull();
    run(stage, out, 420, 4000);
    const landed = stage.shown().cartridges[0];
    expect(landed?.flying).toBeNull();
    const seated = table();
    run(seated, crewed(mate("hero")), 0, 0);
    expect(where(stage, "hero")).toEqual(where(seated, "hero"));
  });

  test("it pops half out of its slot to ask, and rests in a tray", () => {
    const stage = table();
    run(stage, crewed(mate("hero")), 0, 0);
    const working = where(stage, "hero");
    run(stage, crewed(mate("hero", { status: "idle", asks: true })), 20, 60);
    expect(stage.shown().cartridges[0]?.look).toBe("asking");
    expect(Math.abs(where(stage, "hero").x - working.x)).toBeLessThan(3);
    expect(where(stage, "hero").y).toBeLessThan(working.y - 15);
    run(stage, crewed(mate("hero", { status: "idle" })), 80, 4000);
    expect(stage.shown().cartridges[0]?.look).toBe("resting");
    // The trays stand in the middle row, in front of the areas at the back.
    expect(where(stage, "hero").y).toBeGreaterThan(working.y + 80);
  });

  test("finished work goes home for a star; dropped work is put away without one", () => {
    const stage = table();
    run(stage, crewed(mate("hero"), mate("engine")), 0, 0);
    const leaving = crewed(
      mate("hero", { phase: "leaving", leaveMode: "home" }),
      mate("engine", { phase: "leaving", leaveMode: "away" }),
    );
    run(stage, leaving, 20, 300);
    expect(
      stage
        .shown()
        .cartridges.map((cart) => cart.id)
        .sort(),
    ).toEqual(["engine", "hero"]);
    run(stage, crewed(), 320, 5000);
    expect(stage.shown().cartridges).toEqual([]);
    expect(stage.stars).toBe(1);
  });

  test("one the crew no longer tells of, on another page of computers, goes without a star", () => {
    const stage = table();
    run(stage, crewed(mate("hero")), 0, 0);
    run(stage, crewed(), 20, 5000);
    expect(stage.shown().cartridges).toEqual([]);
    expect(stage.stars).toBe(0);
  });

  test("a failed turn shakes the cartridge where it stands, and a still table holds it", () => {
    const stage = table();
    run(stage, crewed(mate("hero")), 0, 0);
    const steady = where(stage, "hero").x;
    const failed = crewed(mate("hero", { stumbledAt: 100 }));
    const seen = new Set<number>();
    for (let now = 100; now < 700; now += 20) {
      stage.arrange(failed, [], now, false);
      seen.add(where(stage, "hero").x);
    }
    expect(seen.size).toBeGreaterThan(2);
    run(stage, failed, 700, 1000);
    expect(where(stage, "hero").x).toBe(steady);
    stage.arrange(crewed(mate("hero", { stumbledAt: 1000 })), [], 1050, true);
    expect(where(stage, "hero").x).toBe(steady);
  });

  test("a job left running still counts as work; a wait for checks does not", () => {
    const stage = table();
    run(stage, crewed(mate("hero", { wait: "job" })), 0, 0);
    expect(stage.shown().cartridges[0]?.look).toBe("working");
    run(stage, crewed(mate("hero", { wait: "checks" })), 20, 20);
    expect(stage.shown().cartridges[0]?.look).toBe("waiting");
  });

  test("a wait's arrow runs between its two cartridges, and goes when one of them does", () => {
    const stage = table();
    const both = crewed(mate("hero"), mate("engine"));
    const link = { kind: "wait" as const, fromId: "hero", toId: "engine" };
    const drawn = stage.arrange({ ...both, links: [link] }, [], 0, true);
    expect(drawn.links).toEqual([link]);
    expect(stage.shown().arrows).toMatchObject([
      { kind: "wait", from: { id: "hero" }, to: { id: "engine" } },
    ]);
    stage.arrange({ ...crewed(mate("hero")), links: [link] }, [], 10, true);
    expect(stage.shown().arrows).toEqual([]);
  });

  test("a still table shows every change at once", () => {
    const stage = table();
    stage.arrange(crewed(), [], 0, true);
    stage.arrange(crewed(mate("hero", { phase: "spawning" })), [], 10, true);
    expect(stage.shown().cartridges[0]?.flying).toBeNull();
    stage.arrange(crewed(mate("hero", { phase: "leaving", leaveMode: "home" })), [], 20, true);
    expect(stage.shown().cartridges).toEqual([]);
  });

  test("two in one place share it without standing on each other", () => {
    const stage = table();
    run(stage, crewed(mate("one"), mate("two")), 0, 0);
    expect(Math.abs(where(stage, "one").x - where(stage, "two").x)).toBeGreaterThan(30);
    const above = (id: string) => stage.nameTop(id, 1) ?? 0;
    expect(Math.abs(above("one") - above("two"))).toBeGreaterThan(15);
    expect(stage.shown().shared.size).toBe(0);
  });

  test("a packed place shows no names, and none stands on another", () => {
    const stage = table();
    const many = Array.from({ length: 48 }, (_, i) => mate(`m${i}`, { status: "idle" }));
    run(stage, crewed(...many), 0, 0);
    expect(stage.shown().shared.size).toBe(48);
    const spots = new Set(many.map(({ id }) => JSON.stringify(where(stage, id))));
    expect(spots.size).toBe(48);
  });

  test("the table grows for a crowd and shrinks again, and nobody who stays loses their seat", () => {
    const stage = table();
    const many = Array.from({ length: 14 }, (_, i) => mate(`m${i}`));
    run(stage, crewed(...many.slice(0, 3)), 0, 0);
    const small = stage.size();
    run(stage, crewed(...many), 20, 60);
    // On its way: the canvases already hold all of it.
    expect(stage.size().halfHeight).toBeLessThan(stage.box().height / 2);
    run(stage, crewed(...many), 80, 4000);
    const grown = stage.size();
    expect(grown.halfHeight * grown.halfWidth).toBeGreaterThan(small.halfHeight * small.halfWidth);
    const spots = new Set(many.map(({ id }) => JSON.stringify(where(stage, id))));
    expect(spots.size).toBe(14);
    expect(new Set(stage.shown().cartridges.map(({ small }) => small))).toEqual(new Set([false]));

    // The first ones go; the last ones move up into the box that stays.
    const left = many.slice(-2);
    run(stage, crewed(...left), 4020, 9000);
    expect(stage.size()).toEqual(small);
    for (const { id } of left) {
      const { x, y } = where(stage, id);
      expect(Math.abs(x)).toBeLessThan(small.halfWidth);
      expect(Math.abs(y)).toBeLessThan(small.halfHeight);
    }
  });

  test("the scene stays centred on the GM's console, side to side, however many are out", () => {
    const stage = table();
    for (const count of [0, 5, 40]) {
      const crew = Array.from({ length: count }, (_, i) => mate(`m${i}`));
      stage.arrange(crewed(...crew), [], 0, true);
      const { left, right } = stage.reach();
      expect(left).toBe(right);
      expect(stage.middle().x).toBe(left);
      expect(stage.box().width).toBe(left + right);
    }
  });
});

describe("what a task's own record says", () => {
  const tag = (name: string) => ({ id: name, name, by: "captain" as const });
  test("its tag names its kind of job; a check is a test; the rest is code", () => {
    expect(jobPlaceOf({ tags: [tag("urgent"), tag("Sound")] })).toBe("sound");
    expect(jobPlaceOf({ reviewOf: "other" })).toBe("tests");
    expect(jobPlaceOf({ tags: [tag("soundtrack")] })).toBe("code");
    expect(jobPlaceOf(undefined)).toBe("code");
  });
  test("the area the GM filed it under places it; the person's tag and a check win", () => {
    expect(jobPlaceOf({ area: "animation" })).toBe("animation");
    expect(jobPlaceOf({ area: "art", tags: [tag("Levels")] })).toBe("levels");
    expect(jobPlaceOf({ area: "art", reviewOf: "other" })).toBe("tests");
    expect(jobPlaceOf({ area: "an area of a later build" })).toBe("code");
  });
  test("a lamp is lit for each step the record holds", () => {
    const delivery = (facts: object) => ({ delivery: facts }) as Parameters<typeof savedSteps>[0];
    expect(savedSteps(undefined)).toBe(0);
    expect(savedSteps(delivery({ headSha: "abc" }))).toBe(1);
    expect(savedSteps(delivery({ headSha: "abc", reviewVerdict: "pass", ci: "green" }))).toBe(3);
    expect(savedSteps(delivery({ landedMode: "merge" }))).toBe(4);
  });
});
