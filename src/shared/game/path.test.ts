import { describe, expect, it } from "vitest";
import {
  applyChange,
  type Journey,
  journeySchema,
  looksFor,
  newJourney,
  questionsOf,
  stateOf,
  stepChecks,
  stylesFor,
} from "./path";

const NOW = "2026-12-26T12:00:00.000Z";
const LATER = "2026-12-27T12:00:00.000Z";
const fresh = () => newJourney("Moth Post", "idea", NOW);
const finish = (journey: Journey, ...steps: ("start" | "idea" | "look" | "engine")[]) =>
  steps.reduce((j, id) => applyChange(j, { step: { id, to: "passed" } }, NOW), journey);

describe("the path", () => {
  it("starts at the first step with only the way the person came in", () => {
    const journey = fresh();
    expect(journeySchema.parse(journey)).toEqual(journey);
    expect(journey.step).toBe("start");
    expect(stateOf(journey, "start")).toBe("active");
    expect(journey.answers).toEqual({ way: "idea" });
  });

  it("opens the next step when one is finished or skipped, and remembers which", () => {
    const journey = applyChange(
      finish(fresh(), "start"),
      { step: { id: "idea", to: "skipped" } },
      LATER,
    );
    expect(stateOf(journey, "start")).toBe("passed");
    expect(journey.steps.idea).toEqual({ state: "skipped", at: LATER });
    expect(journey.step).toBe("look");
    expect(stateOf(journey, "look")).toBe("active");
  });

  it("does not undo a finished step the person opens to read", () => {
    const journey = applyChange(
      finish(fresh(), "start"),
      { step: { id: "start", to: "active" } },
      LATER,
    );
    expect(journey.step).toBe("start");
    expect(stateOf(journey, "start")).toBe("passed");
  });

  it("asks for another look at a finished step when an answer under it changes", () => {
    const set = { genre: "small3d", look: "3d", style: "clay" } as const;
    const done = finish(applyChange(fresh(), { set }, NOW), "start", "idea", "look", "engine");
    const same = applyChange(done, { set: { genre: "small3d" } }, LATER);
    expect(stateOf(same, "engine")).toBe("passed");
    const other = applyChange(done, { set: { genre: "action2d" } }, LATER);
    expect(stateOf(other, "look")).toBe("needs-a-look");
    expect(stateOf(other, "engine")).toBe("needs-a-look");
    expect(stateOf(other, "idea")).toBe("passed");
  });

  it("settles the look of a flat kind of game and drops a style that no longer fits", () => {
    const deep = applyChange(
      fresh(),
      { set: { genre: "small3d", look: "3d", style: "clay" } },
      NOW,
    );
    const flat = applyChange(deep, { set: { genre: "action2d" } }, NOW);
    expect(flat.answers.look).toBe("2d");
    expect(flat.answers.style).toBeUndefined();
    expect(questionsOf("look", flat.answers)).not.toContain("look");
    expect(looksFor({ genre: "story" })).toHaveLength(3);
    expect(stylesFor({ look: "realistic3d" })[0]).toBe("realistic");
  });

  it("asks whether an engine is there only when one was chosen, and again for a new one", () => {
    expect(questionsOf("engine", {})).not.toContain("engineReady");
    expect(questionsOf("engine", { engine: { kind: "none" } })).not.toContain("engineReady");
    const godot = applyChange(
      fresh(),
      { set: { engine: { kind: "listed", id: "godot" }, engineReady: true } },
      NOW,
    );
    expect(questionsOf("engine", godot.answers)).toContain("engineReady");
    const other = applyChange(godot, { set: { engine: { kind: "other", name: "Flax" } } }, NOW);
    expect(other.answers.engineReady).toBeUndefined();
  });

  it("never says something nobody tried has passed", () => {
    const answers = { pitch: "A moth.", genre: "action2d", engineReady: true } as const;
    const journey = { answers: { ...answers, engine: { kind: "none" as const } }, pictures: [] };
    const result = (id: string) =>
      [...stepChecks("idea", journey), ...stepChecks("engine", journey)].find((c) => c.id === id)
        ?.result;
    expect(result("pitch")).toBe("passed");
    expect(result("explained")).toBe("untested");
    expect(result("engineRuns")).toBe("untested");
  });

  it("keeps the game's languages in the order picked and takes any real language tag", () => {
    const languages = (gameLanguages: string[]) =>
      journeySchema.safeParse({ ...fresh(), answers: { gameLanguages } }).success;
    expect(languages(["ja", "en", "it", "haw"])).toBe(true);
    expect(languages(["not a language"])).toBe(false);
    expect(
      applyChange(fresh(), { set: { gameLanguages: ["ja", "en"] } }, NOW).answers.gameLanguages,
    ).toEqual(["ja", "en"]);
  });
});
