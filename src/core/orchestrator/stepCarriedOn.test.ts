import { personActionResult, type RequiredAction } from "@shared/requiredActions";
import { expect, it } from "vitest";
import { fakeClockEachTest, setup } from "../../../tests/helpers/gmHarness";
import { seedTask } from "../tasks/seedTask";

fakeClockEachTest();

/** A step a studio task can do in its own browser, as an earlier task's TestFlight setup was. */
const SETUP: RequiredAction = {
  id: "external-testing-setup",
  target: "App Store Connect, the app's TestFlight tab",
  title: "Set up external testing on the new app",
  consequence: "Until an external group exists there, each build goes to internal testers only.",
  instructions: ["Create an external group under External Testing."],
  criterion: "App Store Connect shows an external group.",
  prerequisites: [],
  completion: { kind: "manual", label: "External testing is set up" },
};

// A drop naming a replacement keeps the carrier on the step,
// moves its waits there, retires its card and reads "Carried on by KEY".
it("carries an unconfirmed step over to the task that does its work", async () => {
  const f = setup();
  try {
    seedTask(f.tasks, {
      id: "add-builds",
      title: "Add each build to the group",
      status: "completed",
    });
    f.tasks.delivery.declareRequiredActions(
      "add-builds",
      { cardId: "card-add-builds", offerId: "offer-add-builds", actions: [SETUP] },
      true,
    );
    const step = f.tasks.listOpen().find((task) => task.delivery?.personAction);
    if (!step) throw new Error("The step filed no task");
    f.supervisor.cards.presentRequiredAction(step.id);
    expect(f.supervisor.cards.snapshot().some((card) => card.taskId === step.id)).toBe(true);
    const carrier = seedTask(f.tasks, {
      id: "move-testers",
      title: "Move testers",
      status: "queued",
    });
    const waiter = seedTask(f.tasks, {
      id: "confirm-builds",
      title: "Confirm builds reach external testing",
      status: "queued",
      blockedBy: [step.id],
    });

    const answer = f.supervisor.intake.dropTask(step.id, {
      reason: "The tester move does this setup in its own browser.",
      replacedBy: carrier.key,
    });

    expect(answer).toBe(
      `Dropped ${step.key} "${SETUP.title}" as superseded. Any tasks waiting on it now wait on ${carrier.key}.`,
    );
    const action = f.tasks.get(step.id)?.delivery?.personAction;
    expect(f.tasks.get(step.id)).toMatchObject({ status: "dropped", closedReason: "superseded" });
    expect(action).toMatchObject({ state: "cancelled", carriedBy: carrier.key });
    expect(action && personActionResult(action)).toBe(`Carried on by ${carrier.key}`);
    expect(f.supervisor.cards.snapshot().some((card) => card.taskId === step.id)).toBe(false);
    expect(f.tasks.graph.blockerRefusal(waiter.id)?.tasks.map((row) => row.id)).toEqual([
      carrier.id,
    ]);
  } finally {
    await Promise.all([f.agent.dispose(), f.supervisor.disposeAll()]);
    f.db.close();
  }
});
