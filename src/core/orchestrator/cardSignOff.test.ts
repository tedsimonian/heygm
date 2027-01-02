import type { Card } from "@shared/cards";
import { describe, expect, it } from "vitest";
import { closesAnswerTask, setup } from "../../../tests/helpers/cardServiceHarness";
import { seedTask } from "../tasks/seedTask";
import { type AskEnding, askEndingOf } from "./askEnding";
import type { CardService } from "./cardService";

/**
 * Saying you are done under an answer closes it, and no card comes back
 * (the person's direction A: "the helper marks a reply that
 * says you are done, in any words, as closing, and a seen answer is never
 * asked for again"). Each test replays the order an answer met -
 * a message, a helper's answering decision, the person's line under it -
 * over a real task record, card store and message ending, with one clock so
 * "seen since the message" is an order, never a wall-clock window.
 */

const LEAVE = { id: "leave", label: "Leave them for now" };
const BUILD = { id: "build-three", label: "Build the three clear plans now", default: true };
const MERGE = {
  id: "merge",
  label: "Merge",
  default: true,
  effect: { kind: "merge", after: "close" },
} as const;

function fixture() {
  const clock = { t: 1_000 };
  const f = setup(undefined, () => clock.t);
  const later = () => {
    clock.t += 1_000;
  };
  let ending: AskEnding | undefined;
  const cards: CardService = f.make(
    undefined,
    (card, response, action) => ending?.personResponded(card, response, action),
    { closeAnsweredTask: closesAnswerTask(f.tasks) },
  );
  ending = askEndingOf(f.tasks, cards);
  seedTask(f.tasks, {
    id: "overlap",
    title: "Check which four plans stay clear of the restructure",
    status: "running",
    shape: { kind: "research", deliverable: "answer" },
  });
  later();
  f.tasks.capture.openAsk({
    id: "m1",
    text: "these 4 plans - is any of them unlikely to overlap?",
  });
  f.tasks.capture.attachAsk("m1", "overlap", "tool:spawn_helper");
  f.tasks.capture.closeAsk("m1", "closed");
  later();
  const answer = (
    input: Partial<Pick<Card, "actions" | "asking" | "title">> & { id?: string } = {},
  ): Card => {
    const id = cards.emitHelperCard(
      "overlap",
      {
        ...(input.id ? { id: input.id } : {}),
        title: input.title ?? "Three of the four plans can be built now",
        body: "<p>Three plans touch nothing the restructure moves.</p>",
        actions: input.actions ?? [LEAVE, BUILD],
        answering: true,
        ...(input.asking ? { asking: true } : {}),
      },
      "Check which four plans stay clear of the restructure",
      "model",
    );
    cards.closeOut({ kind: "helper", taskId: "overlap" }, "idle");
    later();
    return cards.get(id) as Card;
  };
  /**
   * The window had the card's current version in front of the person, and
   * reports it as a window does (`reportDrawnUpdate`): the exact released
   * update once there is one, else the offer.
   */
  const see = (card: Card) => {
    const shown = cards.snapshot().find((entry) => entry.id === card.id);
    if (shown?.lifecycleId && shown.currentUpdateId) {
      cards.seenUpdate(card.id, shown.lifecycleId, shown.currentUpdateId);
    } else {
      cards.seen(card.id, card.offerId as string);
    }
    later();
  };
  /** The person's line under the card, as the thread steer carries it to its helper. */
  const personLine = (card: Card, text: string) => {
    const line = cards.addMessage(card.id, "person", text);
    later();
    return line.id;
  };
  const thread = () => {
    const found = ending?.thread("m1");
    if (!found) throw new Error("No thread for m1");
    return found;
  };
  return { ...f, cards, ending, answer, see, personLine, thread, later };
}

describe("signing an answer off from its thread", () => {
  it("ends the message answered on the helper's mark, with the card off the stack and no ask after", () => {
    const f = fixture();
    const card = f.answer();
    f.see(card);
    const said = f.personLine(card, "i'll take it from here");
    const text = f.cards.replyFromHelper("overlap", {
      cardId: card.id,
      text: "Understood; nothing more is needed from me.",
      answersMessage: said,
      signsOff: true,
    });
    expect(text).toContain(`It answers the user's message ${said} and signs the answer off`);
    expect(f.cards.get(card.id)).toBeUndefined();
    expect(f.cardStore.listOpen().map((open) => open.id)).not.toContain(card.id);
    expect(f.tasks.get("overlap")).toMatchObject({ status: "done", closedReason: "answered" });
    expect(f.ending?.state(f.thread())).toEqual({ kind: "accepted", cardId: card.id });
    expect(f.ending?.helperStep("overlap")).toEqual([]);
    expect(f.ending?.closingPlace("overlap").kind).not.toBe("note");
  });

  it("refuses the mark on a merge card or a card still asking, and writes nothing", () => {
    const f = fixture();
    const merge = f.answer({ actions: [MERGE] });
    const said = f.personLine(merge, "fine, done here");
    expect(
      f.cards.replyFromHelper("overlap", {
        cardId: merge.id,
        text: "Noted.",
        answersMessage: said,
        signsOff: true,
      }),
    ).toMatch(/^Nothing was written: /);
    expect(f.cards.messages(merge.id).map((line) => line.who)).toEqual(["person"]);
    expect(f.cards.get(merge.id)).toBeDefined();
    expect(f.tasks.get("overlap")?.status).toBe("active");
  });

  it("refuses the mark on a card still asking and on an interim line", () => {
    const f = fixture();
    const asking = f.answer({ asking: true });
    const said = f.personLine(asking, "that's all I needed");
    const reply = (interim: boolean) =>
      f.cards.replyFromHelper("overlap", {
        cardId: asking.id,
        text: "Noted.",
        answersMessage: said,
        signsOff: true,
        interim,
      });
    expect(reply(true)).toMatch(/^Nothing was written: /);
    expect(reply(false)).toMatch(/^Nothing was written: /);
    expect(f.cards.messages(asking.id).map((line) => line.who)).toEqual(["person"]);
    expect(f.cards.get(asking.id)).toBeDefined();
    expect(f.tasks.get("overlap")?.status).toBe("active");
  });
});

describe("an answer the person saw", () => {
  it("is the message's answer once its work ends: the helper is not asked and no closing note goes up", () => {
    const f = fixture();
    const card = f.answer();
    f.see(card);
    // The person puts it aside without a choice: the answer was in front of them.
    f.cards.dismiss(f.cards.get(card.id) as Card);
    expect(f.ending?.helperStep("overlap")).toEqual([]);
    f.cards.retireTaskCards("overlap", "answered");
    f.tasks.close("overlap", { status: "done", reason: "finished", actor: "gm" });
    expect(f.ending?.state(f.thread())).toEqual({ kind: "accepted", cardId: card.id });
    expect(f.ending?.closingPlace("overlap")).toEqual({ kind: "quiet" });
  });

  it("does not count once its own author withdrew it, so that helper is asked once", () => {
    const f = fixture();
    const card = f.answer();
    f.see(card);
    f.cards.close(card.id, { kind: "helper", taskId: "overlap" });
    expect(f.ending?.helperStep("overlap").map((thread) => thread.ask.id)).toEqual(["m1"]);
    expect(f.ending?.helperStep("overlap")).toEqual([]);
    f.tasks.close("overlap", { status: "done", reason: "finished", actor: "gm" });
    expect(f.ending?.state(f.thread())).toEqual({ kind: "missing" });
  });

  it("counts only when the person saw it: an answer never in front of them is still asked for", () => {
    const f = fixture();
    const card = f.answer();
    f.cards.retireTaskCards("overlap", "answered");
    expect(f.cards.get(card.id)).toBeUndefined();
    expect(f.ending?.helperStep("overlap").map((thread) => thread.ask.id)).toEqual(["m1"]);
  });

  it("counts only the version the person saw: a revision they never saw is still asked for", () => {
    const f = fixture();
    const first = f.answer({ id: "plans" });
    f.see(first);
    const revised = f.answer({ id: "plans", title: "Two of the four plans can be built now" });
    expect(revised.id).toBe(first.id);
    f.cards.retireTaskCards("overlap", "answered");
    expect(f.ending?.helperStep("overlap").map((thread) => thread.ask.id)).toEqual(["m1"]);
  });
});
