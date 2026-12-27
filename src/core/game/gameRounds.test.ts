import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { fakeCrewTimersEachTest, tick } from "../../../tests/helpers/crewHarness";
import { plannerWithPlanCard, strip } from "../../../tests/helpers/planCards";
import { scratchDir } from "../../../tests/helpers/scratchDirs";
import { waitsForRound } from "./gameRounds";

fakeCrewTimersEachTest();

const part = (id: string, ...needs: string[]) => ({
  id,
  title: `Round ${id}`,
  goal: `Build round ${id}.`,
  kind: "implement" as const,
  needs: needs.map((on) => ({ on, moment: "approved" as const })),
});
const ROUNDS = { parts: [part("one"), part("two", "one")], required_actions: [] };

const game = () => {
  const path = scratchDir("heygm-rounds-");
  mkdirSync(join(path, "game"));
  writeFileSync(join(path, "game", "journey.json"), "{}");
  return { path };
};

describe("a game's rounds", () => {
  it("hold a part built on another part's change, in a game's project only", () => {
    const [one, two] = ROUNDS.parts as [ReturnType<typeof part>, ReturnType<typeof part>];
    expect(waitsForRound(one, ROUNDS.parts, game())).toBe(false);
    expect(waitsForRound(two, ROUNDS.parts, game())).toBe(true);
    expect(waitsForRound(two, ROUNDS.parts, { path: scratchDir("heygm-plain-") })).toBe(false);
    expect(waitsForRound(two, ROUNDS.parts, undefined)).toBe(false);
    // An answer is no round to play.
    const answer = { ...one, kind: "research" as const };
    expect(waitsForRound(two, [answer, two], game())).toBe(false);
  });

  it("start one at a time: the next waits for the person after the first has merged", async () => {
    const planned = vi.fn();
    const h = await plannerWithPlanCard({}, async (home) => {
      const { repo } = await home.repos.setup({ kind: "init", name: "moth-post" });
      mkdirSync(join(repo.path, "game"), { recursive: true });
      writeFileSync(join(repo.path, "game", "journey.json"), "{}");
      Object.assign((home.supervisor as unknown as { options: object }).options, {
        gamePlanApproved: planned,
      });
      return { ...ROUNDS, parts: ROUNDS.parts.map((one) => ({ ...one, repo: repo.id })) };
    });
    expect(strip(h.plan.body)).toContain("you play it and say yes");
    h.supervisor.cardActions.act(h.plan.id, "build");
    await tick();
    const started = h.supervisor.startPlan(h.taskId);
    if ("refused" in started) throw new Error(started.refused);
    const [one, two] = started.filed.map(({ task }) => task);
    expect(one?.startPolicy).toBe("when-ready");
    expect(two?.startPolicy).toBe("on-request");
    expect(planned).toHaveBeenCalledOnce();
  });
});
