import { describe, expect, it } from "vitest";
import { scratchDir } from "../../../tests/helpers/scratchDirs";
import { HELPER_TOOLS } from "../pi/helperTaskTools";
import type { BoundTool } from "../session/tools";
import { isBridgedAppTool } from "./appToolRegistry";
import {
  heldCommandTool,
  READER_RECORD_REFUSAL,
  READER_RECORD_REFUSALS,
} from "./studioCommandTool";

// An approved plan, part review-window-reads: "An unsafe data
// reader is refused both reads, and the refusal says what passes." A
// reader's command tool is built with `READER_RECORD_REFUSALS` wherever its
// spec is fenced (`studioSession.ts`, `sessionHostOpen.ts`).

type Call = { tool: string; params: unknown };

/** Every bridged tool, the record's reads included, whose run records its call. */
function recording(calls: Call[]): BoundTool[] {
  return HELPER_TOOLS.filter((tool) => isBridgedAppTool(tool.name)).map((tool) => ({
    name: tool.name,
    label: tool.name,
    description: tool.description,
    parameters: tool.parameters,
    run: async (params: unknown) => {
      calls.push({ tool: tool.name, params });
      return { text: `${tool.name} ran` };
    },
  }));
}

/** A line's answer, or the words a line whose every command failed throws with. */
async function run(tool: BoundTool, command: string): Promise<string> {
  try {
    return (await tool.run({ command }, new AbortController().signal)).text;
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
}

describe("an unsafe data reader's review window reads", () => {
  it("refuses tasks and conversation, naming the report that asks the GM, and still runs its report", async () => {
    const calls: Call[] = [];
    const reader = heldCommandTool(
      { tools: recording(calls), files: false, shell: false, refused: READER_RECORD_REFUSALS },
      scratchDir("gm-reader-window-"),
    );
    for (const command of [
      "heygm-task-axi tasks --since 7",
      "heygm-task-axi tasks --since 2026-12-14 --until 2026-12-21",
      "heygm-task-axi tasks --key HGM-1",
      "heygm-task-axi conversation --since 7",
      'heygm-task-axi conversation --next "e30"',
    ]) {
      const answer = await run(reader, command);
      expect(answer, command).toContain(READER_RECORD_REFUSAL);
      expect(answer, command).toContain("code: REFUSED");
    }
    expect(READER_RECORD_REFUSAL).toContain("heygm-task-axi report --needs-gm");
    expect(calls).toEqual([]);
    await run(reader, 'heygm-task-axi report --text "Read the issues." --summary "Read"');
    expect(calls.map((call) => call.tool)).toEqual(["report"]);
  });

  it("leaves both reads to a helper that is not a reader", async () => {
    const calls: Call[] = [];
    const helper = heldCommandTool(
      { tools: recording(calls), files: false, shell: false },
      scratchDir("gm-studio-window-"),
    );
    await run(helper, "heygm-task-axi tasks --since 7");
    await run(helper, "heygm-task-axi conversation --since 7 --limit 5");
    expect(calls).toEqual([
      { tool: "tasks", params: { since: "7" } },
      { tool: "conversation", params: { since: "7", limit: 5 } },
    ]);
  });
});
