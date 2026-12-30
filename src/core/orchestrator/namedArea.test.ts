/**
 * Work the first mate files in a game names its area (`namedArea.ts`): a real
 * model left the optional fact out, so a coin picture stood at Code with a
 * helper called only "random guy". Asked through the served tools, with the call a
 * model makes when it leaves the area out.
 */

import { WORK_AREA_IDS, WORK_AREA_RULE } from "@shared/workAreas";
import { describe, expect, it } from "vitest";
import { fakeClockEachTest, setup } from "../../../tests/helpers/firstmateHarness";
import { piToolsOf } from "../pi/toolSpec";
import { missingPartAreaRefusal } from "../tasks/planChain";

fakeClockEachTest();

type Tool = {
  name: string;
  parameters: { properties: Record<string, { enum?: string[]; description?: string }> };
  execute: (
    id: string,
    params: Record<string, unknown>,
    signal?: AbortSignal,
    onUpdate?: unknown,
    ctx?: unknown,
  ) => Promise<{ content: { text?: string }[] }>;
};

const COIN = {
  title: "Draw a gold coin picture",
  goal: "Draw one small gold coin picture.",
  user_words: "Start with Art: draw one small gold coin picture",
};

async function served(game: boolean) {
  const h = setup({ seedTasks: [{ id: "t-frog", title: "Hop the frog", status: "running" }] });
  const { repo } = await h.repos.setup({ kind: "init", name: "frog-hops" });
  Object.assign((h.supervisor as unknown as { options: object }).options, {
    gameNotebook: { isGame: (id: string) => game && id === repo.id },
  });
  await h.agent.converse(COIN.user_words);
  const tools = piToolsOf(h.specs[0]?.tools ?? []) as unknown as Tool[];
  const tool = (name: string) => tools.find((one) => one.name === name) as Tool;
  const call = async (name: string, over: Record<string, unknown> = {}) => {
    const params = { ...COIN, repo_id: repo.id, ...over };
    try {
      const answer = await tool(name).execute("c", params, undefined, undefined, {});
      return answer.content[0]?.text ?? "";
    } catch (caught) {
      return caught instanceof Error ? caught.message : String(caught);
    }
  };
  const filed = () => h.tasks.list().filter((task) => task.title === COIN.title);
  return { ...h, tool, call, filed };
}

describe("the area of work filed in a game", () => {
  it("stands beside the goal in the tool, with its rule, where a model fills it in", async () => {
    const { tool } = await served(true);
    const { area, shape } = tool("spawn_crewmate").parameters.properties;
    expect(area?.enum).toEqual(WORK_AREA_IDS);
    expect(area?.description).toBe(WORK_AREA_RULE);
    expect(shape?.description).not.toContain(WORK_AREA_RULE);
  });

  for (const name of ["spawn_crewmate", "create_task"])
    it(`${name} without one files nothing and says which there are; named, it stands there`, async () => {
      const { call, filed } = await served(true);
      const refused = await call(name);
      expect(refused).toMatch(/^Nothing (spawned|was filed)\. This project is a game/);
      expect(refused).toContain("art (characters, places");
      expect(filed()).toEqual([]);

      await call(name, { area: "art" });
      expect(filed().map((task) => task.shape?.area)).toEqual(["art"]);
    });

  it("is still read from shape, where an older session names it", async () => {
    const { call, filed } = await served(true);
    await call("spawn_crewmate", { shape: { area: "art" } });
    expect(filed().map((task) => task.shape?.area)).toEqual(["art"]);
  });

  it("is asked of nothing outside a game", async () => {
    const { call, filed } = await served(false);
    await call("spawn_crewmate");
    expect(filed()).toHaveLength(1);
  });

  it("is asked of each part of a game's new plan", () => {
    const parts = [{ id: "hop", area: "code" }, { id: "coin" }];
    expect(missingPartAreaRefusal(parts, () => true)).toContain("part coin names no area.");
    expect(missingPartAreaRefusal(parts, () => false)).toBeUndefined();
    expect(missingPartAreaRefusal([{ id: "coin", area: "art" }], () => true)).toBeUndefined();
  });
});
