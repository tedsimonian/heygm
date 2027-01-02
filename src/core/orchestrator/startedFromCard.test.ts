/**
 * The work a person's reply under a card started is named in that card's
 * thread (a plan, its second change; the person picked "Yes, as a
 * second change that starts once this one merges"). An earlier task:
 * three replies on helper cards (DOP-357, an earlier task, HEAD-6) went to the
 * GM, and nothing in their threads said what became of them. The
 * case replays an earlier task's: the person asked under a plan card for a
 * planning helper, its helper passed the words on and ended the card,
 * and the GM then started the work naming that card.
 */

import { startedLineWords } from "@shared/threadLines";
import { describe, expect, it } from "vitest";
import { gmSeat } from "../../../tests/helpers/gmTools";
import {
  endTurn,
  fakeHelper,
  fakeStudioTimersEachTest,
  intentOf,
  setup,
  tick,
} from "../../../tests/helpers/studioHarness";
import { writeStartedLine } from "./startedFromCard";

fakeStudioTimersEachTest();

const PLAN = {
  id: "program-starts-plan",
  title: "Plan: how a program starts its helpers",
  body: "<p>I recommend a program start each helper through the GM.</p>",
  asking: true,
  actions: [
    { id: "approve", label: "Approve and build", default: true },
    { id: "defer", label: "Save and defer" },
  ],
};

describe("the line naming the work a reply started", () => {
  it("lands under a helper's ended card, which stays on the stack", async () => {
    const helper = fakeHelper();
    const h = setup(helper);
    const { taskId } = await h.supervisor.intake.commission({
      title: "Plan how a program starts its helpers",
      intent: intentOf("plan how a program starts its helpers"),
    });
    await tick();
    const spec = h.specs[0];
    if (!spec?.onCard || !spec.onCloseCard || !spec.onReply) throw new Error("no helper doors");
    await spec.onCard(PLAN);
    await endTurn(helper, taskId, "I put up the plan card.");
    const card = h.supervisor.cards.snapshot().find((entry) => entry.taskId === taskId);
    if (!card?.offerId) throw new Error("the plan card did not go up");
    h.supervisor.cards.seen(card.id, card.offerId);
    h.supervisor.cardActions.replyToCard(card.id, "start a planning helper for this");
    spec.onReply({
      cardId: card.id,
      text: "That is your GM's job; I passed your words on.",
    });
    await spec.onCloseCard({ cardId: card.id, reason: "Your words went to the GM." });

    const answer = writeStartedLine(h.supervisor.cards, card.id, { key: "HGM-3022" }, false);

    expect(answer.text).toContain("HGM-3022");
    const thread = h.supervisor.cards.thread(card.id).messages;
    expect(thread.at(-1)).toMatchObject({
      who: "host",
      text: startedLineWords("HGM-3022", false),
    });
    expect(answer.reply).toMatchObject({
      who: "person",
      cardId: card.id,
      text: "start a planning helper for this",
    });
    h.supervisor.cards.flushBroadcast();
    expect(h.cards().find((entry) => entry.id === card.id)?.ended).toBeDefined();
  });

  it("writes nothing under a card the person never replied under", async () => {
    const helper = fakeHelper();
    const h = setup(helper);
    const { taskId } = await h.supervisor.intake.commission({
      title: "Plan how a program starts its helpers",
      intent: intentOf("plan how a program starts its helpers"),
    });
    await tick();
    await h.specs[0]?.onCard?.(PLAN);
    await endTurn(helper, taskId, "I put up the plan card.");
    const card = h.supervisor.cards.snapshot().find((entry) => entry.taskId === taskId);
    if (!card) throw new Error("the plan card did not go up");

    const answer = writeStartedLine(h.supervisor.cards, card.id, { key: "HGM-3022" }, false);

    expect(answer.text).toContain("has not replied under it");
    expect(answer.reply).toBeUndefined();
    expect(h.supervisor.cards.thread(card.id).messages).toEqual([]);
  });

  it("is written by the GM's spawn_helper when it names the card, as filed for a later start", async () => {
    const { tools, supervisor, tasks } = await gmSeat();
    const tool = (name: string) => {
      const found = tools.find((candidate) => candidate.name === name);
      if (!found) throw new Error(`the GM has no ${name}`);
      return found;
    };
    await tool("emit_card").run({
      id: "meter-plan",
      title: "The meter reads kWh",
      body: "<p>The meter reads kilowatt-hours.</p>",
      actions: [
        { id: "build", label: "Approve and build", default: true },
        { id: "defer", label: "Save and defer" },
      ],
    } as never);
    const card = supervisor.cards.shown("card-gm-meter-plan");
    if (!card) throw new Error("the GM's card did not go up");
    supervisor.cards.addMessage(card.id, "person", "start someone on the meter now");

    const { text } = await tool("spawn_helper").run({
      title: "Read the meter in kWh",
      goal: "The meter reads kilowatt-hours.",
      user_words: "start someone on the meter now",
      // A later start, so nothing reaches the workspace this seat has none of.
      start_after: { at_time: "2099-01-01T09:00:00Z" },
      from_card: card.id,
    } as never);

    const started = tasks.list().find((task) => task.title === "Read the meter in kWh");
    if (!started) throw new Error("nothing was started");
    expect(text).toContain(`naming ${started.key}`);
    const line = supervisor.cards.thread(card.id).messages.at(-1);
    expect(line?.who).toBe("host");
    expect(line?.text).toBe(startedLineWords(started.key, true));
    // The started task keeps which card's reply started it, so
    // that card's own answer task can close as carried on by it.
    expect(tasks.capture.startedFromCardsOf(started.id)).toEqual([card.id]);
  });
});
