import { join } from "node:path";
import type { Card } from "@shared/cards";
import type { JudgeVerdict } from "@shared/factory/gameJudgement";
import type { GameVersion } from "@shared/factory/gameVersions";
import { BUILD_PACE_NAME, BUILD_PACES } from "@shared/game/keepBuilding";
import { englishOf, type Said } from "@shared/i18n/said";
import { describe, expect, it, onTestFinished } from "vitest";
import { fakeCrewTimersEachTest, tick } from "../../../tests/helpers/crewHarness";
import { plannerWithPlanCard, strip } from "../../../tests/helpers/planCards";
import { scratchDir } from "../../../tests/helpers/scratchDirs";
import { costCardId } from "../orchestrator/costLimits";
import type { TaskRecord } from "../storage/taskRecords";
import { KeepBuilding } from "./keepBuilding";

fakeCrewTimersEachTest();

const part = (id: string, ...needs: string[]) => ({
  id,
  title: `Round ${id}`,
  goal: `Build round ${id}.`,
  kind: "implement" as const,
  area: "code",
  needs: needs.map((on) => ({ on, moment: "approved" as const })),
});

/** An approved plan of two parts in a game, with the answer its card brought. */
async function approved(answer?: string, byDefault = false) {
  const file = join(scratchDir("keep-building-"), "keep-building.json");
  const said: string[] = [];
  const cards: Card[] = [];
  let repoId = "";
  let sweeps = 0;
  const open = (tasks: ConstructorParameters<typeof KeepBuilding>[0]["tasks"]) =>
    new KeepBuilding({
      file,
      tasks,
      byDefault: () => byDefault,
      cards: () => cards,
      sweep: () => {
        sweeps++;
      },
      say: (line: Said) => said.push(englishOf(line)),
    });
  let keep: KeepBuilding | undefined;
  const h = await plannerWithPlanCard({}, async (home) => {
    const { repo } = await home.repos.setup({ kind: "init", name: "moth-post" });
    repoId = repo.id;
    keep = open(home.tasks);
    home.tasks.landsByItself = (record) => keep?.lands(record) === true;
    Object.assign((home.supervisor as unknown as { options: object }).options, {
      gameNotebook: { isGame: (id: string) => id === repo.id },
      keepBuilding: keep,
    });
    return {
      parts: [part("one"), part("two", "one")].map((one) => ({ ...one, repo: repo.id })),
      required_actions: [],
    };
  });
  h.supervisor.cardActions.act(h.plan.id, "build", "chrome", {
    answers: answer ? [{ name: BUILD_PACE_NAME, values: [answer], changed: true }] : [],
  });
  await tick();
  const started = h.supervisor.startPlan(h.taskId);
  if ("refused" in started) throw new Error(started.refused);
  const [one, two] = started.filed.map(({ task }) => task.id) as [string, string];
  if (!keep) throw new Error("no choice kept");
  const kept = keep;
  onTestFinished(() => kept.saved());
  const get = (id: string) => h.tasks.get(id) as TaskRecord;
  /** HeyGM's check, and the judge, of the newest version of a part. */
  const version = (
    id: string,
    head: string,
    check: "passed" | "failed" | "not-tested",
    { sentBack, judge }: { sentBack?: GameVersion["sentBack"]; judge?: JudgeVerdict } = {},
  ) =>
    h.tasks.delivery.recordChangeEvidence(id, {
      gameCheck: {
        head,
        at: 1,
        rows: [{ id: "opens", kind: "build", what: "It opens", result: check }],
      },
      gameVersions: [
        ...(get(id).delivery?.gameVersions ?? []),
        { head, at: 1, check, ...(judge ? { judge } : {}), ...(sentBack ? { sentBack } : {}) },
      ],
    });
  const lands = (id: string) => h.tasks.policiesOf(get(id))?.autonomy.value;
  return {
    h,
    keep,
    open,
    repoId,
    one,
    two,
    get,
    version,
    lands,
    said,
    cards,
    sweeps: () => sweeps,
  };
}
const DONE = { status: "done", reason: "merged", actor: "host" } as const;
const KEEP = BUILD_PACES.keepBuilding;

describe("keep building", () => {
  it("is asked once under the plan's parts, with the choice for new games picked", async () => {
    const off = await approved();
    expect(off.h.plan.body).toContain("How do you want to build these 2 parts?");
    expect(off.h.plan.body).toMatch(/value="with-me" checked/);
    expect(strip(off.h.plan.body)).not.toContain("you play it and say yes");
    const on = await approved(undefined, true);
    expect(on.h.plan.body).toMatch(/value="keep-building" checked/);
    // No answer of the person's is no yes, whatever was picked for them.
    expect(on.keep.isOn(on.repoId)).toBe(false);
  });

  it("leaves the wait and the click to the person while it is off", async () => {
    const g = await approved(BUILD_PACES.withMe);
    g.version(g.one, "a", "passed");
    expect(g.lands(g.one)).toBe(false);
    g.h.tasks.close(g.one, DONE);
    g.keep.look();
    expect(g.get(g.two).startPolicy).toBe("on-request");
    expect(g.said).toEqual([]);
  });

  it("puts a checked part in the game and starts the next one once it is there", async () => {
    const g = await approved(KEEP);
    expect(g.keep.view(g.repoId)).toEqual({ on: true });
    // The project's own setting stays: only this plan's parts go in by themselves, once checked.
    expect(g.h.repos.get(g.repoId)?.autonomy).toBe(false);
    expect(g.lands(g.one)).toBe(false);
    g.version(g.one, "a", "passed");
    expect(g.lands(g.one)).toBe(true);
    g.keep.look();
    expect(g.get(g.two).startPolicy).toBe("on-request");
    g.h.tasks.close(g.one, DONE);
    g.keep.look();
    expect(g.get(g.two).startPolicy).toBe("when-ready");
    expect(g.sweeps()).toBe(1);
    // A part put back for later stays there.
    g.h.tasks.updateFields(g.two, { startPolicy: "on-request" }, "firstmate");
    g.keep.look();
    expect(g.get(g.two).startPolicy).toBe("on-request");
  });

  it("stops at once when the person switches it off, and is still on after a restart", async () => {
    const g = await approved(KEEP);
    await g.keep.saved();
    const restarted = g.open(g.h.tasks);
    await restarted.ready;
    expect(restarted.isOn(g.repoId)).toBe(true);
    g.version(g.one, "a", "passed");
    g.keep.choose(g.repoId, false);
    expect(g.lands(g.one)).toBe(false);
    g.h.tasks.close(g.one, DONE);
    g.keep.look();
    expect(g.get(g.two).startPolicy).toBe("on-request");
    g.keep.choose(g.repoId, true);
    g.keep.look();
    expect(g.get(g.two).startPolicy).toBe("when-ready");
  });

  it("never overrides a task's own ask to be asked first", async () => {
    const g = await approved(KEEP);
    g.version(g.one, "a", "passed");
    g.h.tasks.updateFields(g.one, { policies: { autonomy: false } }, "firstmate");
    expect(g.lands(g.one)).toBe(false);
  });

  it("waits when a check failed twice in a row, though a later version passes", async () => {
    const g = await approved(KEEP);
    g.version(g.one, "a", "failed", { sentBack: ["check"] });
    expect(g.keep.view(g.repoId).stop).toBeUndefined();
    g.version(g.one, "b", "failed", { sentBack: ["check"] });
    g.version(g.one, "c", "passed");
    expect(g.keep.view(g.repoId).stop?.why).toBe("check");
    expect(g.lands(g.one)).toBe(false);
  });

  it("waits when the judge found a broken line, and says so once", async () => {
    const g = await approved(KEEP);
    g.version(g.one, "a", "passed", { judge: "breaks" });
    expect(g.keep.view(g.repoId).stop).toMatchObject({ why: "judge", about: "Round one" });
    expect(g.lands(g.one)).toBe(false);
    g.keep.look();
    g.keep.look();
    expect(g.said).toEqual([expect.stringContaining("goes against your vision")]);
  });

  it("waits when a version was not checked", async () => {
    const g = await approved(KEEP);
    g.version(g.one, "a", "not-tested");
    expect(g.keep.view(g.repoId).stop?.why).toBe("unchecked");
    expect(g.lands(g.one)).toBe(false);
  });

  it("waits for the cost limit and for any open question about the game", async () => {
    const g = await approved(KEEP);
    g.version(g.one, "a", "passed");
    const ask = (card: Partial<Card>) =>
      g.cards.splice(0, 9, {
        id: "q",
        title: "Which ending?",
        body: "",
        author: "crewmate",
        actions: [{ id: "a", label: "Sad" }],
        ...card,
      } as Card);
    ask({ id: costCardId(g.two), taskId: g.two });
    expect(g.keep.view(g.repoId).stop).toMatchObject({ why: "cost", about: "Round two" });
    ask({ taskId: g.two });
    expect(g.keep.view(g.repoId).stop).toMatchObject({ why: "question", about: "Which ending?" });
    expect(g.lands(g.one)).toBe(false);
    ask({ author: "firstmate" });
    expect(g.keep.view(g.repoId).stop?.why).toBe("question");
    // The part's own merge card is what its merge settles.
    ask({
      taskId: g.one,
      actions: [{ id: "m", label: "Add", effect: { kind: "merge", after: "close" } }],
    });
    expect(g.lands(g.one)).toBe(true);
    g.cards.length = 0;
    expect(g.keep.view(g.repoId).stop).toBeUndefined();
  });

  it("says when everything in the plan is built", async () => {
    const g = await approved(KEEP);
    for (const id of [g.one, g.two]) g.h.tasks.close(id, DONE);
    g.keep.look();
    expect(g.keep.view(g.repoId).stop?.why).toBe("built");
    expect(g.said).toEqual(["Every part of the plan is built. Time to play your game."]);
  });
});
