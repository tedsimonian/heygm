/**
 * The doors callers take into the studio supervisor's card stack and its
 * settling, pinned at the caller (a plan, the studio supervisor's
 * first step: its card and settle forwards go, and every caller reaches
 * the card service and the settle owners directly). Each case drives a
 * production caller - the GM's tools, the window's card channels,
 * the ready sweep - and reads what it did to the record and the stack, so
 * a caller wired to the wrong owner method fails here, not only in the
 * type check. None calls a forward the step deletes.
 */
import type { Card } from "@shared/cards";
import { describe, expect, it, vi } from "vitest";
import { gmSeat, toolsStudio } from "../../../tests/helpers/gmTools";
import type { CoreServices } from "../coreServices";
import { PersonPlaces } from "../devices/personPlaces";
import { createCoreDispatcher } from "../dispatcher";
import type { HostCapabilities } from "../host";
import type { BoundTool } from "../session/tools";
import { seedTask } from "../tasks/seedTask";

/** A supervisor over an in-memory record with no GM attached, and the window's dispatch over it. */
function studio(saved: Card[] = []) {
  const { supervisor, tasks } = toolsStudio(saved);
  // The window's card channels read the supervisor, the event sink, and
  // where the person's input came from: one computer, nothing paired.
  const personPlaces = new PersonPlaces({ devices: () => [], now: () => Date.now() });
  const dispatch = createCoreDispatcher({
    services: { supervisor, broadcastEvent: () => {}, personPlaces } as unknown as CoreServices,
    // Showing a card is a catalog action, which reads the app's health first.
    host: { app: { version: "0.0.0-test", platform: "darwin" } } as unknown as HostCapabilities,
    emit: () => {},
  });
  return { supervisor, tasks, dispatch };
}

/** A GM note saved on the stack, as an earlier run left it. */
function savedNote(id: string, title: string): Card {
  return {
    id,
    author: "gm",
    priority: 1,
    title,
    meta: "",
    body: `<p>${title}.</p>`,
    actions: [],
    status: "ready",
    createdAt: 1_000,
  };
}

function toolOf(tools: BoundTool[], name: string): BoundTool {
  const tool = tools.find((candidate) => candidate.name === name);
  if (!tool) throw new Error(`the GM has no ${name}`);
  return tool;
}

/** A tool's answer, less the read time open_work stamps on its first line. */
async function said(tool: BoundTool, params: Record<string, unknown>): Promise<string> {
  const { text } = await tool.run(params as never);
  return text.replace(/^read_at: .*\n/, "");
}

describe("the GM's settle_task reaches the close each mode names", () => {
  it("closes an internal step's answer as done, why answered", async () => {
    const { tools, tasks } = await gmSeat();
    seedTask(tasks, {
      id: "meter-answer",
      title: "Explain the meter",
      status: "completed",
      outcome: "It reads kilowatt-hours.",
      shape: {
        kind: "plan",
        kind_source: "classifier:test",
        deliverable: "answer",
        internal_step: true,
      },
    });
    expect(
      await said(toolOf(tools, "settle_task"), {
        task_id: "meter-answer",
        mode: "done",
        why: "answered",
      }),
    ).toContain('Closed SCR-1 "Explain the meter" as answered.');
    expect(tasks.get("meter-answer")).toMatchObject({ status: "done", closedReason: "answered" });
  });

  // A change with no working copy is no longer refused every
  // way; the one close records what it read, and merge-pr keeps its own refusal.
  it("closes a reported change done as finished, and answers merge-pr its own refusal", async () => {
    const { tools, tasks } = await gmSeat();
    seedTask(tasks, {
      id: "meter-fix",
      title: "Fix the meter",
      status: "completed",
      outcome: "Fixed.",
    });
    expect(
      await said(toolOf(tools, "settle_task"), {
        task_id: "meter-fix",
        mode: "merge-pr",
        closing_sentence: "The meter is fixed.",
      }),
    ).toBe(
      "Cannot merge: task meter-fix does not deliver as a pull request; close it with settle_task land.",
    );
    expect(tasks.get("meter-fix")?.status).toBe("active");
    expect(
      await said(toolOf(tools, "settle_task"), {
        task_id: "meter-fix",
        mode: "done",
        why: "finished",
        evidence: "The meter test passes.",
        closing_sentence: "The meter is fixed.",
      }),
    ).toContain(
      'Closed SCR-1 "Fix the meter" as finished. Result named by the GM: The meter test passes.',
    );
    expect(tasks.get("meter-fix")).toMatchObject({ status: "done", closedReason: "finished" });
  });

  // The person's words pass the holds only as an override's do: a check with
  // no words of theirs carries none, and a merge click is never a close.
  it("refuses person_words a turn without the person's words cannot carry", async () => {
    const { tools, tasks } = await gmSeat();
    seedTask(tasks, { id: "meter-fix", title: "Fix the meter", status: "idle" });
    for (const from of ["turn", "card-meter"]) {
      const text = await said(toolOf(tools, "settle_task"), {
        task_id: "meter-fix",
        mode: "done",
        why: "finished",
        evidence: "The meter test passes.",
        person_words: from,
        closing_sentence: "The meter is fixed.",
      });
      expect(text).toMatch(/^Not closed:/);
      expect(tasks.get("meter-fix")?.status).toBe("active");
    }
  });
});

describe("the GM reads and changes cards through its tools", () => {
  it("open_work reads an open card, the same card once closed, a row never on the stack and an unknown id", async () => {
    const { tools, cardStore } = await gmSeat();
    const openWork = toolOf(tools, "open_work");
    expect(
      await said(toolOf(tools, "emit_card"), {
        id: "meter-plan",
        title: "The meter reads kWh",
        body: "<p>The meter reads kilowatt-hours.</p>",
      }),
    ).toBe("Card shown: The meter reads kWh (card-gm-meter-plan)");
    const open = JSON.parse(await said(openWork, { card: "card-gm-meter-plan" }));
    expect(open).toMatchObject({
      card_id: "card-gm-meter-plan",
      from: "gm",
      title: "The meter reads kWh",
      state: "open",
      body: "<p>The meter reads kilowatt-hours.</p>",
      messages: [],
    });
    expect(open).not.toHaveProperty("thread");
    expect(open.waits_on).toEqual(expect.any(String));

    await toolOf(tools, "close_card").run({ card_id: "card-gm-meter-plan", reason: "answered" });
    expect(JSON.parse(await said(openWork, { card: "card-gm-meter-plan" }))).toMatchObject({
      card_id: "card-gm-meter-plan",
      state: "closed",
      from: "gm",
      title: "The meter reads kWh",
      body: "<p>The meter reads kilowatt-hours.</p>",
    });

    // A row the stack never loaded and nothing resolved: kept, with no ending.
    cardStore.upsert(savedNote("card-gm-unshown", "Never shown"));
    expect(await said(openWork, { card: "card-gm-unshown" })).toBe(
      "Card card-gm-unshown has no saved ending.",
    );
    expect(await said(openWork, { card: "card-nowhere" })).toBe("No card card-nowhere.");
  });

  // open_work served a card the stack held back as plain "open",
  // so the GM pointed the person to a card they could not see.
  it("open_work names where a helper's card stands while the stack does not show it, on its index row and its read", async () => {
    const { tools, tasks, supervisor } = await gmSeat();
    seedTask(tasks, { id: "meter", title: "Fix the meter", status: "running" });
    const key = tasks.get("meter")?.key || "meter";
    const openWork = toolOf(tools, "open_work");
    const id = supervisor.cards.emitHelperCard(
      "meter",
      {
        title: "Which unit?",
        body: "<p>Two units.</p>",
        actions: [
          { id: "kwh", label: "kWh", default: true },
          { id: "wh", label: "Wh" },
        ],
      },
      "m",
    );
    const held = `the helper on ${key} reports`;
    const row = (await said(openWork, { index: true }))
      .split("\n")
      .find((line) => line.includes(id));
    expect(JSON.parse(row ?? "{}").place).toContain(held);
    expect(JSON.parse(await said(openWork, { card: id }))).toMatchObject({
      card_id: id,
      state: "open",
      place: expect.stringContaining(held),
    });

    supervisor.cards.closeOut({ kind: "helper", taskId: "meter" }, "report");
    // A single card's read names its place on the stack too; the index leaves it out.
    expect(JSON.parse(await said(openWork, { card: id })).place).toMatch(/^on_stack: /);
    const shown = (await said(openWork, { index: true }))
      .split("\n")
      .find((line) => line.includes(id));
    expect(JSON.parse(shown ?? "{}")).not.toHaveProperty("place");
  });

  it("update_task corrects a required action's words on its card under the same id", async () => {
    const { tools, tasks, supervisor, cardStore } = await gmSeat();
    seedTask(tasks, { id: "retire-host", title: "Retire the job host", status: "completed" });
    tasks.delivery.declareRequiredActions(
      "retire-host",
      {
        cardId: "card-retire-host-1",
        offerId: "offer-1",
        actions: [
          {
            id: "remove-job-host",
            target: "the shell PC",
            title: "Remove the job host from the shell PC",
            consequence: "Until then the old job host keeps taking fleet checks on that PC.",
            instructions: ["Run the remover in the FleetCheck folder as an administrator."],
            criterion: "The PC no longer lists the job host service.",
            prerequisites: [],
            completion: { kind: "manual", label: "I removed it" },
          },
        ],
      },
      true,
    );
    // The ready sweep puts the required action's card up.
    await supervisor.watch.sweepGates(Date.now());
    const shown = cardStore.listOpen();
    expect(shown).toHaveLength(1);
    const cardId = shown[0]?.id ?? "";
    expect(shown[0]?.body).toContain("FleetCheck folder");

    const text = await said(toolOf(tools, "update_task"), {
      task: cardId,
      revise_required_action: {
        source: "retire-host",
        action_id: "remove-job-host",
        expected_generation: 1,
        patch: {
          instructions: ["Run the remover in the FleetCheckSetup folder as an administrator."],
        },
        reason: "The remover lives under FleetCheckSetup",
        operation_id: "op-1",
        same_action: true,
      },
    });
    expect(text).toContain(
      `Revised card "Remove the job host from the shell PC" (${cardId}) as your GM.`,
    );
    const cards = cardStore.listOpen();
    expect(cards.map((card) => card.id)).toEqual([cardId]);
    expect(cards[0]?.body).toContain(
      "Run the remover in the FleetCheckSetup folder as an administrator.",
    );
    expect(cards[0]?.body).toContain(
      "Corrected by your GM: The remover lives under FleetCheckSetup",
    );
  });
});

describe("the window's card channels reach the card stack", () => {
  it("records a sighting of the version shown and of its released update, each on its own", async () => {
    const { dispatch } = studio([savedNote("card-gm-meter", "The meter reads kWh")]);
    const shown = async () =>
      (await dispatch("gm:cards:list", [])).find((c) => c.id === "card-gm-meter");
    const first = await shown();
    expect(first).toMatchObject({ seen: false, currentUpdateSeen: false });
    await dispatch("gm:cards:seen", ["card-gm-meter", first?.offerId]);
    expect(await shown()).toMatchObject({ seen: true, currentUpdateSeen: false });
    // An update of another lifecycle is not this one's.
    await dispatch("gm:cards:seen-update", [
      "card-gm-meter",
      "an-earlier-lifecycle",
      first?.currentUpdateId,
    ]);
    expect(await shown()).toMatchObject({ currentUpdateSeen: false });
    await dispatch("gm:cards:seen-update", [
      "card-gm-meter",
      first?.lifecycleId,
      first?.currentUpdateId,
    ]);
    expect(await shown()).toMatchObject({ seen: true, currentUpdateSeen: true });
  });

  it("puts a card aside and brings it back", async () => {
    const { dispatch } = studio([savedNote("card-gm-meter", "The meter reads kWh")]);
    const listed = async () =>
      (await dispatch("gm:cards:list", [])).find((c) => c.id === "card-gm-meter");
    await dispatch("gm:cards:minimize", ["card-gm-meter", true]);
    expect((await listed())?.minimized).toBe(true);
    expect(await dispatch("gm:cards:show", ["card-gm-meter"])).toMatchObject({
      id: "card-gm-meter",
    });
    expect((await listed())?.minimized).toBeFalsy();
  });

  it("keeps the person's reply on the card's thread", async () => {
    const { dispatch } = studio([savedNote("card-gm-meter", "The meter reads kWh")]);
    await dispatch("gm:cards:reply", ["card-gm-meter", "Which meters show watts?"]);
    expect(
      (await dispatch("gm:cards:thread", ["card-gm-meter"])).messages.map((line) => [
        line.who,
        line.text,
      ]),
    ).toEqual([["person", "Which meters show watts?"]]);
  });

  // The close request only puts the note aside; its own button closes it.
  it("puts a note aside, closes it on its button and shows it again closed", async () => {
    const { dispatch } = studio([savedNote("card-gm-meter", "The meter reads kWh")]);
    expect(await dispatch("gm:cards:past", ["card-gm-meter"])).toBeNull();
    await dispatch("gm:cards:close", ["card-gm-meter"]);
    expect(
      (await dispatch("gm:cards:list", [])).find((card) => card.id === "card-gm-meter"),
    ).toMatchObject({ minimized: true });
    expect(await dispatch("gm:cards:past", ["card-gm-meter"])).toBeNull();
    await dispatch("gm:cards:note-done", ["card-gm-meter"]);
    expect((await dispatch("gm:cards:list", [])).map((card) => card.id)).not.toContain(
      "card-gm-meter",
    );
    const past = await dispatch("gm:cards:past", ["card-gm-meter"]);
    expect(past).toMatchObject({ id: "card-gm-meter", title: "The meter reads kWh" });
    expect(await dispatch("gm:cards:show", ["card-gm-meter"])).toEqual(past);
    await expect(dispatch("gm:cards:show", ["card-nowhere"])).rejects.toThrow(
      "No card card-nowhere.",
    );
  });
});

describe("the host's own steer", () => {
  it("is recorded as the supervisor's, through supervision, answering no message or card", async () => {
    const { supervisor, tasks } = studio();
    seedTask(tasks, {
      id: "checks-wait",
      title: "Wait for the checks",
      status: "idle",
      sessionFile: "/nowhere/checks-wait.jsonl",
    });
    tasks.placement.setGate("checks-wait", {
      kind: "at-time",
      until: Date.now() - 1_000,
      reason: "checks settle",
    });
    await supervisor.watch.sweepGates(Date.now());
    const steeredOf = () =>
      tasks.timeline("checks-wait").filter((event) => event.kind === "steered");
    // The steer rides the inbox, which delivers after the sweep returns.
    await vi.waitFor(() => expect(steeredOf()).toHaveLength(1));
    const steered = steeredOf();
    expect(steered[0]).toMatchObject({
      actor: "supervisor",
      // The wake's whole words are the helper words table's.
      text: expect.stringContaining("was waiting for has come (checks settle)."),
      data: { via: "supervision", decision: null, cardId: null },
    });
  });
});
