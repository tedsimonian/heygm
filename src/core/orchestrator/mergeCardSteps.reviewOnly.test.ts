import { emptyValidation } from "@shared/liveValidation";
import { describe, expect, it } from "vitest";
import { deliveringFromAnotherBranch, original } from "../../../tests/helpers/savedStory";

// The captain's Review first asks for one review. The review writes the
// change's first live validation record, which once read as proof still owed,
// so the merge card never came back after the pass (the whole order runs in
// reviewFirst.local.git.test.ts).
describe("show_merge_card after Review first", () => {
  const TASK = "ab12cd34";

  /** A task whose review cleared the code at the committed version, with nothing planned. */
  async function passed(reviewOnly: boolean) {
    const { at, story: saved } = await deliveringFromAnotherBranch();
    const story = { ...saved, title: "feat: share the story" };
    const { delivery } = at.tasks;
    if (reviewOnly) delivery.recordChangeEvidence(TASK, { reviewOnly: true });
    delivery.recordLiveValidation(
      TASK,
      {
        kind: "review",
        head: original,
        revision: 0,
        code: "clear",
        coverage: "complete",
        coverageReason: "The whole difference was read.",
        effects: [],
        omitted: [],
        verdict: "inconclusive",
        reason: "The code is clear.",
      },
      {
        head: original,
        reviewer: "reviewer",
        assignment: {
          head: original,
          revision: 0,
          scenarioRevision: 0,
          stateRevision: 0,
          effects: [],
        },
      },
    );
    delivery.recordChangeEvidence(TASK, { reviewVerdict: "pass", reviewSha: original });
    return { at, story };
  }

  it("keeps waiting for proof on a reviewed change nobody sent to one review", async () => {
    const { at, story } = await passed(false);
    const walk = await at.service.mergeCard.walk(TASK, story);
    expect(walk.stop).toMatchObject({ step: "proof", by: "crewmate" });
  });

  it("waits for proof once a scenario is planned after Review first", async () => {
    const { at, story } = await passed(true);
    at.tasks.delivery.recordLiveValidation(
      TASK,
      {
        kind: "plan",
        previousRevision: emptyValidation().scenarioRevision,
        reason: "The captain asked to see it run.",
        scenarios: [
          {
            id: "play",
            source: "The captain's words",
            importance: "required",
            action: "Play the change",
            expected: "It works",
            adverse: "It does not",
            environment: "The app",
            signal: "The screen",
            boundary: "The app itself",
          },
        ],
      },
      { head: original },
    );
    const walk = await at.service.mergeCard.walk(TASK, {
      ...story,
      validationRows: [{ id: "play", scenario: "Play it", evidence: "Not run yet" }],
    });
    expect(walk.stop?.step).toBe("proof");
  });
});
