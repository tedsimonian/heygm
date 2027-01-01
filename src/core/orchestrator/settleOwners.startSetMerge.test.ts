/**
 * A task the first mate set at its start to merge by itself under a heard
 * direction's item shows its merge card, the app reads the merge question, and
 * merges at green only when the answer is that this direction covers the
 * change, naming the direction and item on the card. An unsure answer, an ask
 * naming any direction, or an unclear kept reading of
 * it, keeps the card for the captain's click with the reason on it. Drives a
 * real CrewSupervisor and change delivery through the kept merge fixture
 * (tests/helpers/crewHarnessGit.ts), a real project folder.
 */

import type { DecisionAnswer } from "@shared/decisions";
import { describe, expect, it, vi } from "vitest";
import { fakeCrewTimersEachTest, tick } from "../../../tests/helpers/crewHarness";
import { APPROVED, approved } from "../../../tests/helpers/crewHarnessGit";
import type { ComputerCopiesSide } from "../computers/copies";
import { nativeServing } from "../decisions/decisionModel";
import type { EventScreenModels } from "../decisions/eventScreen";
import { DecisionStore } from "../storage/decisionStore";

vi.mock("../utilityQos", async (importOriginal) =>
  (await import("../../../tests/helpers/unclampedQos")).unclampedQos(importOriginal),
);

fakeCrewTimersEachTest();

const FIXES = {
  id: "d-meter-fixes",
  text: "In meter, a pull request that is only one of these merges on its own once all its checks pass: 1. A fix for a held batch. 2. Tests added or repaired, never weakened. Everything else asks first.",
  revision: 1,
  origin: "captain-turn" as const,
  heard: { from: "turn" as const },
  scope: "meter",
};

const DOCS = {
  ...FIXES,
  id: "d-meter-docs",
  text: "In meter, ask me before merging any change to the docs.",
};

/**
 * A start-set task's merge card, offered with the merge question answering
 * `merge` and each direction's reading answering `reading`.
 */
async function offered(
  reading: string,
  merge: Pick<DecisionAnswer, "value" | "outcome">,
  setBy: "direction" | "project" = "direction",
) {
  let on = false;
  const decide = vi.fn<EventScreenModels["decide"]>(async (_caller, _state, questions) => {
    const serving = nativeServing(questions, "meter-decision-model");
    return Object.fromEntries(
      Object.keys(questions).map((id) => [
        id,
        id === "merge"
          ? { ...merge, version: serving.versions.merge ?? "" }
          : { value: reading, outcome: "answered" as const, version: serving.versions[id] ?? "" },
      ]),
    );
  });
  const h = await approved({
    mergeDecision: (db) => ({
      models: { allowsUse: () => on, switchMark: () => 0, decide },
      ledger: new DecisionStore(db),
      words: () => "Repair the held batch",
      directions: () => [FIXES, DOCS],
    }),
    copiesOf: () =>
      ({
        fileStats: async () => [{ path: "src/meter/batch.ts", status: "M", added: 6, deleted: 2 }],
      }) as unknown as ComputerCopiesSide,
  });
  if (setBy === "project")
    h.repos.configure(h.tasks.get(h.taskId)?.repoId ?? "", { autonomy: true });
  else
    h.tasks.updateFields(
      h.taskId,
      {
        policies: {
          autonomy: true,
          autonomyDirection: { id: FIXES.id, revision: FIXES.revision, item: "1" },
        },
      },
      "firstmate",
    );
  on = true;
  // The fixture's first card went up before the task was set to merge by
  // itself; an open merge card for the same pull request would supersede the
  // app's approval of the new one.
  h.supervisor.closeCard(h.card.id, { kind: "crewmate", taskId: h.taskId }, "replaced");
  await h.supervisor.steer.steerCrewmate(h.taskId, "show the merge card again");
  await h.emit("Ready to merge the batch fix");
  h.crewmate.finishPrompt();
  await tick();
  const card = () => h.cards().find((entry) => entry.title === "Ready to merge the batch fix");
  return { h, card };
}

describe("a task set at its start to merge by itself under a direction", () => {
  it("merges at green when the question says the direction covers it, naming the direction and item on its card", async () => {
    const { h, card } = await offered("none", {
      value: `merge:d:${FIXES.id}`,
      outcome: "answered",
    });
    await vi.waitFor(() => expect(h.forge.merges).toEqual([APPROVED]));
    expect(card()?.body).toContain(
      "Set by your GM at the start, from item 1 of your direction d:d-meter-fixes.",
    );
  });

  // The maintainer's rule: always ask when the person gave no clear yes before.
  it.each([
    ["cannot tell", { value: "unsure", outcome: "abstained" as const }],
    ["fails", { value: "unsure", outcome: "failed" as const }],
    ["finds no direction covering it", { value: "none", outcome: "answered" as const }],
    [
      "answers ask naming another direction",
      { value: `ask:d:${DOCS.id}`, outcome: "answered" as const },
    ],
  ])("keeps the card for the user when the merge question %s", async (_when, answer) => {
    const { h, card } = await offered("none", answer);
    await vi.waitFor(() => expect(card()?.actions.length).toBeGreaterThan(0));
    expect(card()?.body).toContain(
      "HeyGM could not tell whether you allowed this merge, so it asks you.",
    );
    expect(h.forge.merges).toEqual([]);
  });

  it("keeps the card for the captain when the merge question answers ask naming that direction", async () => {
    const { h, card } = await offered("none", {
      value: `ask:d:${FIXES.id}`,
      outcome: "answered",
    });
    await vi.waitFor(() => expect(card()?.actions.length).toBeGreaterThan(0));
    expect(card()?.body).toContain(
      "You asked to decide about changes like this yourself, so it waits for your yes.",
    );
    expect(h.forge.merges).toEqual([]);
  });

  it("keeps the card for the captain when the direction's kept reading is unsure", async () => {
    const { h, card } = await offered("unsure", { value: "unsure", outcome: "abstained" });
    await vi.waitFor(() => expect(card()?.actions.length).toBeGreaterThan(0));
    expect(card()?.body).toContain(
      "The decision model has no clear risk reading of your direction d:d-meter-fixes, so this merge asks you.",
    );
    expect(h.forge.merges).toEqual([]);
  });
});

describe("a task in a project set to merge on its own, with standing directions", () => {
  it.each([
    ["cannot tell", "abstained" as const],
    ["fails", "failed" as const],
  ])(
    "asks the user when the merge question %s, and their click merges it",
    async (_when, outcome) => {
      const { h, card } = await offered("none", { value: "unsure", outcome }, "project");
      await vi.waitFor(() => expect(card()?.actions.length).toBeGreaterThan(0));
      expect(card()?.body).toContain(
        "HeyGM could not tell whether you allowed this merge, so it asks you.",
      );
      expect(h.forge.merges).toEqual([]);
      h.supervisor.cardActions.act(card()?.id ?? "", "merge");
      await vi.waitFor(() => expect(h.forge.merges).toEqual([APPROVED]));
    },
  );

  it("merges on the project's setting when no direction covers the change", async () => {
    const { h } = await offered("none", { value: "none", outcome: "answered" }, "project");
    await vi.waitFor(() => expect(h.forge.merges).toEqual([APPROVED]));
  });
});
