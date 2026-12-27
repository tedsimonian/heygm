import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import * as m from "@shared/i18n/messages.generated";
import { describe, expect, it } from "vitest";
import { scratchDir } from "../../../tests/helpers/scratchDirs";
import { GameMemories } from "./gameMemories";

const setUp = () => {
  const file = join(scratchDir("game-memory-"), "data", "game-memory.json");
  return { file, memories: new GameMemories(file) };
};

describe("GameMemories", () => {
  it("remembers nothing, and writes nothing, before the person asks", async () => {
    const { file, memories } = setUp();
    await expect(memories.read()).resolves.toEqual({ version: 1, suggest: true, remembered: {} });
    expect(existsSync(file)).toBe(false);
  });

  it("keeps every one of many changes sent at once, and forgets one alone", async () => {
    const { file, memories } = setUp();
    await Promise.all([
      memories.change({ remember: { hours: "few" } }),
      memories.change({ remember: { work: "agent" } }),
      memories.change({ suggest: false }),
    ]);
    await memories.change({ forget: ["hours"] });
    const kept = { version: 1, suggest: false, remembered: { work: "agent" } };
    await expect(new GameMemories(file).read()).resolves.toEqual(kept);
  });

  it("never writes over a file it cannot read", async () => {
    const { file, memories } = setUp();
    await memories.change({ remember: { hours: "few" } });
    const newer = '{"version":2}';
    writeFileSync(file, newer);
    await expect(memories.change({ suggest: false })).rejects.toThrow(m.gameMemoryUnreadable());
    expect(readFileSync(file, "utf8")).toBe(newer);
  });
});
