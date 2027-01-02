import { RISK_DIMENSIONS, RISK_LEVELS, RISK_WORDS } from "@shared/risk";
import type { WorkShape } from "@shared/routingPolicy";
import { describe, expect, it } from "vitest";
import type { HelperProcedureFacts } from "./piResources";
import { isPlainJob, isSmallJob, pageOf, plainJobPrompt, smallJobPrompt } from "./smallJobPrompt";

const procedure = { delivery: "local-only", rigor: "standard" } as HelperProcedureFacts;
const shape = { kind: "build", skipped_plan_because: "One small fix." } as unknown as WorkShape;

describe("isSmallJob", () => {
  it("takes a skipped plan that stays on this computer", () => {
    expect(isSmallJob(shape, procedure)).toBe(true);
  });

  it.each([
    ["no reason to skip the plan", { ...shape, skipped_plan_because: " " }, procedure],
    ["a review", { ...shape, kind: "review" }, procedure],
    ["an effect outside", { ...shape, side_effect: true }, procedure],
    ["work that leaves this computer", shape, { ...procedure, delivery: "pull-request" }],
    ["a Careful change", shape, { ...procedure, rigor: "careful" }],
    ["no shape", undefined, procedure],
  ])("leaves the whole instructions for %s", (_, given, facts) => {
    expect(isSmallJob(given as WorkShape | undefined, facts as HelperProcedureFacts)).toBe(false);
  });
});

describe("isPlainJob", () => {
  const intent = { goal: "Fix it", userWords: "The jump is too low" };
  const plain = (given: object) =>
    isPlainJob(
      { shape, intent: { ...intent, ...given } } as Parameters<typeof isPlainJob>[0],
      procedure,
    );

  it("takes a small job in the person's words alone", () => {
    expect(plain({})).toBe(true);
  });

  it.each([
    ["a page of its own", { constraints: [{ kind: "free", text: "Ask first." }] }],
    ["a delivery note", { deliveryNote: "Show me first." }],
    ["no words of the person's", { userWords: " " }],
  ])("keeps the short instructions for %s", (_, given) => {
    expect(plain(given)).toBe(false);
  });
});

describe("smallJobPrompt", () => {
  const text = smallJobPrompt({
    opening: "You are a helper.",
    rulesFile: "/studio/one/whole-instructions.md",
    evidenceDir: "/studio/one/evidence",
    tempDir: "/studio/one/temp",
    cardBodiesDir: "/studio/one/card-bodies",
    language: "French",
  });

  it("points at the whole instructions, which still hold", () => {
    expect(text).toContain("/studio/one/whole-instructions.md. They still hold.");
    expect(text).toContain("French");
  });

  it("shows a story that is valid JSON, so a helper can copy it", () => {
    const story = text.split("\n").find((line) => line.startsWith('{"title"'));
    expect(() => JSON.parse(story ?? "")).not.toThrow();
  });

  // Found on Windows with a real AI: the example had every level filled in as
  // low, and a job that deleted old saves came back rated low on all seven.
  it("fills in no risk level and says what each one means", () => {
    const story = JSON.parse(text.split("\n").find((line) => line.startsWith('{"title"')) ?? "");
    for (const dimension of RISK_DIMENSIONS) {
      expect(RISK_LEVELS).not.toContain(story.risk[dimension].level);
      for (const level of RISK_LEVELS)
        expect(text).toContain(`${level} = ${RISK_WORDS[dimension].levels[level]}`);
    }
  });

  it("stays far under the whole instructions' size", () => {
    expect(text.length).toBeLessThan(8_000);
  });
});

describe("pageOf", () => {
  it("names a Godot game's project file before any page", () => {
    expect(pageOf(["docs/help.html", "game/index.html"])).toBe("game/index.html");
    expect(pageOf(["help.html", "game/project.godot"])).toBe("game/project.godot");
    expect(pageOf(["main.lua"])).toBeUndefined();
  });

  it("gives a plain job the script its game takes", () => {
    expect(plainJobPrompt("/temp", "game/project.godot")).toContain("--script <file.gd>");
    expect(plainJobPrompt("/temp", "index.html")).toContain("--script <file.js>");
    expect(plainJobPrompt("/temp")).not.toContain("play");
  });
});
