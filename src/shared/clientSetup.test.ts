import { describe, expect, it } from "vitest";
import {
  type ClientSetupState,
  clientSetupTitle,
  clientSetupWords,
  SETUP_BLOCKS,
  setupBlocks,
  setupRuns,
} from "./clientSetup";

const MINUTE = 60_000;

describe("an install's bar", () => {
  it("never goes back as time passes or the next step starts", () => {
    const readings: number[] = [];
    for (let running = 0; running <= 2 * MINUTE; running += 1_000)
      readings.push(setupBlocks({ step: "downloading", running }));
    for (let running = 2 * MINUTE; running <= 10 * MINUTE; running += 1_000)
      readings.push(setupBlocks({ step: "installing", running }));
    expect(readings).toEqual([...readings].sort((a, b) => a - b));
    expect(readings[0]).toBe(0);
  });

  it("is full only once the client is there, however long a step takes", () => {
    for (const step of ["working", "downloading", "installing"] as const)
      expect(setupBlocks({ step, running: 24 * 60 * MINUTE })).toBeLessThan(SETUP_BLOCKS);
    expect(setupBlocks({ step: "ready", running: 0 })).toBe(SETUP_BLOCKS);
    expect(setupBlocks({ step: "failed", running: MINUTE })).toBe(0);
  });
});

describe("an install's words", () => {
  const at = (state: Partial<ClientSetupState>): ClientSetupState => ({
    client: "claude",
    step: "failed",
    running: 0,
    ...state,
  });

  it("says what stopped it and what to do, and never why in the machine's words", () => {
    expect(clientSetupTitle(at({ why: "download" }))).toBe("The download stopped");
    expect(clientSetupWords(at({ why: "download" }))).toBe(
      "Claude Code is not installed. Check your internet, then try again.",
    );
    expect(clientSetupTitle(at({ why: "time" }))).toBe("The install took too long");
    expect(clientSetupTitle(at({ why: "install" }))).toBe("The install stopped");
    expect(clientSetupWords(at({ why: "install" }))).toBe(
      "Claude Code is not installed. Try again.",
    );
  });

  it("runs until it is ready or stopped", () => {
    expect(
      ["working", "downloading", "installing"].every((step) =>
        setupRuns({ step } as ClientSetupState),
      ),
    ).toBe(true);
    expect(setupRuns(at({}))).toBe(false);
    expect(setupRuns(at({ step: "ready" }))).toBe(false);
    expect(setupRuns(undefined)).toBe(false);
  });
});
