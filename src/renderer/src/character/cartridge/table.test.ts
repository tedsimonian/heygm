import { describe, expect, test } from "vitest";
import type { RosterFrame, StudioGroup, StudioMember } from "../studio/roster";
import { twoLines } from "./figures";
import { jobPlaceOf, runsOf, savedSteps, shellOf } from "./places";
import { CartridgeTable, type Finished } from "./table";

const helper = (id: string, over: Partial<StudioMember> = {}): StudioMember => ({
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
const finished = (id: string): Finished => ({ id, place: "code", model: "Opus 5.6", think: 3 });
const staffed = (...studio: StudioMember[]): RosterFrame => ({
  studio,
  links: [],
  working: 0,
  idle: 0,
});
const table = (ports?: Map<string, number>) =>
  new CartridgeTable(
    {
      placeOf: (id) => (id === "hero" ? "art" : "code"),
      stepsOf: () => 0,
      checks: () => false,
      runsOn: () => ({ model: "Opus 5.6", think: 3 }),
    },
    ports,
  );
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
  test("a cartridge that has arrived holds still while its helper works", () => {
    const stage = table();
    run(stage, staffed(helper("hero")), 0, 0);
    const first = where(stage, "hero");
    run(stage, staffed(helper("hero", { tier: "high" })), 20, 6000);
    expect(where(stage, "hero")).toEqual(first);
    expect(stage.shown().cartridges[0]).toMatchObject({ place: "art", look: "working" });
  });

  test("a new cartridge flies out of the console and lands in its slot", () => {
    const stage = table();
    run(stage, staffed(), 0, 100);
    const out = staffed(helper("hero", { phase: "spawning" }));
    run(stage, out, 120, 400);
    expect(stage.shown().cartridges[0]?.flying).not.toBeNull();
    run(stage, out, 420, 4000);
    const landed = stage.shown().cartridges[0];
    expect(landed?.flying).toBeNull();
    const seated = table();
    run(seated, staffed(helper("hero")), 0, 0);
    expect(where(stage, "hero")).toEqual(where(seated, "hero"));
  });

  test("it pops half out of its slot to ask, and rests in the tray", () => {
    const stage = table();
    run(stage, staffed(helper("hero")), 0, 0);
    const working = where(stage, "hero");
    run(stage, staffed(helper("hero", { status: "idle", asks: true })), 20, 800);
    expect(stage.shown().cartridges[0]?.look).toBe("asking");
    expect(Math.abs(where(stage, "hero").x - working.x)).toBeLessThan(3);
    expect(where(stage, "hero").y).toBeLessThan(working.y - 15);
    run(stage, staffed(helper("hero", { status: "idle" })), 820, 4800);
    expect(stage.shown().cartridges[0]?.look).toBe("resting");
    // The tray stands in the middle row, behind the areas in front.
    expect(where(stage, "hero").y).toBeLessThan(working.y - 80);
  });

  test("finished work comes out of its slot and into the case; dropped work fades where it stands", () => {
    const stage = table();
    stage.finished = [finished("older")];
    run(stage, staffed(helper("hero"), helper("engine")), 0, 0);
    const leaving = staffed(
      helper("hero", { phase: "leaving", leaveMode: "home" }),
      helper("engine", { phase: "leaving", leaveMode: "away" }),
    );
    run(stage, leaving, 20, 300);
    expect(
      stage
        .shown()
        .cartridges.map((cart) => cart.id)
        .sort(),
    ).toEqual(["engine", "hero"]);
    // Told of as finished at once, and still on its way: the case counts only what lies in it.
    stage.finished = [finished("hero"), finished("older")];
    const slot = where(stage, "hero");
    run(stage, leaving, 320, 1600);
    expect(where(stage, "hero").x).toBe(slot.x);
    expect(where(stage, "hero").y).toBeLessThan(slot.y - 25);
    expect(stage.shown().cartridges).toMatchObject([{ id: "hero", look: "finished" }]);
    run(stage, staffed(), 1620, 2400);
    expect(stage.shown().cartridges[0]?.flying).not.toBeNull();
    expect(stage.shown().case).toMatchObject({ on: 1, lid: 1, count: 1 });
    run(stage, staffed(), 2420, 5000);
    expect(stage.shown().cartridges).toEqual([]);
    // Shut, it shows its new count, and then it is gone.
    expect(stage.shown().case).toMatchObject({ on: 1, lid: 0, count: 2 });
    expect(stage.shown().case.held.map(({ seat }) => seat)).toEqual([1, 0]);
    run(stage, staffed(), 5020, 6500);
    expect(stage.shown().case.on).toBe(0);
  });

  test("a task that comes back on its way to the case returns to its slot", () => {
    const stage = table();
    run(stage, staffed(helper("hero")), 0, 0);
    const slot = where(stage, "hero");
    run(stage, staffed(helper("hero", { phase: "leaving", leaveMode: "home" })), 20, 2600);
    expect(where(stage, "hero").x).not.toBe(slot.x);
    run(stage, staffed(helper("hero")), 2620, 8000);
    expect(where(stage, "hero")).toEqual(slot);
    expect(stage.shown().cartridges[0]?.look).toBe("working");
    expect(stage.shown().case).toMatchObject({ on: 0, lid: 0, count: 0 });
  });

  test("no case stands on the table until work is put away, and it shows the last eight", () => {
    const stage = table();
    stage.finished = Array.from({ length: 11 }, (_, i) => finished(`f${i}`));
    run(stage, staffed(helper("hero")), 0, 1000);
    expect(stage.shown().case.on).toBe(0);
    const leaving = staffed(helper("hero", { phase: "leaving", leaveMode: "home" }));
    run(stage, leaving, 1020, 3000);
    const { on, lid, count, held } = stage.shown().case;
    expect({ on, lid, count, seats: new Set(held.map(({ seat }) => seat)).size }).toEqual({
      on: 1,
      lid: 1,
      count: 11,
      seats: 8,
    });
    // With reduced motion it does not come at all.
    stage.arrange(leaving, [], 3020, true);
    expect(stage.shown().case.on).toBe(0);
  });

  test("a cartridge keeps its model and its plus signs when the board no longer names its task", () => {
    const stage = table();
    run(stage, staffed(helper("hero")), 0, 0);
    stage.facts = { ...stage.facts, runsOn: () => null };
    run(stage, staffed(helper("hero", { phase: "leaving", leaveMode: "home" })), 20, 400);
    expect(stage.shown().cartridges[0]).toMatchObject({ model: "Opus 5.6", think: 3 });
  });

  test("one the studio no longer tells of, on another page of computers, goes at once and into no case", () => {
    const stage = table();
    run(stage, staffed(helper("hero")), 0, 0);
    run(stage, staffed(), 20, 5000);
    expect(stage.shown().cartridges).toEqual([]);
    expect(stage.shown().case).toMatchObject({ lid: 0, count: 0 });
  });

  test("a failed turn shakes the cartridge where it stands, and a still table holds it", () => {
    const stage = table();
    run(stage, staffed(helper("hero")), 0, 0);
    const steady = where(stage, "hero").x;
    const failed = staffed(helper("hero", { stumbledAt: 100 }));
    const seen = new Set<number>();
    for (let now = 100; now < 700; now += 20) {
      stage.arrange(failed, [], now, false);
      seen.add(where(stage, "hero").x);
    }
    expect(seen.size).toBeGreaterThan(2);
    run(stage, failed, 700, 1000);
    expect(where(stage, "hero").x).toBe(steady);
    stage.arrange(staffed(helper("hero", { stumbledAt: 1000 })), [], 1050, true);
    expect(where(stage, "hero").x).toBe(steady);
  });

  test("a job left running still counts as work; a wait for checks looks like the check it is", () => {
    const stage = table();
    run(stage, staffed(helper("hero", { wait: "job" })), 0, 0);
    expect(stage.shown().cartridges[0]?.look).toBe("working");
    run(stage, staffed(helper("hero", { wait: "checks" })), 20, 20);
    expect(stage.shown().cartridges[0]?.look).toBe("checking");
    run(stage, staffed(helper("hero", { wait: "batch" })), 40, 40);
    expect(stage.shown().cartridges[0]?.look).toBe("waiting");
  });

  test("a wait's arrow runs between its two cartridges, and goes when one of them does", () => {
    const stage = table();
    const both = staffed(helper("hero"), helper("engine"));
    const link = { kind: "wait" as const, fromId: "hero", toId: "engine" };
    const drawn = stage.arrange({ ...both, links: [link] }, [], 0, true);
    expect(drawn.links).toEqual([link]);
    expect(stage.shown().arrows).toMatchObject([
      { kind: "wait", from: { id: "hero" }, to: { id: "engine" } },
    ]);
    stage.arrange({ ...staffed(helper("hero")), links: [link] }, [], 10, true);
    expect(stage.shown().arrows).toEqual([]);
  });

  test("a still table shows every change at once", () => {
    const stage = table();
    stage.arrange(staffed(), [], 0, true);
    stage.arrange(staffed(helper("hero", { phase: "spawning" })), [], 10, true);
    expect(stage.shown().cartridges[0]?.flying).toBeNull();
    stage.arrange(staffed(helper("hero", { phase: "leaving", leaveMode: "home" })), [], 20, true);
    expect(stage.shown().cartridges).toEqual([]);
  });

  test("two in one place share it without standing on each other", () => {
    const stage = table();
    run(stage, staffed(helper("one"), helper("two")), 0, 0);
    expect(Math.abs(where(stage, "one").x - where(stage, "two").x)).toBeGreaterThan(30);
  });

  test("a packed place shows what it has room for, and counts the rest", () => {
    const stage = table();
    const many = Array.from({ length: 48 }, (_, i) => helper(`m${i}`, { status: "idle" }));
    run(stage, staffed(...many), 0, 0);
    const { cartridges, piles } = stage.shown();
    expect(new Set(cartridges.map(({ x, y }) => `${x},${y}`)).size).toBe(8);
    expect(piles.get("tray")).toBe(40);
    expect(stage.said()).toEqual([
      { key: "tray", helpers: many.map(({ id }) => ({ id, asks: false })) },
    ]);
    // Every one of them is still somewhere to point at.
    for (const { id } of many)
      expect(cartridges.some((cart) => cart.id === id) || stage.insideAt(id) !== null, id).toBe(
        true,
      );
  });

  test("one that asks from the pile takes the place of one that does not", () => {
    const stage = table();
    const many = Array.from({ length: 14 }, (_, i) => helper(`m${i}`));
    run(stage, staffed(...many), 0, 0);
    expect(stage.insideAt("m13")).not.toBeNull();
    const asking = many.map((one) => (one.id === "m13" ? { ...one, asks: true } : one));
    run(stage, staffed(...asking), 20, 4000);
    expect(stage.shown().cartridges.find(({ id }) => id === "m13")?.look).toBe("asking");
    expect(stage.shown().cartridges).toHaveLength(9);
    expect(stage.said()[0]?.helpers[0]).toEqual({ id: "m13", asks: true });
  });

  test("a low window shows fewer, and the number grows by what is hidden", () => {
    const stage = table();
    stage.room = { width: 960, height: 392 };
    const many = Array.from({ length: 14 }, (_, i) => helper(`m${i}`));
    stage.arrange(staffed(...many), [], 0, true);
    expect(stage.shown().cartridges).toHaveLength(6);
    expect(stage.shown().piles.get("code")).toBe(8);
    expect(stage.spots(1).filter(({ kind }) => kind === "pile")).toHaveLength(1);
  });

  test("the table grows for a crowd and shrinks again, and nobody who stays loses their seat", () => {
    const stage = table();
    const many = Array.from({ length: 9 }, (_, i) => helper(`m${i}`));
    run(stage, staffed(...many.slice(0, 3)), 0, 0);
    const small = stage.size();
    run(stage, staffed(...many), 20, 60);
    // On its way: the canvases already hold all of it.
    expect(stage.size().halfHeight).toBeLessThan(stage.box().height / 2);
    run(stage, staffed(...many), 80, 4000);
    const grown = stage.size();
    expect(grown.halfHeight * grown.halfWidth).toBeGreaterThan(small.halfHeight * small.halfWidth);
    const spots = new Set(many.map(({ id }) => JSON.stringify(where(stage, id))));
    expect(spots.size).toBe(9);
    expect(new Set(stage.shown().cartridges.map(({ small }) => small))).toEqual(new Set([false]));

    // The first ones go; the last ones move up into the box that stays.
    const left = many.slice(-2);
    run(stage, staffed(...left), 4020, 9000);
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
      const studio = Array.from({ length: count }, (_, i) => helper(`m${i}`));
      stage.arrange(staffed(...studio), [], 0, true);
      const { left, right } = stage.reach();
      expect(left).toBe(right);
      // The canvases hold the glow past its edge too, the same on both sides.
      expect(stage.middle().x).toBeGreaterThanOrEqual(left);
      expect(stage.box().width).toBe(2 * stage.middle().x);
    }
  });
});

describe("the other computers on the table", () => {
  const peers = (count: number, off: readonly number[] = []): StudioGroup[] =>
    Array.from({ length: count }, (_, n) => ({
      id: `c${n}`,
      name: `Computer ${n}`,
      reachable: !off.includes(n),
    }));
  /** The same as `run`, with computers on the page. */
  function runWith(
    stage: CartridgeTable,
    frame: RosterFrame,
    others: StudioGroup[],
    from: number,
    to: number,
  ): void {
    for (let now = from; now <= to; now += 20) stage.arrange(frame, others, now, false);
  }

  test("up to four show their boards, one more and all are consoles you press", () => {
    const closed = (count: number, height = 800) => {
      const stage = table();
      stage.room = { width: 1440, height };
      stage.arrange(staffed(), peers(count), 0, true);
      return stage.shown().boards.map((board) => board.closed);
    };
    expect(closed(4)).toEqual([false, false, false, false]);
    expect(closed(5)).toEqual([true, true, true, true, true]);
    // The smallest window has no height for a board behind the table and one before it.
    expect(closed(3, 392)).toEqual([false, false, false]);
    expect(closed(4, 392)).toEqual([true, true, true, true]);
  });

  test("one that goes off goes dark first and then lets go of its cable, and the same in reverse", () => {
    const stage = table();
    runWith(stage, staffed(), peers(1), 0, 2000);
    const now = () => stage.shown().boards[0];
    expect(now()).toMatchObject({ on: 1, plugged: 1 });
    runWith(stage, staffed(), peers(1, [0]), 2020, 2420);
    expect(now()).toMatchObject({ on: 0, plugged: 1 });
    runWith(stage, staffed(), peers(1, [0]), 2440, 5000);
    expect(now()?.plugged).toBeLessThan(1);
    runWith(stage, staffed(), peers(1), 5020, 5300);
    expect(now()?.on).toBe(0);
    runWith(stage, staffed(), peers(1), 5320, 8000);
    expect(now()).toMatchObject({ on: 1, plugged: 1 });
  });

  test("a computer's helpers are counted at its own place, inside its console too", () => {
    const away = helper("far", { computerId: "c2" });
    for (const count of [3, 6]) {
      const stage = table();
      stage.arrange(staffed(helper("near"), away), peers(count), 0, true);
      const said = new Map(stage.said().map(({ key, helpers }) => [key, helpers]));
      expect(said.get("@c2")).toEqual([{ id: "far", asks: false }]);
      expect(said.get("code")).toEqual([{ id: "near", asks: false }]);
      expect(said.get("@c0")).toEqual([]);
      expect(stage.insideAt("far") !== null).toBe(count === 6);
    }
  });

  test("every area and every computer is a place to press, and no two computers' names touch", () => {
    for (const count of [0, 4, 10]) {
      const stage = table();
      stage.room = { width: 960, height: 392 };
      stage.arrange(staffed(helper("one", { status: "idle" })), peers(count), 0, true);
      const scale = stage.shown().plan.get("fit")?.[0] ?? 1;
      const spots = stage.spots(scale);
      const of = (kind: string) => spots.filter((spot) => spot.kind === kind);
      expect(of("area")).toHaveLength(10);
      expect(of("tray")).toHaveLength(1);
      expect(of("computer")).toHaveLength(count);
      expect(new Set(spots.map(({ key }) => key)).size).toBe(spots.length);
      for (const [index, one] of of("computer").entries())
        for (const other of of("computer").slice(index + 1))
          expect(
            Math.abs(one.name.x - other.name.x) * scale > 100 ||
              Math.abs(one.name.y - other.name.y) * scale > 26,
            `${one.key} and ${other.key} of ${count}`,
          ).toBe(true);
    }
  });
});

describe("the side a computer plugs in at", () => {
  const peer = (id: string): StudioGroup => ({ id, name: id, reachable: true });
  test("stays its own when it comes back, and on the table that comes after", () => {
    const ports = new Map<string, number>();
    const sideOf = (stage: CartridgeTable, id: string) =>
      stage.spots(1).find(({ key }) => key === `@${id}`)?.name;
    const before = table(ports);
    before.arrange(staffed(), [peer("one"), peer("two")], 0, true);
    const two = sideOf(before, "two");
    const after = table(ports);
    after.arrange(staffed(), [peer("two")], 0, true);
    after.arrange(staffed(), [peer("two"), peer("one")], 20, true);
    expect(sideOf(after, "two")).toEqual(two);
    expect(ports.get("one")).not.toBe(ports.get("two"));
  });
});

describe("what a task's own record says", () => {
  const tag = (name: string) => ({ id: name, name, by: "person" as const });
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
  test("its family of work picks the shell, and what names no job has the plain one", () => {
    expect([shellOf("story"), shellOf("ui")]).toEqual([0, 0]);
    expect([shellOf("sound"), shellOf("art"), shellOf("code"), shellOf(null)]).toEqual([
      1, 2, 3, 4,
    ]);
  });
  test("the plus signs say how hard it thinks, and none stand without a model or a level", () => {
    const signs = (level: string, model: string | null = "claude/opus") =>
      runsOf({ model, reasoning: { level } } as Parameters<typeof runsOf>[0], () => "Opus 5.6");
    expect(
      ["off", "default", "minimal", "low", "medium", "high", "xhigh", "max"].map(
        (level) => signs(level).think,
      ),
    ).toEqual([0, 0, 1, 1, 2, 3, 4, 5]);
    expect(signs("high", null)).toEqual({ model: "", think: 0 });
    expect(runsOf(undefined, String)).toEqual({ model: "", think: 0 });
  });
  test("a model's name breaks into two lines at a space, or at a hyphen when it has none", () => {
    expect(twoLines("Opus 5.6")).toEqual(["Opus", "5.6"]);
    expect(twoLines("Gemini 4 Neon")).toEqual(["Gemini", "4 Neon"]);
    expect(twoLines("qwen4-coder-480b")).toEqual(["qwen4-", "coder-480b"]);
    expect(twoLines("Luna")).toEqual(["Luna"]);
    expect(twoLines(" ")).toEqual([]);
  });
  test("a lamp is lit for each step the record holds", () => {
    const delivery = (facts: object) => ({ delivery: facts }) as Parameters<typeof savedSteps>[0];
    expect(savedSteps(undefined)).toBe(0);
    expect(savedSteps(delivery({ headSha: "abc" }))).toBe(1);
    expect(savedSteps(delivery({ headSha: "abc", reviewVerdict: "pass", ci: "green" }))).toBe(3);
    expect(savedSteps(delivery({ landedMode: "merge" }))).toBe(4);
  });
});
