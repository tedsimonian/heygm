import { describe, expect, it, vi } from "vitest";
import { plannerWithPlanCard, strip } from "../../../tests/helpers/planCards";
import { fakeStudioTimersEachTest, tick } from "../../../tests/helpers/studioHarness";
import { waitsForRound } from "./gameRounds";

fakeStudioTimersEachTest();

const part = (id: string, ...needs: string[]) => ({
  id,
  title: `Round ${id}`,
  goal: `Build round ${id}.`,
  kind: "implement" as const,
  area: "code",
  needs: needs.map((on) => ({ on, moment: "approved" as const })),
});
const ROUNDS = { parts: [part("one"), part("two", "one")], required_actions: [] };

describe("a game's rounds", () => {
  it("hold a part built on another part's change, in a game's project only", () => {
    const [one, two] = ROUNDS.parts as [ReturnType<typeof part>, ReturnType<typeof part>];
    expect(waitsForRound(one, ROUNDS.parts, true)).toBe(false);
    expect(waitsForRound(two, ROUNDS.parts, true)).toBe(true);
    expect(waitsForRound(two, ROUNDS.parts, false)).toBe(false);
    // An answer is no round to play.
    const answer = { ...one, kind: "research" as const };
    expect(waitsForRound(two, [answer, two], true)).toBe(false);
  });

  it("start one at a time: the next waits for the person after the first has merged", async () => {
    const planned = vi.fn();
    const h = await plannerWithPlanCard({}, async (home) => {
      const { repo } = await home.repos.setup({ kind: "init", name: "moth-post" });
      Object.assign((home.supervisor as unknown as { options: object }).options, {
        gameNotebook: { isGame: (id: string) => id === repo.id },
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
