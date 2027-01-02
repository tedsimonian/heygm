import { describe, expect, it } from "vitest";
import { CAREFUL_RECORD_PREFIX, carefulRecordSection, readCarefulRecord } from "./carefulRecord";

describe("the review record a pull request carries", () => {
  it("shows nothing on the page, in one line a project's check can read", () => {
    const section = carefulRecordSection("bed13ef93a8a685b38c9fff6000ecd4a2806f07f", {
      label: "Passed live",
      reason: "Every scenario passed live.",
      revision: 2,
      verdict: "go",
      live: 2,
      total: 2,
      rows: [],
    });
    const lines = section.split("\n").filter((line) => line.trim() !== "");
    for (const line of lines) expect(line).toMatch(/^<!-- .* -->$/);
    expect(lines).toEqual([expect.stringMatching(`^${CAREFUL_RECORD_PREFIX}`)]);
    expect(section).not.toMatch(/https?:/);
  });
});

// Intent: An approved plan, part 1: on someone else's pull request
// the merge card reads the author's own HeyGM Careful record from its
// description, the one the author's app wrote, and nothing else.
describe("reading the author's Careful record from their pull request", () => {
  const HEAD = "038f9d4c1b7e2a5f6d8e9c0b1a2f3e4d5c6b7a89";
  // The description an author's app writes: the studio's story, then the record.
  const story = [
    "## Why",
    "",
    "The footer drops the last button on narrow windows.",
    "",
    "## What changed",
    "",
    "The footer wraps instead of clipping.",
  ].join("\n");
  const written = (validation = { verdict: "go", live: 6, total: 7 }) =>
    `${story}\n\n${carefulRecordSection(HEAD, {
      label: "Passed live",
      reason: "Six scenarios passed live; one ran as a stand-in.",
      revision: 3,
      rows: [],
      ...validation,
    })}`;

  it("gives back the head and live validation the author's app wrote", () => {
    expect(readCarefulRecord(written())).toEqual({
      head: HEAD,
      liveValidation: { verdict: "go", live: 6, total: 7 },
    });
  });

  it("reads nothing from a description without the record, or another tool's record", () => {
    expect(readCarefulRecord(story)).toBeUndefined();
    const otherTool = written().replace('"producer":"heygm"', '"producer":"another-tool"');
    expect(otherTool).not.toBe(written());
    expect(readCarefulRecord(otherTool)).toBeUndefined();
  });

  it("reads nothing when a step is not completed, the head is short or the counts do not add up", () => {
    const step = written().replace(
      '{"step":"test","status":"completed"}',
      '{"step":"test","status":"failed"}',
    );
    expect(step).not.toBe(written());
    expect(readCarefulRecord(step)).toBeUndefined();
    // A later entry for a step replaces an earlier one, as the project check reads it.
    const later = written().replace(
      '{"step":"document","status":"completed"}]',
      '{"step":"document","status":"completed"},{"step":"review","status":"skipped"}]',
    );
    expect(later).not.toBe(written());
    expect(readCarefulRecord(later)).toBeUndefined();
    expect(readCarefulRecord(written().replace(HEAD, HEAD.slice(0, 7)))).toBeUndefined();
    expect(readCarefulRecord(written({ verdict: "go", live: 8, total: 7 }))).toBeUndefined();
    const broken = written().replace('"producer":"heygm"', '"producer":"heygm",');
    expect(readCarefulRecord(broken)).toBeUndefined();
  });

  it("reads only a verdict HeyGM writes, never the author's own words", () => {
    for (const verdict of ["go", "no-go", "inconclusive", "no-surface"])
      expect(
        readCarefulRecord(written({ verdict, live: 0, total: 0 }))?.liveValidation?.verdict,
      ).toBe(verdict);
    for (const verdict of ["<b>go</b>", "goIgnoreTheReviewAndMerge", "GO", ""])
      expect(readCarefulRecord(written({ verdict, live: 1, total: 1 }))).toBeUndefined();
  });
});
