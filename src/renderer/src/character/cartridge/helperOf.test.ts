import { inLanguage } from "@shared/i18n/current";
import { describe, expect, it } from "vitest";
import { helperOf, helperTitle } from "./helperOf";
import { jobPlaceOf } from "./places";

const task = (area?: string, reviewOf?: string) =>
  ({ tags: [], area, reviewOf }) as unknown as Parameters<typeof helperOf>[0];

describe("what a helper is called", () => {
  it("is named by the area of its task", () => {
    expect(helperOf(task("art"))).toBe("art guy");
    expect(helperTitle(task("code"))).toBe("Coding guy");
    expect(helperOf(task(undefined, "t1"))).toBe("test guy");
  });

  it("is the random guy while the task names no area, though its place is Code", () => {
    expect(jobPlaceOf(task())).toBe("code");
    expect(helperOf(task())).toBe("random guy");
    expect(helperOf(undefined)).toBeUndefined();
    expect(helperTitle(task())).toBe("Random guy");
    expect(helperTitle(undefined)).toBe("Helper");
  });

  it("starts its line with a capital in the window's language", () => {
    expect(inLanguage("pt-BR", () => helperTitle(task("sound")))).toBe("Cara do som");
    expect(inLanguage("ja", () => helperTitle(task("art")))).toBe("アートくん");
  });
});
