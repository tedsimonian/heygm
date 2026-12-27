import { describe, expect, it } from "vitest";
import { androidSteps, type SetupSystem, setupPage, setupSteps } from "./engineSetup";
import { ENGINES } from "./engines";

const SYSTEMS: SetupSystem[] = ["windows", "linux"];

describe("installing an engine", () => {
  it("has steps for every engine that needs a program, on both systems", () => {
    for (const { id, needs } of ENGINES)
      for (const system of SYSTEMS)
        expect(setupSteps(id, system).length > 0, `${id} on ${system}`).toBe(needs !== "browser");
  });

  it("ends with the app's own check, unless the makers have no version", () => {
    for (const { id, needs } of ENGINES)
      for (const system of SYSTEMS) {
        if (needs === "browser") continue;
        const kinds = setupSteps(id, system).map((step) => step.kind);
        if (kinds.includes("absent")) expect(kinds).toEqual(["absent"]);
        else expect(["choose", "look"], `${id} on ${system}`).toContain(kinds.at(-1));
      }
  });

  it("asks for the folder whenever the person chose where the engine went", () => {
    for (const { id } of ENGINES)
      for (const system of SYSTEMS) {
        const kinds = setupSteps(id, system).map((step) => step.kind);
        if (kinds.includes("unpack") || kinds.includes("allow"))
          expect(kinds.at(-1), `${id} on ${system}`).toBe("choose");
      }
  });

  it("sends a Linux computer to Unreal's own Linux page", () => {
    expect(setupPage("unreal", "linux")).toContain("/linux");
    expect(setupPage("unreal", "windows")).toBe(setupPage("unreal", null));
  });

  it("asks only for a virtual phone where the Android emulator is already there", () => {
    const kinds = (here: "missing" | "no-phone") => androidSteps(here).map((step) => step.kind);
    expect(kinds("missing")).toEqual(["follow", "press", "look"]);
    expect(kinds("no-phone")).toEqual(["press", "look"]);
  });

  it("has no steps where there is no guide", () => {
    expect(setupSteps("godot", null)).toEqual([]);
  });
});
