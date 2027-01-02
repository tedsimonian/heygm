/**
 * A Secrets use card several tasks share has no task of its own, yet each
 * task it lists waits on the person while it is up, as it did when each
 * use had a card on its task (the shared Secrets card's plan: "each row
 * naming its task"). Drives a real StudioSupervisor through the studio harness
 * and reads the record.
 */

import type { Card } from "@shared/cards";
import { describe, expect, it, vi } from "vitest";
import {
  idleLadderHarness,
  idleWakes,
  minutes,
  settle,
} from "../../../tests/helpers/idleLadderHarness";
import { endTurn, fakeStudioTimersEachTest, intentOf } from "../../../tests/helpers/studioHarness";

vi.mock("../utilityQos", async (importOriginal) =>
  (await import("../../../tests/helpers/unclampedQos")).unclampedQos(importOriginal),
);

fakeStudioTimersEachTest();

describe("a host card that lists several tasks", () => {
  const { clock, stopped } = idleLadderHarness();

  async function shared() {
    const harness = await stopped();
    const { supervisor, helper, taskId, tasks } = harness;
    const other = (
      await supervisor.intake.commission({ title: "Deploy", intent: intentOf("Start") })
    ).taskId;
    await settle();
    await endTurn(helper, other, "Done with step one.");
    const card = "card-secrets-use-shared";
    tasks.listedTasks.setReader((id) => (id === card ? [taskId, other] : []));
    supervisor.cards.hostCards.raiseHostCard({
      id: card,
      title: "Give secrets to 2 programs?",
      body: "<p>Two runs wait.</p>",
      meta: "secrets",
      actions: [{ id: "deny", label: "Not now", default: true }],
    });
    await settle();
    return { ...harness, other, card, listed: [taskId, other] };
  }

  it("holds every task it lists for the person, as a card about each, and files no row of its own", async () => {
    const { supervisor, helper, ops, tasks, idleSince, card, listed } = await shared();
    for (const task of listed) {
      expect(tasks.get(task)?.gate).toMatchObject({ kind: "person", ref: card });
      expect(supervisor.cards.openCardsFor(task).map((one) => one.id)).toEqual([card]);
    }
    expect(tasks.capture.openCardTaskFor(card)).toBeUndefined();

    const prompts = helper.promptCalls.length;
    for (const rung of [10, 20, 50]) {
      clock.now = idleSince + minutes(rung);
      supervisor.watch.reconcileIdle(clock.now);
      await supervisor.watch.sweepGates(clock.now);
      await settle();
    }
    expect(helper.promptCalls).toHaveLength(prompts);
    expect(idleWakes(ops)).toEqual([]);

    supervisor.cards.hostCards.withdrawHostCard(card, "no longer waiting");
    await settle();
    for (const task of listed) {
      expect(tasks.get(task)?.gate).toBeNull();
      expect(supervisor.cards.openCardsFor(task)).toEqual([]);
    }
  });

  it("frees every task it listed when the person answers it", async () => {
    const { supervisor, tasks, card, listed } = await shared();
    supervisor.cards.resolve(supervisor.cards.get(card) as Card, "Not now", "deny");
    await settle();
    for (const task of listed) {
      expect(tasks.get(task)?.gate).toBeNull();
      expect(supervisor.cards.openCardsFor(task)).toEqual([]);
    }
    expect(tasks.listedTasks.of(card)).toEqual([]);
  });
});
