import { describe, expect, it } from "vitest";
import {
  fakeClockEachTest,
  heldContext,
  setup,
  tick,
} from "../../../tests/helpers/firstmateHarness";
import type { StoryService } from "../story/storyService";

// Intent: on Windows with a real AI, a person approved a story page and asked the first mate about
// it. It looked through the game's files, which do not hold the story, and said the story does not
// say. A project with approved pages now says so, with the call that reads them.
describe("a project's approved story", () => {
  fakeClockEachTest();
  it("is said in its row, and in no row without approved pages", async () => {
    const approved = new Map<string, number>();
    const { agent, session, repos } = setup({
      story: { approvedCount: (id: string) => approved.get(id) ?? 0 } as unknown as StoryService,
    });
    const { repo } = await repos.setup({ kind: "adopt", path: process.cwd() });
    const rows = async (ask: string, at: number) => {
      await agent.converse(ask);
      const told = heldContext(session.prompts.slice(0, at + 1)).repos;
      session.resolveNextPrompt();
      await tick();
      return told;
    };
    for (const row of await rows("Who sealed the gate?", 0))
      expect(row).not.toHaveProperty("story");
    approved.set(repo.id, 1);
    const told = await rows("And now?", 1);
    expect(told.find((row) => row.repo_id === repo.id)?.story).toMatch(
      /has approved pages.*read them with story before/,
    );
  });
});
