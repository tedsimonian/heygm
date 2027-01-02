/**
 * Review first in its whole order over real git and the app's own merge card
 * steps (docs/delivery-rigor.md, "Raising care from a merge card"): the card,
 * the person's press, the review's pass, and the card again. The review
 * writes the change's first live validation record, which once read as proof
 * still owed, so the second card never came.
 */
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import type { RiskDeclaration } from "@shared/risk";
import { REVIEW_CAREFULLY_WORDS } from "@shared/vocabulary";
import { expect, it, vi } from "vitest";
import { scratchDir } from "../../../tests/helpers/scratchDirs";
import {
  endTurn,
  fakeHelper,
  fakeStudioTimersEachTest,
  intentOf,
  METER_RISK,
  reviewTurn,
  setup,
  tick,
} from "../../../tests/helpers/studioHarness";
import { gitRepo } from "../../../tests/helpers/studioHarnessGit";
import { stageChangePresentation } from "../pi/changePresentation";
import { type ChangeDelivery, createChangeDelivery } from "./changeDelivery";
import { ChangePresentations } from "./changePresentations";

vi.mock("../utilityQos", async (importOriginal) =>
  (await import("../../../tests/helpers/unclampedQos")).unclampedQos(importOriginal),
);
fakeStudioTimersEachTest();
// Each case chains a start, real git, a review and two cards.
vi.setConfig({ testTimeout: 20_000 });

const TITLE = "The meter reads true";
const HIGH: RiskDeclaration = {
  ...METER_RISK,
  undo: { level: "high", why: "Old readings are rewritten" },
};

/** A change that merges on this computer, committed and ready for its merge card. */
async function finished(risk: RiskDeclaration) {
  const builder = fakeHelper();
  const reviewer = fakeHelper();
  let delivery: ChangeDelivery | undefined;
  const service = () => {
    if (!delivery) throw new Error("The change delivery is wired after the harness.");
    return delivery;
  };
  const at = setup(builder, {
    helpers: [reviewer],
    realWorkspace: true,
    prepareChange: (id, input) => service().publication.preparePresentation(id, input),
    openChange: (id, input) => service().publication.open(id, input),
    mergeCardSteps: (id, story) => service().mergeCard.walk(id, story),
    completionPresentation: (id, revision, selected) =>
      service().publication.completionPresentation(id, revision, selected),
    validateLocalStory: (id) => service().publication.validateLocalStory(id),
    checkChange: (id, input) => service().checkTool.checkForStudio(id, input),
    checkCi: (id) => service().checks.readForOffer(id),
  });
  delivery = createChangeDelivery({
    tasks: at.tasks,
    repos: at.repos,
    forgeFor: () => {
      throw new Error("A task that merges locally reads no forge.");
    },
    presentations: new ChangePresentations({
      tasks: at.tasks,
      mediaDir: () => scratchDir("review-first-media-"),
      head: (id) => service().publication.presentationHead(id),
      branch: (id) => service().publication.presentationBranch(id),
    }),
  });
  const { dir } = gitRepo("meter");
  const { repo } = await at.repos.setup({ kind: "adopt", path: dir, name: "meter" });
  at.repos.configure(repo.id, { delivery: "local-only", rigor: "standard" });
  const { taskId, started } = await at.supervisor.intake.commission({
    title: "Fix the meter",
    intent: intentOf("Fix the meter reading"),
    repoId: repo.id,
  });
  await started;
  await tick();
  const worktree = at.tasks.get(taskId)?.worktreeDir;
  const spec = at.specs[0];
  if (!worktree || !spec) throw new Error("The task started with no working copy.");
  const git = (...args: string[]) =>
    execFileSync("git", ["-C", worktree, "-c", "user.name=T", "-c", "user.email=t@l", ...args], {
      encoding: "utf8",
    }).trim();
  const base = git("rev-parse", "HEAD");
  const commit = (text: string) => {
    writeFileSync(join(worktree, "meter.ts"), text);
    git("add", "meter.ts");
    git("commit", "-q", "-m", "fix(meter): read true");
    return git("rev-parse", "HEAD");
  };
  const show = async (head?: string) => {
    const story = head
      ? await stageChangePresentation(
          {
            title: TITLE,
            base,
            head,
            publishable: true,
            why: ["The meter read high."],
            whatChanged: ["The meter reads the true value."],
            before: ["The meter read high."],
            after: ["The meter reads true."],
            views: [],
            noPicture: "This changes a reading, not a view.",
            checked: [{ check: "Meter test", result: "Passed." }],
            verification: ["The meter test passed."],
            risk,
            requiredActions: [],
            unfinished: [],
          },
          { taskId, worktree, dir: scratchDir("review-first-stage-") },
        )
      : undefined;
    const said = String(
      await spec.onShowMergeCard?.({ card: { id: "merge-meter" }, ...(story ? { story } : {}) }),
    );
    await tick();
    return said;
  };
  return {
    at,
    taskId,
    commit,
    show,
    endBuilder: () => endTurn(builder, taskId),
    card: () => at.cards().find((card) => card.title === TITLE),
    /** The review clears the code, which writes the change's first live validation record. */
    pass: async (head: string) => {
      const review = at.tasks.graph
        .children(taskId)
        .find((child) => child.shape?.kind === "review");
      if (!review) throw new Error("no review");
      // Its turn is under way before it ends.
      await vi.waitFor(() => expect(reviewer.promptCalls.length).toBeGreaterThan(0));
      await reviewTurn(at, reviewer, 1, review.id, "No findings.", { code: "clear" });
      await vi.waitFor(() =>
        expect(at.tasks.get(taskId)?.delivery).toMatchObject({
          reviewVerdict: "pass",
          reviewSha: head,
          liveValidation: { scenarioRevision: 0 },
        }),
      );
      await tick();
    },
  };
}

const SHOWN = "Showed the merge card";

it("brings the merge card back after the one review the person asked for", async () => {
  const lab = await finished(METER_RISK);
  const head = lab.commit("export const meter = 1;\n");
  expect(await lab.show(head)).toContain(SHOWN);
  const card = lab.card();
  expect(card?.actions.map((action) => action.label)).toContain(REVIEW_CAREFULLY_WORDS);
  if (!card) throw new Error("no card");
  await lab.endBuilder();
  await lab.at.supervisor.cardActions.act(card.id, "review-carefully");
  await vi.waitFor(() => expect(lab.at.specs).toHaveLength(2));
  await tick();
  expect(lab.card()).toBeUndefined();

  await lab.pass(head);

  // The saved story is enough; the same words passed again work too.
  expect(await lab.show()).toContain(SHOWN);
  expect(lab.card()?.actions.map((action) => action.id)).toContain("merge");
  expect(await lab.show(head)).toContain(SHOWN);
  await lab.endBuilder();
  await lab.at.supervisor.cardActions.act(lab.card()?.id ?? "", "merge");
  await vi.waitFor(() => expect(lab.at.tasks.get(lab.taskId)?.status).toBe("done"));
  await lab.at.realWorkspace?.poolSettled();
});

it("brings a high-risk change's merge card up after its one review, with no second proof", async () => {
  const lab = await finished(HIGH);
  const head = lab.commit("export const meter = 1;\n");
  expect(await lab.show(head)).toContain("high on Undo");
  await vi.waitFor(() => expect(lab.at.specs).toHaveLength(2));
  await tick();
  await lab.endBuilder();
  await lab.pass(head);
  expect(await lab.show()).toContain(SHOWN);
  expect(lab.card()?.actions.map((action) => action.id)).toContain("merge");
});

it("still asks for the proof of a scenario the helper planned on a high-risk change", async () => {
  const lab = await finished(HIGH);
  const head = lab.commit("export const meter = 1;\n");
  expect(await lab.show(head)).toContain("high on Undo");
  await vi.waitFor(() => expect(lab.at.specs).toHaveLength(2));
  await tick();
  await lab.endBuilder();
  await lab.pass(head);
  lab.at.tasks.delivery.recordLiveValidation(
    lab.taskId,
    {
      kind: "plan",
      previousRevision: 0,
      reason: "A finding asked to see it run.",
      scenarios: [
        {
          id: "reads-true",
          importance: "required",
          action: "Open the meter.",
          expected: "It reads true.",
          adverse: "It reads high.",
          environment: "This computer",
          source: "The review",
          signal: "The reading shows.",
          boundary: "The meter",
          observedBy: "The meter test",
        },
      ],
    },
    { head },
  );
  expect(await lab.show()).toContain("Missing (proof)");
  expect(lab.card()).toBeUndefined();
});
