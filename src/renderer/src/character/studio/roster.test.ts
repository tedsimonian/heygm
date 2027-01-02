import type { DeviceView } from "@shared/devices";
import { describe, expect, it } from "vitest";
import { PORTS } from "../cartridge/peers";
import {
  AWAY_MS,
  COMPUTERS_PER_PAGE,
  HOME_COMPUTER,
  HOME_MS,
  SPAWN_MS,
  STAGGER_MS,
  StudioRoster,
} from "./roster";

const device = (id: string, patch: Partial<DeviceView> = {}): DeviceView => ({
  id,
  kind: "work",
  name: `Computer ${id}`,
  pairedAt: 1,
  inReach: true,
  ...patch,
});

/** A helper that was already out on `computer` when the window opened. */
function seat(roster: StudioRoster, id: string, computer: string | null = null): void {
  roster.setPlacement(id, computer);
  roster.spawn(id, "working", 0, true, "high");
}

const ids = (roster: StudioRoster, now: number) => roster.update(now).studio.map((c) => c.id);

describe("who is out", () => {
  it("sends starts at once out one after the other, and the GM answers each", () => {
    const roster = new StudioRoster();
    roster.spawn("a", "working", 0);
    roster.spawn("b", "working", 0);
    expect(ids(roster, 0)).toEqual(["a"]);
    expect(roster.takeMove()).toBe(true);
    expect(roster.takeMove()).toBe(false);
    // Both count from the start, though one is still to go out.
    expect(roster.update(1)).toMatchObject({ working: 2, idle: 0 });
    expect(ids(roster, STAGGER_MS)).toEqual(["a", "b"]);
    expect(roster.takeMove()).toBe(true);
    const phases = () => roster.update(SPAWN_MS).studio.map((c) => c.phase);
    expect(phases()).toEqual(["landed", "spawning"]);
  });

  it("has everyone in place at once under reduced motion", () => {
    const roster = new StudioRoster();
    roster.spawn("a", "working", 0);
    roster.spawn("b", "idle", 0);
    expect(roster.update(0, true).studio.map((c) => c.phase)).toEqual(["landed", "landed"]);
  });

  it("hands every departure out at least once, however late the next frame is", () => {
    const roster = new StudioRoster();
    seat(roster, "a");
    seat(roster, "b");
    roster.leave("a", "home", 0);
    roster.leave("b", "away", 0);
    expect(roster.present()).toEqual([]);
    const late = roster.update(60_000);
    expect(late.studio.map((c) => [c.id, c.leaveMode])).toEqual([
      ["a", "home"],
      ["b", "away"],
    ]);
    expect(late).toMatchObject({ working: 0, idle: 0 });
    expect(ids(roster, 60_016)).toEqual([]);
  });

  it("takes finished work in after its way home, and puts dropped work away sooner", () => {
    const roster = new StudioRoster();
    seat(roster, "done");
    seat(roster, "dropped");
    roster.leave("done", "home", 0);
    roster.leave("dropped", "away", 0);
    roster.update(0);
    expect(ids(roster, AWAY_MS)).toEqual(["done"]);
    expect(roster.takeMove()).toBe(false);
    expect(ids(roster, HOME_MS)).toEqual([]);
    expect(roster.takeMove()).toBe(true);
  });

  it("tells its listeners of a change, and of nothing when nothing changed", () => {
    const roster = new StudioRoster();
    let told = 0;
    const off = roster.subscribe(() => {
      told += 1;
    });
    seat(roster, "a");
    const after = told;
    expect(after).toBeGreaterThan(0);
    seat(roster, "a");
    roster.setStatus("a", "working");
    roster.setWait("a", null);
    roster.setPersonWaits([]);
    roster.setWaits([]);
    expect(told).toBe(after);
    roster.setStatus("a", "idle");
    expect(told).toBe(after + 1);
    off();
    roster.setStatus("a", "working");
    expect(told).toBe(after + 1);
  });
});

it("fills a page with as many groups as the GM's table has ports", () => {
  expect(COMPUTERS_PER_PAGE).toBe(PORTS.length + 1);
});

describe("whose computer each one is on", () => {
  it("does not invent a computer for an older home that has not said which", () => {
    const roster = new StudioRoster();
    roster.configure([device("peer")]);
    roster.spawn("unknown", "idle", 0, true);
    expect(roster.multiple).toBe(false);
    expect(roster.update(0).studio[0]).not.toHaveProperty("computerId");
    roster.setPlacement("unknown", null);
    expect(roster.multiple).toBe(true);
  });

  it("counts this computer's other users as home, and leaves view-only devices out", () => {
    const roster = new StudioRoster();
    roster.configure([
      device("peer"),
      device("user", { onThisMac: true }),
      device("view", { kind: "view" }),
    ]);
    seat(roster, "mine", "user");
    seat(roster, "theirs", "peer");
    const seats = roster.update(0).studio.map((c) => [c.id, c.computerId]);
    expect(seats).toEqual([
      ["mine", HOME_COMPUTER],
      ["theirs", "peer"],
    ]);
    expect(roster.clusters().map((group) => group.id)).toEqual([HOME_COMPUTER, "peer"]);
  });

  it("never guesses what the studio of an unreachable computer are doing", () => {
    const roster = new StudioRoster();
    roster.configure([
      device("peer", { inReach: false }),
      device("empty"),
      device("asleep", { inReach: false }),
    ]);
    seat(roster, "a", "peer");
    roster.setWait("a", "checks");
    expect(roster.update(0).studio[0]).toMatchObject({
      status: "idle",
      wait: null,
      activityUnknown: true,
    });
    // A computer in reach is plugged in with nobody on it yet; one out of reach has nothing to show.
    expect(roster.clusters().map((group) => [group.id, group.reachable])).toEqual([
      [HOME_COMPUTER, true],
      ["empty", true],
      ["peer", false],
    ]);
  });

  it("keeps a removed computer's studio on the stage", () => {
    const roster = new StudioRoster();
    roster.configure([device("peer")]);
    seat(roster, "a", "gone");
    expect(roster.update(0).studio[0]).toMatchObject({ computerId: "gone", activityUnknown: true });
  });

  it("shows every computer's studio once across its pages, the GM's group on each", () => {
    const roster = new StudioRoster();
    roster.configure(Array.from({ length: 24 }, (_, i) => device(String(i), { pairedAt: i })));
    for (let i = 0; i < 24; i++) seat(roster, `studio${i}`, String(i));
    expect(roster.pages).toBe(3);
    const seen: string[] = [];
    for (let page = 0; page < roster.pages; page++) {
      roster.setPage(page);
      const groups = roster.clusters();
      expect(groups[0]?.id).toBe(HOME_COMPUTER);
      expect(groups.length).toBeLessThanOrEqual(COMPUTERS_PER_PAGE);
      seen.push(...ids(roster, 0));
    }
    expect(seen.sort()).toEqual(roster.present().sort());
  });

  it("moves a helper whose placement is corrected, and names it once", () => {
    const roster = new StudioRoster();
    roster.configure([device("a"), device("b")]);
    seat(roster, "studio", "a");
    roster.setPlacement("studio", "b");
    expect(roster.update(0).studio.map((c) => [c.id, c.computerId, c.tier])).toEqual([
      ["studio", "b", "high"],
    ]);
  });
});

describe("the arrows between helpers", () => {
  it("draws a review and a wait only while both ends are out", () => {
    const roster = new StudioRoster();
    for (const id of ["builder", "reviewer", "waiter"]) seat(roster, id);
    roster.setReview("reviewer", "builder");
    roster.setWaits([{ waiterId: "waiter", blockerId: "builder" }]);
    expect(roster.update(0).links).toEqual([
      { fromId: "reviewer", toId: "builder", kind: "review" },
      { fromId: "waiter", toId: "builder", kind: "wait" },
    ]);
    roster.leave("builder", "home", 0);
    expect(roster.update(1).links).toEqual([]);
  });

  it("draws a builder held on its own reviewer as the review alone", () => {
    const roster = new StudioRoster();
    seat(roster, "builder");
    seat(roster, "reviewer");
    roster.setReview("reviewer", "builder");
    roster.setWaits([{ waiterId: "builder", blockerId: "reviewer" }]);
    expect(roster.update(0).links.map((link) => link.kind)).toEqual(["review"]);
  });
});
