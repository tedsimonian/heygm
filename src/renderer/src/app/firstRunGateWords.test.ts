import { describe, expect, it } from "vitest";
import { GATE_HOME_TITLE, gateIntro, gateMoveLater, gateWhere } from "./firstRunGateWords";

/**
 * The first screens' words, as the approved one-button drawings have them
 * (docs/first-launch.md).
 */
describe("first-run gate words", () => {
  it("asks for the person's own AI, and asks where the GM lives in one short line", () => {
    expect(GATE_HOME_TITLE).toBe("Let's connect your AI");
    expect(gateIntro()).toBe("HeyGM works with the AI plan you already pay for.");
    expect(gateWhere()).toBe("Where should I live?");
    expect(gateMoveLater()).toBe("Pick a computer that stays on. You can move me later.");
  });
});
