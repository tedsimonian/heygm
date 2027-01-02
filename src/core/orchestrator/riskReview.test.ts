/**
 * Which finished changes an independent review passes before the person is
 * asked to merge them (docs/delivery-rigor.md, "A high-risk change is
 * reviewed first"): a change rated high anywhere is reviewed by itself, one
 * rated medium offers Review first, and one rated low offers neither.
 *
 * Real git: the task's working copy is a real checkout on a local-only
 * project, so the review reads a real commit. The story steps and the
 * story's card body are stand-ins, as in helperCards.localRework.test.ts.
 */

import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import type { ChangePresentation } from "@shared/changePresentation";
import type { Rigor } from "@shared/rigor";
import type { RiskDeclaration } from "@shared/risk";
import { REVIEW_CAREFULLY_WORDS } from "@shared/vocabulary";
import { expect, it, vi } from "vitest";
import {
  endTurn,
  fakeHelper,
  fakeStudioTimersEachTest,
  intentOf,
  METER_RISK,
  setup,
  tick,
} from "../../../tests/helpers/studioHarness";
import { gitRepo } from "../../../tests/helpers/studioHarnessGit";
import { removeOnceGitEnds } from "../../../tests/helpers/trackedGit";
import { presentationCardBody, presentationContentHash } from "../forge";
import { firstVersionTask } from "../game/firstVersion";
import type { SpawnIntent } from "./intentBrief";
import type { MergeCardWalk } from "./mergeCardSteps";

vi.mock("../utilityQos", async (importOriginal) =>
  (await import("../../../tests/helpers/unclampedQos")).unclampedQos(importOriginal),
);
vi.mock("../workspace/gitProcess", async (importOriginal) =>
  (await import("../../../tests/helpers/trackedGit")).trackedGitProcess(importOriginal),
);

vi.setConfig({ testTimeout: 10_000 });

fakeStudioTimersEachTest();

const TITLE = "The meter keeps its readings";
const LOW: RiskDeclaration = {
  ...METER_RISK,
  evidence: { level: "low", why: "The meter was run end to end" },
};
const HIGH: RiskDeclaration = {
  ...METER_RISK,
  undo: { level: "high", why: "Old readings are rewritten" },
};

/** A Default local-only task that committed its change and saved its story at `risk`. */
async function finished(
  risk: RiskDeclaration,
  autonomy = false,
  filed?: Rigor,
  intent: SpawnIntent = intentOf("keep the meter's readings"),
) {
  let story: ChangePresentation | undefined;
  let next: MergeCardWalk | undefined;
  const helper = fakeHelper();
  const h = setup(helper, {
    realWorkspace: true,
    completionPresentation: async (_taskId: string, revision: number) => {
      if (!story) throw new Error("No story yet");
      return {
        title: story.title,
        body: presentationCardBody(story),
        riskDeclaration: story.risk,
        requiredActions: story.requiredActions,
        pictures: story.pictures,
        revision,
      };
    },
    prepareChange: async () => "Prepared presentation 1.",
    openChange: async () => "Opened the change.",
    checkChange: async () => "Checks passed.",
    mergeCardSteps: async () => structuredClone(next as MergeCardWalk),
  });
  const project = gitRepo("meter");
  const { repo } = await h.repos.setup({ kind: "adopt", path: project.dir, name: "meter" });
  h.repos.configure(repo.id, { delivery: "local-only", rigor: "standard", autonomy });
  const { taskId, started } = await h.supervisor.intake.commission({
    title: "Keep the meter's readings",
    intent,
    repoId: repo.id,
    ...(filed ? { shape: { rigor_ask: filed } } : {}),
  });
  await started;
  await tick();
  const worktree = h.tasks.get(taskId)?.worktreeDir;
  if (!worktree) throw new Error("no working copy");
  const git = (...args: string[]) =>
    execFileSync(
      "git",
      ["-C", worktree, "-c", "user.name=Test", "-c", "user.email=test@localhost", ...args],
      { encoding: "utf8" },
    ).trim();
  const base = git("rev-parse", "HEAD");
  writeFileSync(join(worktree, "meter.ts"), "export const meter = 1;\n");
  git("add", "meter.ts");
  git("commit", "--quiet", "-m", "fix: keep the readings");
  const head = git("rev-parse", "HEAD");
  const saved: ChangePresentation = {
    version: 1,
    taskId,
    revision: 1,
    destination: { kind: "local", project: repo.id },
    title: TITLE,
    base,
    head,
    why: ["The meter forgot its readings."],
    whatChanged: ["The meter keeps them."],
    before: ["Readings were lost."],
    after: ["Readings stay."],
    views: [],
    noPicture: "This changes what is kept, not a view.",
    verification: ["The meter test passed."],
    risk,
    requiredActions: [],
    unfinished: [],
    projectText: "",
    assets: [],
    pictures: [],
  };
  story = saved;
  h.tasks.delivery.updateChangePresentation(taskId, (current) => ({
    ...(current ?? {}),
    revisions: [saved],
    receipts: current?.receipts ?? [],
    completion: { revision: 1, head, contentHash: presentationContentHash(saved) },
  }));
  return {
    h,
    taskId,
    head,
    show: async () => {
      next = {
        did: ["Prepared the committed story."],
        ready: { revision: 1, title: TITLE, head },
      };
      const answer = await h.specs[0]?.onShowMergeCard?.({ card: { id: "merge-meter" } });
      await tick();
      return String(answer);
    },
    endTurn: () => endTurn(helper, taskId),
    card: () => h.cards().find((entry) => entry.title === TITLE),
    care: () => h.tasks.policiesOf(h.tasks.get(taskId))?.rigor.value,
    reviews: () => h.tasks.graph.children(taskId).filter((child) => child.shape?.kind === "review"),
    done: () => removeOnceGitEnds(project.dir),
  };
}

it("reviews a high-risk change by itself, once, before the person is asked", async () => {
  const at = await finished(HIGH);
  const [first, second] = await Promise.all([at.show(), at.show()]);
  const [review] = at.reviews();
  expect(at.reviews()).toHaveLength(1);
  expect(first).toContain("high on Undo");
  expect(first).toContain(`Review ${review?.key}`);
  expect(second).toContain(`Review ${review?.key}`);
  expect(await at.show()).toContain(`Review ${review?.key}`);
  expect(at.reviews()).toHaveLength(1);
  expect(at.card()).toBeUndefined();
  expect(at.care()).toBe("reviewed");
  expect(at.h.tasks.timeline(at.taskId).map((event) => event.text)).toContainEqual(
    expect.stringContaining(`review ${review?.key} of version ${at.head.slice(0, 7)}`),
  );
  // The pass brings the card, with nothing left to review.
  at.h.tasks.delivery.recordChangeEvidence(at.taskId, {
    reviewVerdict: "pass",
    reviewSha: at.head,
  });
  await at.show();
  expect(at.card()?.actions.map((action) => action.label)).not.toContain(REVIEW_CAREFULLY_WORDS);
  expect(at.card()).toBeDefined();
  await at.done();
});

it("makes a high-risk change's review the only check", async () => {
  const at = await finished(HIGH);
  expect(await at.show()).toContain("run no live validation");
  expect(at.reviews()).toHaveLength(1);
  expect(at.h.tasks.get(at.taskId)?.delivery?.reviewOnly).toBe(true);
  await at.done();
});

it("shows a game's first version to the person with no review, however it is rated", async () => {
  const at = await finished(
    HIGH,
    false,
    undefined,
    firstVersionTask({ name: "Meter", folder: "/games/meter" }).intent,
  );
  await at.show();
  expect(at.reviews()).toHaveLength(0);
  expect(at.card()).toBeDefined();
  expect(at.care()).toBe("standard");
  await at.done();
});

it("keeps a high-risk change that merges on its own from merging before its review", async () => {
  const at = await finished(HIGH, true);
  await at.show();
  expect(at.reviews()).toHaveLength(1);
  expect(at.card()).toBeUndefined();
  expect(at.h.tasks.get(at.taskId)?.status).toBe("active");
  await at.done();
});

it("tells the helper when the review could not start, and shows no card", async () => {
  const at = await finished(HIGH);
  vi.spyOn(at.h.supervisor.intake, "commissionReview").mockRejectedValue(
    new Error("No model can review now."),
  );
  const answer = await at.show();
  expect(answer).toContain("could not start that review: No model can review now.");
  expect(answer).toContain("needs_gm");
  expect(at.card()).toBeUndefined();
  expect(at.care()).toBe("reviewed");
  await at.done();
});

it("reviews a high-risk change filed at Quick, since nobody knew its risk then", async () => {
  const at = await finished(HIGH, false, "quick");
  await at.show();
  expect(at.reviews()).toHaveLength(1);
  expect(at.care()).toBe("reviewed");
  await at.done();
});

it("lets a lower care the person set on the running task stand", async () => {
  const at = await finished(HIGH);
  at.h.tasks.updateFields(at.taskId, { policies: { rigor: "standard" } }, "person");
  await at.show();
  expect(at.reviews()).toHaveLength(0);
  expect(at.card()?.actions.map((action) => action.label)).toContain(REVIEW_CAREFULLY_WORDS);
  await at.done();
});

it("offers Review first on a medium-risk local change, and none on a low one", async () => {
  const medium = await finished(METER_RISK);
  await medium.show();
  expect(medium.reviews()).toHaveLength(0);
  const card = medium.card();
  expect(card?.actions.map((action) => action.label)).toContain(REVIEW_CAREFULLY_WORDS);
  if (!card) throw new Error("no card");
  await medium.endTurn();
  await medium.h.supervisor.cardActions.act(card.id, "review-carefully");
  await vi.waitFor(() => expect(medium.reviews()).toHaveLength(1));
  expect(medium.care()).toBe("reviewed");
  expect(medium.h.tasks.get(medium.taskId)?.delivery?.reviewOnly).toBe(true);
  await medium.done();

  const low = await finished(LOW);
  await low.show();
  expect(low.card()?.actions.map((action) => action.label)).not.toContain(REVIEW_CAREFULLY_WORDS);
  await low.done();
});
