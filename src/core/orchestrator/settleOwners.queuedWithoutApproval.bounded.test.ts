/**
 * A merge the app sends with no kept approval - the GM's
 * settle_task, or the person's click on a GM's merge card - that
 * the host's own merge queue takes, as the settle owners hold it once the
 * queue merges it.
 * Each case drives a real StudioSupervisor through the studio harness
 * (tests/helpers/studioHarness.ts) on the kept merge fixture's real project
 * folder (tests/helpers/studioHarnessGit.ts), and reads what project files
 * count from the change records (`personMergeCommits`).
 */

import { describe, expect, it, vi } from "vitest";
import {
  fakeStudioTimersEachTest,
  SETTLE_MERGE,
  settleLines,
  tick,
} from "../../../tests/helpers/studioHarness";
import { APPROVED, approved, editPolicies } from "../../../tests/helpers/studioHarnessGit";
import { personMergeCommits } from "../projectFiles/personMerges";
import { ChangeStore } from "../storage/changeStore";

// This file chains real git and is not about the utility-QoS clamp, so what
// the product spawns runs at this run's own priority (tests/helpers/unclampedQos.ts).
vi.mock("../utilityQos", async (importOriginal) =>
  (await import("../../../tests/helpers/unclampedQos")).unclampedQos(importOriginal),
);

fakeStudioTimersEachTest();

type Harness = Awaited<ReturnType<typeof approved>>;

async function settle(times = 5): Promise<void> {
  for (let i = 0; i < times; i += 1) await tick();
}

/** The user's click on a merge card of the GM's, and its settle run to its end. */
async function clickGmMerge(h: Harness): Promise<void> {
  const before = settleLines(h.tasks, h.taskId).length;
  const card = h.supervisor.addGmCard({
    taskId: h.taskId,
    requiredActions: [],
    title: "Merge the meter",
    body: "<p>The meter fix is ready.</p><p>Its checks ran on the pushed version.</p>",
    actions: [{ id: "merge-pr", label: "Merge", default: true, effect: SETTLE_MERGE }],
  });
  h.supervisor.cardActions.act(card, "merge-pr");
  // A merge that closes the task adds no line of its own; a refusal does.
  await vi.waitFor(() =>
    expect(
      h.tasks.get(h.taskId)?.status === "done" ||
        settleLines(h.tasks, h.taskId)
          .slice(before)
          .some((line) => line.startsWith("Cannot merge")),
    ).toBe(true),
  );
  await vi.waitFor(() => expect(h.supervisor.settling.locks.holder(h.taskId)).toBeUndefined());
}

// Intent: Filed from an earlier task in its helper's words: "A merge
// with no kept approval records nothing when the host answers queued", so
// "the queue's later merge is read as one made outside the app" and "its
// .heygm change waits for Apply". The goal: such a merge, "which the
// queue then merges at the version handed over, counts as the person's for
// project files instead of waiting for Apply". A merge at another version, or
// one nothing handed to the queue, still waits, and so does one after a kept
// approval read that the host took that version out of the queue
// (docs/project-files.md, "Which text runs"; docs/forge.md, "The host's
// merge queue").
// Bounded check: every sender with no kept approval, every way the app then
// reads the queue's merge after the watch saw it, and every version found,
// run on the real settle, merge and change records; and, beside the
// helper's own card, a kept approval that sent the same version again, with
// and without reading its removal.
describe("a merge with no kept approval that the host's merge queue took", () => {
  const LATER = "laterpush004";
  const senders = {
    // Autonomy on approves from the helper's card; that approval is
    // withdrawn, as a card taken down withdraws it, so the GM's merge
    // keeps none. The checks fail while it stands, so it sends nothing.
    "the GM's settle_task": async (h: Harness, held: boolean) => {
      h.forge.states = ["failure"];
      editPolicies(h, { autonomy: true });
      await tick();
      h.supervisor.settling.approvals.endAuthorization(
        h.taskId,
        "superseded",
        "the case reads the GM's own merge",
      );
      if (!held) h.forge.states = ["success"];
      await h.supervisor.settling.settle.settleTaskDetailed(h.taskId, "merge-pr");
      h.forge.states = ["success"];
    },
    "the user's click on a GM's merge card": async (h: Harness, held: boolean) => {
      h.supervisor.closeCard(h.card.id, { kind: "helper", taskId: h.taskId }, "replaced");
      await tick();
      if (held) h.forge.states = ["failure"];
      await clickGmMerge(h);
      h.forge.states = ["success"];
    },
    "the user's click on a GM's merge card beside the helper's": async (
      h: Harness,
      held: boolean,
    ) => {
      if (held) h.forge.states = ["failure"];
      await clickGmMerge(h);
      h.forge.states = ["success"];
    },
  } as const;
  // What closes the task when the watch's read of the merge kept it open.
  const readers = {
    "the GM's settle_task": async (h: Harness) => {
      await h.supervisor.settling.settle.settleTaskDetailed(h.taskId, "merge-pr");
    },
    "the user's click on a new GM's merge card": clickGmMerge,
    "the GM's close as merged on its helper's finished report": async (h: Harness) => {
      await h.supervisor.steer.steerHelper(h.taskId, "report the merge");
      // A merge card still up asks the person, which holds a done close:
      // its helper takes it down with the report.
      if (h.cards().some((card) => card.id === h.card.id))
        h.supervisor.closeCard(h.card.id, { kind: "helper", taskId: h.taskId }, "merged");
      await h.specs[0]?.onReport?.("The queue merged #7.", undefined, { finished: true });
      h.helper.finishPrompt();
      await settle(3);
      await h.supervisor.settling.done.close(h.taskId, { why: "merged", deliveredIn: "#7" });
    },
  } as const;
  const versions = [
    "the version handed over",
    "a later push",
    "the version sent, with nothing handed to the queue",
  ] as const;
  type Found =
    | (typeof versions)[number]
    | "the version handed over, after a kept approval sent it again"
    | "the version handed over, after a kept approval sent it again and read its removal";
  const sendersNamed = Object.keys(senders) as (keyof typeof senders)[];
  const readersNamed = Object.keys(readers) as (keyof typeof readers)[];
  const cases: { sender: keyof typeof senders; reader: keyof typeof readers; found: Found }[] = [
    ...sendersNamed.flatMap((sender) =>
      readersNamed.flatMap((reader) => versions.map((found) => ({ sender, reader, found }))),
    ),
    ...(
      [
        "the version handed over, after a kept approval sent it again",
        "the version handed over, after a kept approval sent it again and read its removal",
      ] as const
    ).map((found) => ({
      sender: "the user's click on a GM's merge card beside the helper's" as const,
      reader: "the GM's settle_task" as const,
      found,
    })),
  ];

  it("covers every sender, reader and version found", () => {
    expect(cases).toHaveLength(29);
  });

  // A loop rather than it.each, whose names cut each value at 40 characters.
  for (const { sender, reader, found } of cases)
    it(`${sender}; merged at ${found}; read by the watch, then ${reader}`, async () => {
      const counts =
        found === "the version handed over" ||
        found === "the version handed over, after a kept approval sent it again";
      const h = await approved();
      h.forge.hostQueue = true;
      const held = found === "the version sent, with nothing handed to the queue";
      await senders[sender](h, held);
      expect(h.forge.sends).toBe(held ? 0 : 1);
      h.helper.finishPrompt();
      await tick();
      if (found.includes("kept approval")) {
        // The user's click on the helper's own card: a kept approval of
        // the same version, which the queue takes once more.
        h.supervisor.cardActions.act(h.card.id, "merge");
        await vi.waitFor(() =>
          expect(h.authorization()).toMatchObject({
            waiting: { on: "host-queue", head: APPROVED },
            handed: { head: APPROVED },
          }),
        );
        h.helper.finishPrompt();
        await tick();
        if (found.endsWith("read its removal")) {
          h.forge.inQueue = false;
          await h.supervisor.settling.kept.runMergeAuthorization(h.taskId);
          await vi.waitFor(() => expect(h.authorization()?.waiting?.on).toBe("host-removed"));
          h.helper.finishPrompt();
          await tick();
        }
      }
      // The queue merges it; for a later push, or nothing handed, a person
      // merges it on the host.
      if (found === "a later push") h.forge.headSha = LATER;
      h.forge.queueMerges();
      await h.supervisor.settling.settle.reconcileExternalMerge(h.taskId);
      await vi.waitFor(() => expect(h.supervisor.settling.locks.holder(h.taskId)).toBeUndefined());
      if (h.tasks.get(h.taskId)?.status !== "done") {
        h.helper.finishPrompt();
        await settle(3);
        await readers[reader](h);
      }
      await vi.waitFor(() => expect(h.supervisor.settling.locks.holder(h.taskId)).toBeUndefined());

      const record = h.tasks.get(h.taskId);
      const changes = new ChangeStore(h.db).list().filter((one) => one.taskId === h.taskId);
      expect({
        status: record?.status,
        closedReason: record?.closedReason,
        counted: personMergeCommits(changes, record?.repoId ?? ""),
      }).toEqual({
        status: "done",
        closedReason: "merged",
        counted: counts ? [{ sha: `squash-${APPROVED}` }] : [],
      });
      await h.supervisor.disposeAll();
    });
});
