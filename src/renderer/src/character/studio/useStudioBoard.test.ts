import { modelNames } from "@shared/modelDisplayName";
import { type SlotModelView, TRACKED_FAMILIES } from "@shared/modelSlots";
import { taskFactsOf } from "@shared/taskFacts";
import type { TaskView } from "@shared/tasks";
import { describe, expect, it } from "vitest";
import { studioFacts, studioLabelNames, studioModelNames } from "./useStudioBoard";

const rule = TRACKED_FAMILIES.openrouter;
if (!rule || rule === "every" || !rule.ids[1]) throw new Error("Missing OpenRouter example");

const model: SlotModelView = {
  provider: "openrouter",
  providerLabel: "OpenRouter",
  id: rule.ids[1],
  label: "Anthropic: Claude Opus Latest",
  slots: [],
};
const task = {
  id: "studio",
  kind: "work" as const,
  status: "active" as const,
  model: `${model.provider}/${model.id}`,
};

describe("studio name projection", () => {
  it("follows the assigned offering without changing the task or catalog", () => {
    expect(studioModelNames([task], modelNames([model]))).toEqual({ studio: "Claude Opus Latest" });
    expect(task.model).toBe(`${model.provider}/${model.id}`);
    expect(model.label).toBe("Anthropic: Claude Opus Latest");
  });
  it("replaces the name on a reroute and follows a late catalog", () => {
    const rerouted = { ...task, model: "custom/new-model" };
    expect(studioModelNames([rerouted], modelNames([model]))).toEqual({ studio: "new-model" });
    const custom = {
      ...model,
      provider: "custom",
      id: "new-model",
      label: "Research: Preview build",
    };
    expect(studioModelNames([rerouted], modelNames([model, custom]))).toEqual({
      studio: "Research: Preview build",
    });
  });
  it("never invents an assignment and excludes non-studio or closed work", () => {
    expect(studioModelNames([{ ...task, model: null }], modelNames([model]))).toEqual({});
    expect(
      studioModelNames(
        [
          { ...task, status: "done" },
          { ...task, id: "question", kind: "question" },
        ],
        modelNames([model]),
      ),
    ).toEqual({});
  });
});

// A plan, approved by the person: "a choice between a few options:
// model name, task key, or a short max-3-word desc of the task". A key or a
// short title shows from arrival, before a model is assigned.
describe("studio label choice", () => {
  const arrived = {
    ...task,
    model: null,
    key: "HGM-13224",
    title: "Plan helper labels: model, task key or short description",
  };
  it("shows the task's key, with or without a model", () => {
    expect(
      studioLabelNames([{ ...arrived, model: task.model }], "key", modelNames([model])),
    ).toEqual({ studio: "HGM-13224" });
    expect(studioLabelNames([arrived], "key", modelNames([model]))).toEqual({
      studio: "HGM-13224",
    });
  });
  it("shows the short title as written, else the title cut after its third word", () => {
    expect(
      studioLabelNames(
        [{ ...arrived, shortTitle: "Studio label choice" }],
        "short",
        modelNames([model]),
      ),
    ).toEqual({ studio: "Studio label choice" });
    expect(studioLabelNames([arrived], "short", modelNames([model]))).toEqual({
      studio: "Plan helper labels…",
    });
  });
  // A review's title is the host's "Review: " before its builder's
  // title, so its cut read "Review: App change…". The person chose a label
  // saying it is a review and naming the builder: "Review: Draft PR send".
  describe("a reviewer", () => {
    const builder = { ...arrived, id: "builder", key: "HGM-12258" };
    const reviewer = {
      ...arrived,
      key: "HGM-14961",
      title: "Review: Plan helper labels: model, task key or short description",
      reviewOf: "builder",
    };
    it("names its builder's short title, else its builder's cut title", () => {
      expect(
        studioLabelNames(
          [{ ...builder, shortTitle: "Draft PR send" }, reviewer],
          "short",
          modelNames([model]),
        ),
      ).toEqual({ builder: "Draft PR send", studio: "Review: Draft PR send" });
      expect(studioLabelNames([builder, reviewer], "short", modelNames([model])).studio).toBe(
        "Review: Plan helper labels…",
      );
    });
    it("names a builder that is on the board but not out", () => {
      expect(
        studioLabelNames(
          [{ ...builder, status: "open" as const }, reviewer],
          "short",
          modelNames([model]),
        ),
      ).toEqual({ studio: "Review: Plan helper labels…" });
    });
    it("keeps its own short title with no builder on the board", () => {
      expect(studioLabelNames([reviewer], "short", modelNames([model]))).toEqual({
        studio: "Review: Plan helper…",
      });
    });
    it("shows its own key under Task key", () => {
      expect(studioLabelNames([builder, reviewer], "key", modelNames([model])).studio).toBe(
        "HGM-14961",
      );
    });
  });
  it("keeps Model's empty label before assignment", () => {
    expect(studioLabelNames([arrived], "model", modelNames([model]))).toEqual({});
  });
  it("labels only studio that are out", () => {
    expect(studioLabelNames([{ ...arrived, status: "done" }], "key", modelNames([model]))).toEqual(
      {},
    );
  });
});

describe("studio summary facts", () => {
  const row = {
    ...task,
    key: "DEMO-14",
    projectId: "demo",
    parentId: null,
    title: "Refactor the sign-in flow",
    goal: null,
    priority: 2,
    activity: "idle" as const,
    tier: null,
    closedReason: null,
    startPolicy: "when-ready" as const,
    flags: { blocked: false, held: false, needsYou: false, ready: true },
    blockedBy: [],
    blocks: [],
    children: { total: 0, closed: 0 },
    assignee: "helper 3",
    repo: null,
    delivery: null,
    outcomeSummary: null,
    waitingCardId: null,
    createdAt: 1,
    updatedAt: 1,
    startedAt: 1,
    closedAt: null,
  } satisfies TaskView;
  const names = modelNames([model]);
  it("carries each helper's row and the one name lookup into the shared projection", () => {
    const facts = studioFacts(
      [{ ...row, tier: "high", workPosture: { state: "active", reason: "checks" } }],
      names,
    );
    const studio = facts.studio;
    if (!studio) throw new Error("The helper has no summary");
    expect(taskFactsOf(studio.task, studio.modelName)).toEqual({
      key: "DEMO-14",
      title: "Refactor the sign-in flow",
      status: { mark: "working", word: "Working", reason: "Waiting for checks", wait: "checks" },
      // The board paints at once; Now waits for the record's read.
      now: undefined,
      model: "Claude Opus Latest",
      tier: "high",
      reasoning: null,
      reason: null,
      // Why this model is the record's read alone.
      why: null,
      delivery: null,
      // The task's own browser is the record's read alone.
      browser: null,
      priority: null,
    });
  });
  it("has an entry only for studio that are out", () => {
    expect(
      studioFacts(
        [
          { ...row, status: "done" },
          { ...row, id: "question", kind: "question" },
        ],
        names,
      ),
    ).toEqual({});
  });
});
