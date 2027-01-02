import { describe, expect, it } from "vitest";
import {
  checkFailedTwice,
  countVersions,
  type GameVersion,
  withPersonsWords,
  withVersion,
} from "./gameVersions";

const offered = (...versions: Parameters<typeof withVersion>[1][]): GameVersion[] =>
  versions.reduce<GameVersion[]>((all, version) => withVersion(all, version), []);

describe("the versions a task offered", () => {
  it("keeps one row for each version, with everything said of it", () => {
    const all = offered(
      { head: "a", at: 1, check: "failed", sentBack: "check" },
      { head: "b", at: 2, check: "passed" },
      { head: "b", at: 3, judge: "breaks", sentBack: "judge" },
    );
    expect(all).toEqual([
      { head: "a", at: 1, check: "failed", sentBack: ["check"] },
      { head: "b", at: 2, check: "passed", judge: "breaks", sentBack: ["judge"] },
    ]);
    expect(countVersions(all)).toEqual({
      offered: 2,
      passedFirst: false,
      sentBack: { check: 1, judge: 1, person: 0 },
    });
  });

  it("counts a failure at one version once, whatever a second check of it says", () => {
    const all = offered(
      { head: "a", at: 1, check: "failed", sentBack: "check" },
      { head: "a", at: 2, check: "could-not-tell" },
    );
    expect(countVersions(all)).toMatchObject({ offered: 1, sentBack: { check: 1 } });
    expect(all[0]).toMatchObject({ check: "could-not-tell", sentBack: ["check"] });
  });

  it("says that a check failed twice only when it is the two newest versions", () => {
    const failed = (head: string) => ({ head, at: 1, check: "failed", sentBack: "check" }) as const;
    const passed = (head: string) => ({ head, at: 1, check: "passed" }) as const;
    expect(checkFailedTwice(undefined)).toBe(false);
    expect(checkFailedTwice(offered(failed("a")))).toBe(false);
    expect(checkFailedTwice(offered(failed("a"), failed("a")))).toBe(false);
    expect(checkFailedTwice(offered(failed("a"), failed("b")))).toBe(true);
    expect(checkFailedTwice(offered(failed("a"), passed("b"), failed("c")))).toBe(false);
  });

  it("counts the person's words as sending a version back only once another follows", () => {
    expect(withPersonsWords([], "Slower")).toBeUndefined();
    const asked = withPersonsWords(offered({ head: "a", at: 1, check: "passed" }), "Slower") ?? [];
    expect(asked).toEqual([
      { head: "a", at: 1, check: "passed", words: "Slower", sentBack: ["person"] },
    ]);
    expect(countVersions(asked)).toMatchObject({ passedFirst: true, sentBack: { person: 0 } });
    const mended = withVersion(asked, { head: "b", at: 2, check: "passed" });
    expect(countVersions(mended)).toMatchObject({ passedFirst: false, sentBack: { person: 1 } });
  });

  it("knows nothing of a task that offered none", () => {
    expect(countVersions(undefined)).toEqual({
      offered: 0,
      passedFirst: undefined,
      sentBack: { check: 0, judge: 0, person: 0 },
    });
    expect(countVersions(offered({ head: "a", at: 1, check: "passed" })).passedFirst).toBe(true);
  });
});
