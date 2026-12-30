import { describe, expect, it } from "vitest";
import type { PathAnswers } from "./answers";
import {
  applyChange,
  type Journey,
  journeySchema,
  looksFor,
  newJourney,
  type OpenStepId,
  PATH_STEPS,
  partsOf,
  questionsOf,
  readJourney,
  stateOf,
  stepChecks,
  stylesFor,
  tellsStory,
} from "./path";

const NOW = "2026-12-26T12:00:00.000Z";
const LATER = "2026-12-27T12:00:00.000Z";
const fresh = () => newJourney({ name: "Moth Post", way: "idea" }, NOW);
const finish = (journey: Journey, ...steps: OpenStepId[]) =>
  steps.reduce((j, id) => applyChange(j, { step: { id, to: "passed" } }, NOW), journey);

describe("the path", () => {
  it("starts at the first step with only the way the person came in", () => {
    const journey = fresh();
    expect(journeySchema.parse(journey)).toEqual(journey);
    expect(journey.step).toBe("idea");
    expect(stateOf(journey, "idea")).toBe("active");
    expect(journey.answers).toEqual({ way: "idea" });
  });

  it("opens the next step when one is finished or skipped, and remembers which", () => {
    const journey = applyChange(
      finish(fresh(), "idea"),
      { step: { id: "prototype", to: "skipped" } },
      LATER,
    );
    expect(stateOf(journey, "idea")).toBe("passed");
    expect(journey.steps.prototype).toEqual({ state: "skipped", at: LATER });
    expect(journey.step).toBe("plan");
    expect(stateOf(journey, "plan")).toBe("active");
  });

  it("does not undo a finished step the person opens to read", () => {
    const journey = applyChange(
      finish(fresh(), "idea"),
      { step: { id: "idea", to: "active" } },
      LATER,
    );
    expect(journey.step).toBe("idea");
    expect(stateOf(journey, "idea")).toBe("passed");
  });

  it("asks for another look at a finished step when an answer under it changes", () => {
    const set = { genre: "small3d", look: "3d", style: "clay" } as const;
    const done = finish(applyChange(fresh(), { set }, NOW), "idea", "prototype", "plan");
    const same = applyChange(done, { set: { genre: "small3d" } }, LATER);
    expect(stateOf(same, "prototype")).toBe("passed");
    const other = applyChange(done, { set: { genre: "action2d" } }, LATER);
    expect(stateOf(other, "plan")).toBe("needs-a-look");
    expect(stateOf(other, "prototype")).toBe("needs-a-look");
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
    expect(questionsOf("idea", flat.answers)).not.toContain("look");
    expect(looksFor({ genre: "story" })).toHaveLength(3);
    expect(stylesFor({ look: "realistic3d" })[0]).toBe("realistic");
  });

  it("asks whether an engine is there only when one was chosen, and again for a new one", () => {
    expect(questionsOf("prototype", {})).not.toContain("engineReady");
    expect(questionsOf("prototype", { engine: { kind: "none" } })).not.toContain("engineReady");
    const godot = applyChange(
      fresh(),
      { set: { engine: { kind: "listed", id: "godot" }, engineReady: true } },
      NOW,
    );
    expect(questionsOf("prototype", godot.answers)).toContain("engineReady");
    const other = applyChange(godot, { set: { engine: { kind: "other", name: "Flax" } } }, NOW);
    expect(other.answers.engineReady).toBeUndefined();
  });

  it("never says something nobody tried has passed", () => {
    const answers = { pitch: "A moth.", genre: "action2d", engineReady: true } as const;
    const journey: Pick<Journey, "answers" | "pictures" | "played"> = {
      answers: { ...answers, engine: { kind: "none" } },
      pictures: [],
      played: {},
    };
    const result = (id: string) =>
      [...stepChecks("idea", journey), ...stepChecks("prototype", journey)].find((c) => c.id === id)
        ?.result;
    expect(result("pitch")).toBe("passed");
    expect(result("explained")).toBe("untested");
    expect(result("engineRuns")).toBe("untested");
    expect(result("roughGame")).toBe("missing");
    journey.played = { prototype: { how: "here", at: NOW } };
    expect(result("engineRuns")).toBe("passed");
  });

  it("keeps that a game was played, and tells what the person only said from what was seen", () => {
    const here = applyChange(fresh(), { played: { step: "prototype", how: "here" } }, NOW);
    expect(here.played.prototype).toEqual({ how: "here", at: NOW });
    expect(stateOf(finish(here, "prototype"), "prototype")).toBe("passed");
    const said = applyChange(fresh(), { played: { step: "prototype", how: "elsewhere" } }, NOW);
    expect(stateOf(finish(said, "prototype"), "prototype")).toBe("said");
    // The game changed, so it waits to be played again.
    const changed = applyChange(here, { played: { step: "prototype", how: null } }, LATER);
    expect(changed.played.prototype).toBeUndefined();
  });

  it("asks to play again in each round, and takes a picture away", () => {
    const played = applyChange(
      { ...fresh(), pictures: [{ file: "map.png", mine: true, at: NOW }] },
      { played: { step: "build", how: "here" } },
      NOW,
    );
    expect(applyChange(played, { again: true }, LATER).played.build).toBeUndefined();
    expect(applyChange(played, { removePicture: "map.png" }, LATER).pictures).toEqual([]);
  });

  it("chooses the look after the core game, and picking it does not reopen the engine", () => {
    expect(questionsOf("idea", {})).toContain("look");
    expect(questionsOf("prototype", {}).at(-1)).toBe("roughGame");
    expect(questionsOf("plan", {}).slice(0, 2)).toEqual(["size", "style"]);
    const proven = finish(fresh(), "idea", "prototype");
    const styled = applyChange(proven, { set: { style: "paper" } }, LATER);
    expect(stateOf(styled, "prototype")).toBe("passed");
  });

  it("shows the picture first to someone who starts from one", () => {
    const parts = (way: "idea" | "picture") => partsOf("idea", { way }).map((part) => part.id);
    expect(parts("idea")).toEqual(["you", "idea", "mood", "size"]);
    expect(parts("picture")).toEqual(["you", "mood", "idea", "size"]);
  });

  it("goes round Build and Demo until the whole game is built", () => {
    const set = { style: "paper", gamePlan: "yes", gamePart: "yes", demoGame: "yes" } as const;
    const shown = finish(
      applyChange(fresh(), { set }, NOW),
      "idea",
      "prototype",
      "plan",
      "build",
      "demo",
    );
    expect(shown.step).toBe("polish");
    const again = applyChange(shown, { again: true }, LATER);
    expect(again).toMatchObject({ step: "build", round: 2 });
    expect(stateOf(again, "build")).toBe("active");
    expect(stateOf(again, "demo")).toBe("not-started");
    // What people said may change the plan; the plan itself stays.
    expect(stateOf(again, "plan")).toBe("needs-a-look");
    expect(again.answers).toMatchObject({ style: "paper", gamePlan: "yes" });
    expect(again.answers.gamePart).toBeUndefined();
    expect(again.answers.demoGame).toBeUndefined();
    expect(finish(again, "build", "demo").step).toBe("polish");
  });

  it("opens a game saved when Demo came before Plan, and keeps its answers", () => {
    const { round: _, ...before } = fresh();
    const saved = {
      ...before,
      version: 1,
      step: "plan",
      steps: {
        idea: { state: "passed", at: NOW },
        prototype: { state: "passed", at: NOW },
        demo: { state: "skipped", at: NOW },
        plan: { state: "active" },
      },
      answers: { style: "paper", roughGame: "yes", demoGame: "change" },
    };
    const opened = readJourney(saved) as Journey;
    expect(opened).toMatchObject({
      version: 4,
      storeSteps: {},
      round: 1,
      step: "plan",
      answers: saved.answers,
    });
    const next = finish(opened, "plan", "build");
    expect(next.step).toBe("demo");
    expect(stateOf(next, "demo")).toBe("skipped");
  });

  it("polishes and releases a new part of a released game again", () => {
    const set: PathAnswers = {
      comfort: [],
      wholeGame: "yes",
      stores: ["itch"],
      released: "yes",
    };
    const out = finish(applyChange(fresh(), { set }, NOW), "polish", "release");
    expect(out.step).toBe("live");
    const again = applyChange(out, { again: true }, LATER);
    expect(again).toMatchObject({ step: "build", round: 2 });
    expect(stateOf(again, "polish")).toBe("needs-a-look");
    expect(stateOf(again, "release")).toBe("needs-a-look");
    // Where people get it stays; whether this version is out is asked again.
    expect(again.answers).toMatchObject({ comfort: [], stores: ["itch"] });
    expect(again.answers.wholeGame).toBeUndefined();
    expect(again.answers.released).toBeUndefined();
  });

  it("says each thing a game needs before players come on its own line", () => {
    const answers = { stores: [], safe: ["crash" as const], released: "not_yet" as const };
    expect(stepChecks("release", { answers, pictures: [], played: {} })).toEqual([
      { id: "stores", result: "missing" },
      { id: "crash", result: "passed" },
      { id: "feedback", result: "missing" },
      { id: "version", result: "missing" },
      { id: "rights", result: "missing" },
      { id: "released", result: "missing" },
    ]);
  });

  it("never ends the step after release", () => {
    const last = applyChange(fresh(), { step: { id: "live", to: "passed" } }, LATER);
    expect(PATH_STEPS.at(-1)).toBe("live");
    expect(stateOf(last, "live")).toBe("active");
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

  it("offers the story to games that tell one", () => {
    expect(tellsStory({ genre: "story" })).toBe(true);
    expect(tellsStory({ genre: "action3d", features: ["story_choices"] })).toBe(true);
    expect(tellsStory({ genre: "puzzle_strategy2d", features: ["physics"] })).toBe(false);
    expect(tellsStory({})).toBe(false);
  });
});
