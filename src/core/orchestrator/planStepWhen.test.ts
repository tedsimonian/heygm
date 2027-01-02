/**
 * A plan's step for the person filed only for some answers (an earlier task's
 * finding 1, which the person chose to start): an Android plan left out its
 * device-lab part when the person chose emulators, yet still filed the
 * Firebase billing step that part needed, and the person asked "wait didn't
 * i choose to NOT do this in the plan?". A step takes the same `when` as a
 * part, and start_plan's answer names each filed step no filed part needs
 * (docs/required-actions.md, "A plan's steps").
 */
import { newRequiredActionsSchema } from "@shared/requiredActions";
import { describe, expect, it } from "vitest";
import { gmSeat } from "../../../tests/helpers/gmTools";
import {
  CHAIN,
  GOOGLE_REQUEST,
  GUARD,
  plannerWithPlanCard,
  strip,
} from "../../../tests/helpers/planCards";
import {
  fakeHelper,
  fakeStudioTimersEachTest,
  intentOf,
  setup,
  tick,
} from "../../../tests/helpers/studioHarness";
import { EMIT_CARD_TOOL } from "../pi/cardTool";
import { bindTool } from "../session/tools";
import { seedTask } from "../tasks/seedTask";
import type { HelperSpec } from "./studioSession";

fakeStudioTimersEachTest();

const LAB = { question: "devices", values: ["lab"] };
const BILLING = {
  ...GOOGLE_REQUEST,
  id: "lab-billing",
  target: "Firebase",
  title: "Turn on Firebase billing for the device lab",
  when: LAB,
};
const DEVICE_LAB = {
  id: "device-lab",
  kind: "implement",
  title: "Run the journeys on the device lab",
  goal: "Run the Android journeys on real devices in the device lab.",
  when: LAB,
  needs: [{ on: "lab-billing" }],
};
const EMULATORS = {
  id: "emulators",
  kind: "implement",
  title: "Run the journeys on emulators",
  goal: "Run the Android journeys on emulators.",
  needs: [],
};
const DEVICES_QUESTION =
  '<fieldset data-gm-options-only><legend>Where should the journeys run?</legend><label><input type="radio" name="devices" value="lab" required> Real devices in a device lab</label><label><input type="radio" name="devices" value="emulators"> Emulators</label></fieldset>';
const ANDROID_PLAN = {
  body: `<p>Run the Android journeys.</p>${DEVICES_QUESTION}`,
  parts: [EMULATORS, DEVICE_LAB],
  required_actions: [BILLING],
};

describe("a plan's step with a when", () => {
  it("is left out and named when the answer misses it, and the part that needed it goes with it", async () => {
    const h = await plannerWithPlanCard(ANDROID_PLAN);
    h.supervisor.cardActions.act(h.plan.id, "build", "chrome", {
      answers: [{ name: "devices", values: ["emulators"], changed: true }],
    });
    await tick();
    const started = h.supervisor.startPlan(h.taskId);
    if ("refused" in started) throw new Error(started.refused);
    expect(started.filed.map((entry) => entry.id)).toEqual(["emulators"]);
    expect(started.left).toEqual([
      { id: "device-lab", why: "only when devices is lab; the user answered emulators" },
      { id: "lab-billing", why: "only when devices is lab; the user answered emulators" },
    ]);
    expect(h.steps()).toEqual([]);
  });

  it("hands its own part prerequisites to a kept part that needed it, leaving no wait on it", async () => {
    const lane = {
      id: "lab-lane",
      kind: "implement",
      title: "Reserve the device lab lane",
      goal: "Reserve a lane in the device lab.",
      needs: [],
    };
    const journeys = {
      id: "journeys",
      kind: "implement",
      title: "Run the Android journeys",
      goal: "Run the Android journeys.",
      needs: [{ on: "lab-billing" }],
    };
    const h = await plannerWithPlanCard({
      body: `<p>Run the Android journeys.</p>${DEVICES_QUESTION}`,
      parts: [lane, journeys],
      required_actions: [{ ...BILLING, prerequisites: ["lab-lane"], at_merge: true }],
    });
    h.supervisor.cardActions.act(h.plan.id, "build", "chrome", {
      answers: [{ name: "devices", values: ["emulators"], changed: true }],
    });
    await tick();
    const started = h.supervisor.startPlan(h.taskId);
    if ("refused" in started) throw new Error(started.refused);
    expect(started.filed.map((entry) => entry.id)).toEqual(["lab-lane", "journeys"]);
    expect(started.left).toEqual([
      { id: "lab-billing", why: "only when devices is lab; the user answered emulators" },
    ]);
    const task = (id: string) => started.filed.find((entry) => entry.id === id)?.task;
    expect(h.tasks.graph.blockers(task("journeys")?.id ?? "").map((row) => row.id)).toEqual([
      task("lab-lane")?.id,
    ]);
    expect(h.steps()).toEqual([]);
  });

  it("is filed when the answer holds it, and include files it anyway, its task keeping no when", async () => {
    const h = await plannerWithPlanCard(ANDROID_PLAN);
    h.supervisor.cardActions.act(h.plan.id, "build", "chrome", {
      answers: [{ name: "devices", values: ["lab"], changed: true }],
    });
    await tick();
    const started = h.supervisor.startPlan(h.taskId);
    if ("refused" in started) throw new Error(started.refused);
    expect(started.filed.map((entry) => entry.id)).toEqual([
      "emulators",
      "device-lab",
      "lab-billing",
    ]);
    expect(started.left).toEqual([]);
    const lab = started.filed.find((entry) => entry.id === "device-lab")?.task;
    const billing = started.filed.find((entry) => entry.id === "lab-billing")?.task;
    expect(h.tasks.graph.blockers(lab?.id ?? "").map((row) => row.id)).toEqual([billing?.id]);
    const filedStep = h.tasks.get(billing?.id ?? "")?.delivery?.personAction?.requirements[0];
    expect(filedStep?.action.id).toBe("lab-billing");
    expect(filedStep?.action).not.toHaveProperty("when");

    const h2 = await plannerWithPlanCard(ANDROID_PLAN);
    h2.supervisor.cardActions.act(h2.plan.id, "build", "chrome", {
      answers: [{ name: "devices", values: ["emulators"], changed: true }],
    });
    await tick();
    const included = h2.supervisor.startPlan(h2.taskId, {
      changes: [{ id: "lab-billing", include: true }],
    });
    if ("refused" in included) throw new Error(included.refused);
    expect(included.filed.map((entry) => entry.id)).toEqual(["emulators", "lab-billing"]);
    expect(included.unneeded).toEqual(["lab-billing"]);
  });

  it("reads on the plan card's strip as the option it names", async () => {
    const h = await plannerWithPlanCard(ANDROID_PLAN);
    const shown = strip(h.plan.body);
    const step = shown.slice(shown.indexOf(`<strong>${BILLING.title}</strong>`));
    expect(step).toContain("Only if you choose “Real devices in a device lab”");
  });

  // An earlier task f2, the person's pick "Show each step's condition in its steps list".
  it("reads in the steps list of a plan card without parts, which the host then draws", async () => {
    const h = await plannerWithPlanCard({
      body: `<p>Run the Android journeys.</p>${DEVICES_QUESTION}`,
      required_actions: [BILLING],
    });
    const panel = h.plan.body.slice(h.plan.body.indexOf("data-gm-plan-steps"));
    expect(panel).toContain(BILLING.title);
    expect(panel).toContain("Only if you choose “Real devices in a device lab”");

    // A step with no when draws no condition; since an earlier task it
    // still shows in the list, saying it asks at the approval.
    const plain = await plannerWithPlanCard();
    const plainPanel = plain.plan.body.slice(plain.plan.body.indexOf("data-gm-plan-steps"));
    expect(plainPanel).toContain("Asks you once you approve");
    expect(plainPanel).not.toContain("Only if you choose");
  });

  it("is refused on a card that is not a plan's", async () => {
    const helper = fakeHelper();
    const h = setup(helper);
    await h.supervisor.intake.commission({
      title: "Add the sign-in guard",
      intent: intentOf("add the sign-in guard"),
    });
    await tick();
    const emitCard = bindTool(EMIT_CARD_TOOL, h.specs.at(-1) as HelperSpec);
    await expect(
      emitCard.run({
        title: "Which guard",
        body: "<p>Which guard should it be?</p>",
        actions: [
          { id: "strict", label: "Strict", default: true },
          { id: "loose", label: "Loose" },
        ],
        required_actions: [BILLING],
      } as never),
    ).rejects.toThrow("step lab-billing carries when");
  });
});

// An earlier task f1: no card but a plan's takes a step's when, nor does a change story's draft offer one.
describe("a step's when off a plan card", () => {
  it("is refused on the GM's own card", async () => {
    const { tools } = await gmSeat();
    const emitCard = tools.find((tool) => tool.name === "emit_card");
    if (!emitCard) throw new Error("the GM has no emit_card");
    await expect(
      emitCard.run({
        title: "Turn on Firebase billing",
        body: "<p>The device lab needs billing.</p>",
        required_actions: [BILLING],
      } as never),
    ).rejects.toThrow("step lab-billing carries when");
  });

  it("is not part of a change story's steps", () => {
    const [step] = newRequiredActionsSchema.parse([BILLING]);
    expect(step).not.toHaveProperty("when");
  });
});

describe("start_plan's answer", () => {
  it("names each filed step no filed part needs, and none a part needs", async () => {
    const { tools, tasks } = await gmSeat();
    const updateTask = tools.find((tool) => tool.name === "update_task");
    if (!updateTask) throw new Error("the GM has no update_task");
    const plan = (
      id: string,
      offer: Parameters<typeof tasks.delivery.declareRequiredActions>[1],
    ) => {
      seedTask(tasks, {
        id,
        title: "Plan the Gemini sign-in",
        status: "completed",
        shape: { kind: "research", deliverable: "answer" },
      });
      tasks.delivery.declareRequiredActions(id, offer);
    };
    plan("orphan-plan", {
      cardId: "card-orphan-plan",
      offerId: "offer-orphan",
      actions: [GOOGLE_REQUEST],
      chain: { parts: [GUARD], stepNeeds: {} },
    });
    const { text } = await updateTask.run({ task: "orphan-plan", start_plan: {} } as never);
    expect(text).toContain("Step google-request: no filed part needs it");

    plan("chain-plan", {
      cardId: "card-chain-plan",
      offerId: "offer-chain",
      actions: [{ ...GOOGLE_REQUEST, prerequisites: [] }],
      chain: { parts: CHAIN.parts as never, stepNeeds: { "google-request": ["privacy-page"] } },
    });
    const chained = await updateTask.run({ task: "chain-plan", start_plan: {} } as never);
    expect(chained.text).toContain("Filed");
    expect(chained.text).not.toContain("no filed part needs it");
  });
});
