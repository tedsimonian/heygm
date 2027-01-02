/**
 * The decision on a part the person stopped that is left as its parent's
 * last open part (docs/report-sort.md, "The last part the person
 * stopped"). An earlier task sat stopped for three days while its 15 siblings
 * closed, and nothing asked the person about it once its parent waited on
 * it alone.
 * Each case drives a real StudioSupervisor through the studio harness on seeded
 * tasks and reads the cards, the sort ledger and the GM's wakes.
 */

import { describe, expect, it } from "vitest";
import {
  idleLadderHarness,
  minutes,
  settle,
  wakesThroughInbox,
} from "../../../tests/helpers/idleLadderHarness";
import { fakeHelper, fakeStudioTimersEachTest } from "../../../tests/helpers/studioHarness";
import { seedTask } from "../tasks/seedTask";
import { STALL_WAKE_MS } from "./idleLadder";
import { lastPartCardId } from "./lastPartCard";

fakeStudioTimersEachTest();

describe("the card on a stopped part left last under its parent", () => {
  const { clock, clockedSetup } = idleLadderHarness();

  function harness() {
    const h = wakesThroughInbox(clockedSetup(fakeHelper()));
    const start = clock.now;
    const at = async (ms: number) => {
      clock.now = start + ms;
      h.supervisor.watch.reconcileIdle(clock.now);
      await settle();
    };
    const card = (taskId: string) => h.cards().find((shown) => shown.id === lastPartCardId(taskId));
    const raised = (taskId: string) =>
      h.sorts.filter((row) => row.taskId === taskId && row.rule === "last-part-card");
    return { ...h, start, at, card, raised };
  }

  /**
   * An earlier task's shape: a parent filed on request, two parts that started,
   * and a third the person stopped at filing.
   */
  function workstream(h: ReturnType<typeof harness>) {
    const parent = seedTask(h.tasks, {
      id: "triage",
      title: "Answer outside issues and pull requests",
      status: "queued",
      startPolicy: "on-request",
      createdAt: h.start,
    });
    for (const [id, title] of [
      ["forms", "Add the issue forms"],
      ["labels", "Label new issues for triage"],
    ] as const) {
      seedTask(h.tasks, { id, title, parentId: parent.id, status: "running", createdAt: h.start });
    }
    const part = seedTask(h.tasks, {
      id: "plan",
      title: "Write the triage plan",
      parentId: parent.id,
      status: "queued",
      startPolicy: "on-request",
      createdAt: h.start,
    });
    expect(h.tasks.starts.declarePersonStop(part.id, "gm")).toEqual({
      ok: true,
      changed: true,
    });
    return { parent, part };
  }

  const finish = (h: ReturnType<typeof harness>, id: string) =>
    h.tasks.close(id, { status: "done", reason: "finished", actor: "host" });

  it("asks the person once, after the settle time, when the last other part closes", async () => {
    const h = harness();
    const { part } = workstream(h);
    await h.at(minutes(30));
    finish(h, "forms");
    await h.at(minutes(60));
    expect(h.card(part.id)).toBeUndefined();
    finish(h, "labels");
    await h.at(minutes(60) + STALL_WAKE_MS - minutes(1));
    expect(h.card(part.id)).toBeUndefined();
    await h.at(minutes(60) + STALL_WAKE_MS);
    const card = h.card(part.id);
    // The person's words on the merge card: one title for every such card, and a figure of the tasks.
    expect(card?.title).toBe("A task is waiting on a part in your backlog");
    expect(card?.author).toBe("host");
    expect(card?.taskId).toBe(part.id);
    expect(card?.actions).toEqual([
      {
        id: "start",
        label: "Start now",
        variant: "primary",
        default: true,
        effect: { kind: "host", op: "start-task", arg: part.id },
      },
      { id: "keep", label: "Keep it waiting", variant: "secondary" },
    ]);
    expect(card?.answeredBy).toBe("gm");
    expect(card?.body).toContain(
      "Write the triage plan is the only part of Answer outside issues and pull requests still open.",
    );
    expect(card?.body).toContain("It waits in your backlog because you asked");
    const figure = card?.body.match(/<figure[\s\S]*<\/figure>/)?.[0] ?? "";
    for (const shown of [
      "Answer outside issues and pull requests",
      "Waiting",
      "2 other parts done",
      "Write the triage plan",
      "In your backlog",
    ]) {
      expect(figure).toContain(`>${shown}</span>`);
    }
    expect(figure).not.toContain("dropped");
    for (const later of [120, 600, 6000]) await h.at(minutes(later));
    expect(h.raised(part.id)).toHaveLength(1);
    expect(h.cards().filter((shown) => shown.id === lastPartCardId(part.id))).toHaveLength(1);
    // The person's stop still keeps the GM's wake and the next-move card away.
    expect(h.ops.filter((line) => line.includes("is begun work"))).toEqual([]);
  });

  it("does not bring the card back after Keep it waiting, until another part closes later", async () => {
    const h = harness();
    const { parent, part } = workstream(h);
    await h.at(minutes(5));
    finish(h, "forms");
    finish(h, "labels");
    await h.at(minutes(5) + STALL_WAKE_MS);
    expect(h.card(part.id)).toBeDefined();
    h.supervisor.cardActions.act(lastPartCardId(part.id), "keep");
    await settle();
    for (const later of [60, 600]) await h.at(minutes(later));
    expect(h.card(part.id)).toBeUndefined();
    expect(h.raised(part.id)).toHaveLength(1);

    // A new part filed and finished later leaves the stopped part last again.
    seedTask(h.tasks, {
      id: "docs",
      title: "Document the triage labels",
      parentId: parent.id,
      status: "running",
      createdAt: h.start + minutes(600),
    });
    await h.at(minutes(610));
    finish(h, "docs");
    await h.at(minutes(610) + STALL_WAKE_MS);
    expect(h.card(part.id)).toBeDefined();
    expect(h.raised(part.id)).toHaveLength(2);
  });

  it("draws a dropped part as dropped, not done", async () => {
    const h = harness();
    const { part } = workstream(h);
    await h.at(minutes(5));
    finish(h, "forms");
    h.tasks.close("labels", { status: "dropped", reason: "cancelled", actor: "host" });
    await h.at(minutes(5) + STALL_WAKE_MS);
    const body = h.card(part.id)?.body ?? "";
    expect(body).toContain(">1 other part done</span>");
    expect(body).toContain(">1 other part dropped</span>");
  });

  it("starts the part on Start now", async () => {
    const h = harness();
    const { part } = workstream(h);
    await h.at(minutes(5));
    finish(h, "forms");
    finish(h, "labels");
    await h.at(minutes(5) + STALL_WAKE_MS);
    expect(h.tasks.get(part.id)?.status).toBe("open");
    h.supervisor.cardActions.act(lastPartCardId(part.id), "start");
    await settle();
    expect(h.tasks.get(part.id)?.status).toBe("active");
    expect(h.card(part.id)).toBeUndefined();
    for (const later of [60, 600]) await h.at(minutes(later));
    expect(h.card(part.id)).toBeUndefined();
    expect(h.raised(part.id)).toHaveLength(1);
  });

  it("takes the card down when the part starts some other way", async () => {
    const h = harness();
    const { part } = workstream(h);
    await h.at(minutes(5));
    finish(h, "forms");
    finish(h, "labels");
    await h.at(minutes(5) + STALL_WAKE_MS);
    expect(h.card(part.id)).toBeDefined();
    h.tasks.updateFields(part.id, { startPolicy: "when-ready" }, "person");
    await h.at(minutes(6) + STALL_WAKE_MS);
    expect(h.card(part.id)).toBeUndefined();
  });

  it("says nothing while another part is still open", async () => {
    const h = harness();
    const { part } = workstream(h);
    await h.at(minutes(5));
    finish(h, "forms");
    for (const later of [60, 600]) await h.at(minutes(later));
    expect(h.card(part.id)).toBeUndefined();
    expect(h.raised(part.id)).toEqual([]);
  });

  it("says nothing when the person stopped the part after the other parts had closed", async () => {
    const h = harness();
    const parent = seedTask(h.tasks, {
      id: "triage",
      title: "Answer outside issues and pull requests",
      status: "queued",
      startPolicy: "on-request",
      createdAt: h.start,
    });
    seedTask(h.tasks, {
      id: "forms",
      title: "Add the issue forms",
      parentId: parent.id,
      status: "running",
      createdAt: h.start,
    });
    const part = seedTask(h.tasks, {
      id: "plan",
      title: "Write the triage plan",
      parentId: parent.id,
      status: "queued",
      startPolicy: "on-request",
      createdAt: h.start,
    });
    await h.at(minutes(5));
    finish(h, "forms");
    await h.at(minutes(6));
    h.tasks.starts.declarePersonStop(part.id, "gm");
    for (const later of [60, 600]) await h.at(minutes(later));
    expect(h.card(part.id)).toBeUndefined();
  });

  it("says nothing when the person stopped the parent, or the parent delivers an answer", async () => {
    const stoppedParent = harness();
    const first = workstream(stoppedParent);
    stoppedParent.tasks.starts.declarePersonStop(first.parent.id, "gm");
    await stoppedParent.at(minutes(5));
    finish(stoppedParent, "forms");
    finish(stoppedParent, "labels");
    for (const later of [60, 600]) await stoppedParent.at(minutes(later));
    expect(stoppedParent.card(first.part.id)).toBeUndefined();

    const plan = harness();
    seedTask(plan.tasks, {
      id: "triage-plan",
      title: "Plan the outside triage",
      status: "idle",
      shape: { kind: "research", deliverable: "answer" },
      createdAt: plan.start,
    });
    seedTask(plan.tasks, {
      id: "forms",
      title: "Add the issue forms",
      parentId: "triage-plan",
      status: "running",
      createdAt: plan.start,
    });
    seedTask(plan.tasks, {
      id: "idea",
      title: "Later: a triage bot",
      parentId: "triage-plan",
      status: "queued",
      startPolicy: "on-request",
      createdAt: plan.start,
    });
    plan.tasks.starts.declarePersonStop("idea", "gm");
    await plan.at(minutes(5));
    finish(plan, "forms");
    for (const later of [60, 600]) await plan.at(minutes(later));
    expect(plan.card("idea")).toBeUndefined();
  });

  it("asks the person about started work they moved to the backlog, left last under its parent", async () => {
    const h = harness();
    const parent = seedTask(h.tasks, {
      id: "triage",
      title: "Answer outside issues and pull requests",
      status: "queued",
      startPolicy: "on-request",
      createdAt: h.start,
    });
    seedTask(h.tasks, {
      id: "forms",
      title: "Add the issue forms",
      parentId: parent.id,
      status: "running",
      createdAt: h.start,
    });
    seedTask(h.tasks, {
      id: "plan",
      title: "Write the triage plan",
      parentId: parent.id,
      status: "idle",
      createdAt: h.start,
    });
    h.supervisor.hostOps.moveToBacklog("plan", { actor: "person", via: "tool", decision: null });
    await settle();
    await h.at(minutes(5));
    finish(h, "forms");
    await h.at(minutes(5) + STALL_WAKE_MS);
    expect(h.card("plan")?.body).toContain(">1 other part done</span>");
  });
});
