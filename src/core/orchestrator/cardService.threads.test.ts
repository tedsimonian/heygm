import { CARD_REPLY_MAX_CHARS } from "@shared/cards";
import { GM_SESSION_ID } from "@shared/observe";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { setup } from "../../../tests/helpers/cardServiceHarness";
import { seedTask } from "../tasks/seedTask";
import type { CardService } from "./cardService";

/**
 * Guardrails for card threads (a plan, cardService's row: "Card
 * emission tests"), before the threads move to an owner of their own: the
 * receipt a helper's reply reads, every refusal of a line word for word
 * (the helper and the GM act on these words), and what Observe
 * and the studio line read of a thread.
 */

const helper = { actor: "helper", taskId: "t1" } as const;
const gm = { actor: "gm" } as const;
const response = { requestId: "ask-1", responseId: "resp-1", status: "answered" } as const;

function studioCard(cards: CardService, title = "The meter reads in watts"): string {
  const id = cards.emitHelperCard(
    "t1",
    { title, body: "<p>The meter now reads in watts.</p>", actions: [] },
    "Fix the meter",
    "model",
  );
  cards.closeOut({ kind: "helper", taskId: "t1" }, "idle");
  return id;
}

function fixture() {
  const f = setup();
  seedTask(f.tasks, { id: "t1", title: "Fix the meter", status: "idle" });
  seedTask(f.tasks, { id: "t2", title: "Fix the footer", status: "idle" });
  return f;
}

describe("card threads", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("tells a helper on its own card whether its line answered the person, still owes it, or is interim", () => {
    const { make } = fixture();
    const cards = make();
    const id = studioCard(cards);
    const title = "The meter reads in watts";
    expect(cards.replyFromHelper("t1", { cardId: id, text: "Watts it is." })).toBe(
      `Replied in the thread on "${title}" (${id}).`,
    );
    const asked = cards.addMessage(id, "person", "Why not kilowatts?");
    expect(cards.replyFromHelper("t1", { cardId: id, text: "Checking.", interim: true })).toBe(
      `Posted in the thread on "${title}" (${id}); the user's message ${asked.id} still waits for your answer when the work is done, in a line naming it in answers_message.`,
    );
    expect(cards.replyFromHelper("t1", { cardId: id, text: "The panel is small." })).toBe(
      `Replied in the thread on "${title}" (${id}). The user's message ${asked.id} still waits: a line answers it only by naming it in answers_message.`,
    );
    expect(
      cards.replyFromHelper("t1", {
        cardId: id,
        text: "Watts fit the small panel.",
        answersMessage: asked.id,
      }),
    ).toBe(
      `Replied in the thread on "${title}" (${id}). It answers the user's message ${asked.id}.`,
    );
    cards.dispose();
  });

  it("keeps the person's message waiting through an interim line that names it, and ends the wait with the answer that names it", () => {
    // As an earlier task's card met it: the interim line named the
    // message, and every real answer after it was saved as a comment.
    const { make } = fixture();
    const cards = make();
    const id = studioCard(cards);
    const title = "The meter reads in watts";
    const asked = cards.addMessage(id, "person", "Plan the meter's units first.");
    expect(
      cards.replyFromHelper("t1", {
        cardId: id,
        text: "Reading every place the units show.",
        interim: true,
        answersMessage: asked.id,
      }),
    ).toBe(
      `Posted in the thread on "${title}" (${id}); the user's message ${asked.id} still waits for your answer when the work is done, in a line naming it in answers_message.`,
    );
    expect(cards.threadAwaitingAuthor("t1")).toBe(true);
    expect(
      cards.replyFromHelper("t1", {
        cardId: id,
        text: "The plan is on the card.",
        answersMessage: asked.id,
      }),
    ).toBe(
      `Replied in the thread on "${title}" (${id}). It answers the user's message ${asked.id}.`,
    );
    expect(cards.threadAwaitingAuthor("t1")).toBe(false);
    expect(cards.messages(id).map((line) => [line.who, line.text, line.answersMessage])).toEqual([
      ["person", "Plan the meter's units first.", undefined],
      ["helper", "Reading every place the units show.", undefined],
      ["helper", "The plan is on the card.", asked.id],
    ]);
    cards.dispose();
  });

  it("ends the wait with a revision answering the message after an interim line named it, and shows the revision once the turn ends", () => {
    // An earlier task's revision path, and an earlier task's card that kept its older
    // body on the stage after the helper's turn ended.
    const { make } = fixture();
    const cards = make();
    const id = studioCard(cards);
    const asked = cards.addMessage(id, "person", "Plan it around kilowatts instead.");
    cards.replyFromHelper("t1", {
      cardId: id,
      text: "Reworking the plan around kilowatts.",
      interim: true,
      answersMessage: asked.id,
    });
    const revised = "<p>The meter now reads in kilowatts.</p>";
    cards.emitHelperCard(
      "t1",
      {
        id,
        title: "The meter reads in watts",
        body: revised,
        actions: [],
        reply: "Rebuilt the plan around kilowatts.",
        answersMessage: asked.id,
      },
      "Fix the meter",
      "model",
    );
    expect(cards.threadAwaitingAuthor("t1")).toBe(false);
    expect(
      cards
        .messages(id)
        .filter((line) => line.who === "helper")
        .map((line) => [line.text, line.answersMessage]),
    ).toEqual([
      ["Reworking the plan around kilowatts.", undefined],
      ["Rebuilt the plan around kilowatts.", asked.id],
    ]);
    cards.closeOut({ kind: "helper", taskId: "t1" }, "idle");
    expect(cards.snapshot().find((card) => card.id === id)?.body).toBe(revised);
    cards.dispose();
  });

  it("refuses a helper's reply that names no card or a card the record lacks", () => {
    const { make } = fixture();
    const cards = make();
    expect(cards.replyFromHelper("t1", { cardId: "  ", text: "Hello." })).toBe(
      "reply needs card_id: the id of the card whose thread you write in.",
    );
    expect(cards.replyFromHelper("t1", { cardId: "card-nowhere", text: "Hello." })).toBe(
      'Unknown card "card-nowhere". Read the card\'s id again; a reply names a card on the record.',
    );
    cards.dispose();
  });

  it("refuses each line it cannot keep word for word, and writes none of them", () => {
    const { cardStore, make } = fixture();
    const cards = make();
    const id = studioCard(cards);
    // The welcome takes no reply (docs/card-threads.md, "Who answers a card").
    const quiet = cards.addRecordedGmNote(
      { title: "Welcome aboard", body: "<p>Read only.</p>" },
      () => {},
      { replies: false },
    );
    const refusal = (mutation: ReturnType<CardService["replyAs"]>) =>
      mutation.effect === "refused" ? mutation.refusal : mutation.effect;
    expect(refusal(cards.replyAs(helper, { cardId: " ", text: "Hi." }))).toBe(
      "reply needs card_id.",
    );
    expect(refusal(cards.replyAs(helper, { cardId: "card-nowhere", text: "Hi." }))).toBe(
      "that id names no card on the record.",
    );
    expect(refusal(cards.replyAs(helper, { cardId: quiet, text: "Hi." }))).toBe(
      "this card takes no reply.",
    );
    expect(refusal(cards.replyAs(helper, { cardId: id, text: "   " }))).toBe(
      "a reply needs some words.",
    );
    expect(
      refusal(cards.replyAs(helper, { cardId: id, text: "x".repeat(CARD_REPLY_MAX_CHARS + 1) })),
    ).toBe(
      `a reply is at most ${CARD_REPLY_MAX_CHARS} characters; say it shorter, or revise the card.`,
    );
    expect(refusal(cards.replyAs(gm, { cardId: id, text: "Done.", response }))).toBe(
      "only a helper's line carries a response.",
    );
    expect(refusal(cards.replyAs(helper, { cardId: id, text: "Done.", response }))).toBe(
      "this home cannot save a response with a card line.",
    );
    expect(cardStore.messages(id)).toEqual([]);
    cards.dispose();
  });

  it("saves a helper's response with its line once, and refuses one the home rejects", () => {
    const { make } = fixture();
    const submitted: unknown[] = [];
    const cards = make(undefined, undefined, {
      checkCardResponse: (_taskId, checked) => {
        if (checked.requestId !== "ask-1") throw new Error("that request is not this task's.");
      },
      submitCardResponse: (taskId, saved, text, at) => submitted.push([taskId, saved, text, at]),
    });
    const id = studioCard(cards);
    const refused = cards.replyAs(helper, {
      cardId: id,
      text: "Done.",
      response: { ...response, requestId: "ask-2" },
    });
    expect(refused).toMatchObject({
      effect: "refused",
      refusal: "that request is not this task's.",
    });
    const saved = cards.replyAs(helper, { cardId: id, text: "Done.", response });
    expect(saved.effect).toBe("reply-only");
    const line = cards.messages(id).at(-1);
    expect(line).toMatchObject({ who: "helper", text: "Done." });
    expect(submitted).toEqual([["t1", response, "Done.", { cardId: id, messageId: line?.id }]]);
    cards.dispose();
  });

  it("tells the author how to clarify a closed card when an older question cannot be answered", () => {
    // An earlier task keeps this refusal for a question overtaken by a newer one.
    const { make } = fixture();
    const cards = make();
    const id = studioCard(cards);
    const earlier = cards.addMessage(id, "person", "Why watts?");
    cards.addMessage(id, "person", "Can the meter switch to kilowatts?");
    cards.close(id, { kind: "helper", taskId: "t1" }, "answered elsewhere");
    expect(cards.has(id)).toBe(false);
    expect(
      cards.replyAs(helper, { cardId: id, text: "Watts fit.", answersMessage: earlier.id }),
    ).toMatchObject({
      effect: "refused",
      refusal: `the card is closed, and message ${earlier.id} is not the user's newest message on its latest showing, so a line on it answers no question; drop answers_message to add a dated clarification.`,
    });
    expect(cards.replyAs(helper, { cardId: id, text: "Watts fit the panel." }).effect).toBe(
      "reply-only",
    );
    expect(cards.messages(id).at(-1)).toMatchObject({
      who: "helper",
      text: "Watts fit the panel.",
      clarification: true,
    });
    cards.dispose();
  });

  it("refuses a contribution that names no other writer's card or carries no revision it read", () => {
    const { make } = fixture();
    const cards = make();
    const id = studioCard(cards);
    const other = { actor: "helper", taskId: "t2" } as const;
    const refusal = (mutation: ReturnType<CardService["contribute"]>) =>
      mutation.effect === "refused" ? mutation.refusal : mutation.effect;
    const words = { title: "Watts", body: "<p>Watts.</p>", actions: [] };
    expect(refusal(cards.contribute(other, { ...words, id: "card-nowhere" }, {}))).toBe(
      "that id names no card on the record.",
    );
    expect(refusal(cards.contribute(helper, { ...words, id }, {}))).toBe(
      "that id names no card of someone else's; write your own card under your own id.",
    );
    expect(refusal(cards.contribute(other, { ...words, id }, {}))).toBe(
      "a revision of someone else's card names expected_revision, the revision you read; a reply alone carries reply. Read the card first.",
    );
    const revision = cards.cardRead(id)?.revision;
    expect(
      refusal(
        cards.contribute(
          other,
          { ...words, id, reply: "x".repeat(CARD_REPLY_MAX_CHARS + 1) },
          { expectedRevision: revision },
        ),
      ),
    ).toBe(`reply is at most ${CARD_REPLY_MAX_CHARS} characters; say it shorter.`);
    // A plan's parts are its own planner's declaration, as its required actions are.
    expect(
      refusal(
        cards.contribute(
          other,
          {
            ...words,
            id,
            planParts: [{ id: "site", title: "Link it", goal: "Link it.", needs: [] }],
          },
          { expectedRevision: revision },
        ),
      ),
    ).toBe("parts belong to the card's own task and author; leave them out of a contribution.");
    expect(cards.get(id)?.title).toBe("The meter reads in watts");
    cards.dispose();
  });

  // Who owes a thread its answer is cardEvidence.test.ts's fact, and the studio
  // line's exact words are cardThreads.test.ts's; this case owns what Observe
  // lists for each session and that retiring a task's cards closes them.
  it("says what the studio line and Observe read of a task's threads, and that retiring its cards closes them", () => {
    const { tasks, make } = fixture();
    const cards = make();
    const id = studioCard(cards);
    const gm = cards.addGmCard({
      title: "Ship the meter fix?",
      body: "<p>It is ready.</p>",
      actions: [{ id: "ship", label: "Ship", default: true }],
    });
    expect(cards.observeThreads("t1")).toEqual([]);

    const asked = cards.addMessage(id, "person", "Why watts?");
    cards.addMessage(gm, "person", "Is it tested?");
    cards.replyFromHelper("t1", { cardId: id, text: "Watts fit.", answersMessage: asked.id });
    expect(cards.threadFact("t1")).toContain("last from helper");
    expect(
      cards.observeThreads("t1").map(({ cardId, title, messages }) => ({
        cardId,
        title,
        lines: messages.map((line) => [line.who, line.text]),
      })),
    ).toEqual([
      {
        cardId: id,
        title: "The meter reads in watts",
        lines: [
          ["person", "Why watts?"],
          ["helper", "Watts fit."],
        ],
      },
    ]);
    expect(cards.observeThreads(GM_SESSION_ID).map((thread) => thread.cardId)).toEqual([gm]);
    cards.addMessage(id, "person", "And for the panel?");
    tasks.close("t1", { status: "done", reason: "finished", actor: "host" });
    expect(cards.answerOwed(id)).toBe(true);
    cards.retireTaskCards("t1", "finished");
    expect(cards.owed(id)).toBe("closed");
    expect(cards.answerOwed(id)).toBe(false);
    cards.dispose();
  });

  // When the GM owes an answer and that its closing words leave the
  // wait are cardThreads.test.ts's facts; this case owns the words it keeps.
  it("writes the GM's closing words trimmed, and never blank words", () => {
    const { make } = fixture();
    const cards = make();
    const gm = cards.addGmCard({
      title: "Ship the meter fix?",
      body: "<p>It is ready.</p>",
      actions: [{ id: "ship", label: "Ship", default: true }],
    });
    cards.addMessage(gm, "person", "Is it tested?");
    expect(cards.recordGmThreadAnswer(gm, "   ")).toBe(false);
    expect(cards.messages(gm).map((line) => line.who)).toEqual(["person"]);
    expect(cards.recordGmThreadAnswer(gm, "  I asked the helper.  ")).toBe(true);
    expect(cards.messages(gm).map((line) => [line.who, line.text])).toEqual([
      ["person", "Is it tested?"],
      ["gm", "I asked the helper."],
    ]);
    cards.dispose();
  });
});
