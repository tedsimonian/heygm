import { describe, expect, it } from "vitest";
import { compare, notesIn } from "../scripts/review-trial.ts";

const note = (task: string, today: boolean, trial: boolean) =>
  JSON.stringify({
    v: 1,
    at: 1,
    task,
    head: "h1",
    today: { review: today },
    trial: { review: trial, reasons: trial ? ["large"] : [] },
  });
const review = (task: string, severity: string, head = "h1") => ({
  task,
  head,
  verdict: "findings",
  findings: [{ severity, text: "Old saves open the wrong level", action: "fix" }],
});

describe("comparing the two review rules", () => {
  it("keeps the first note of a version and skips a cut line", () => {
    const notes = notesIn(`${note("a", true, true)}\n${note("a", false, true)}\n{"v":1,"ta`);
    expect(notes).toHaveLength(1);
    expect(notes[0]?.today.review).toBe(true);
  });

  it("names each review that found something the trial rule would have skipped", () => {
    const notes = notesIn(
      [note("a", true, true), note("b", true, false), note("c", false, false)].join("\n"),
    );
    const result = compare(notes, [
      review("a", "error"),
      review("b", "warning"),
      review("c", "info"),
      review("a", "error", "h0"),
    ]);
    expect(result).toMatchObject({ cards: 3, today: 2, trial: 1 });
    expect(result.flagged.map(({ review: { task } }) => task)).toEqual(["a"]);
    expect(result.missed.map(({ review: { task } }) => task)).toEqual(["b"]);
    expect(result.unnoted.map(({ review: { head } }) => head)).toEqual(["h0"]);
  });
});
