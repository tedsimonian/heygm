import { onStage } from "@shared/cards";
import { describe, expect, it, vi } from "vitest";
import {
  fakeHelper,
  fakeStudioTimersEachTest,
  intentOf,
  setup,
  syncCardId,
  tick,
} from "../../../tests/helpers/studioHarness";

/**
 * Intent: the approved /feedback plan's intake under a card - a reply that
 * starts with /feedback on a helper's card reaches the GM as a
 * feedback request about that card, stays in the card's thread, and never
 * reaches the card's helper (docs/feedback.md, "Where it starts").
 */
fakeStudioTimersEachTest();

describe("a /feedback reply under a helper's card", () => {
  async function helperCard() {
    const helper = fakeHelper();
    const harness = setup(helper);
    const heard = vi.fn();
    harness.supervisor.setGmHooks({
      notifyOp: vi.fn(),
      retryConverse: vi.fn(),
      converseAboutCard: heard,
    });
    await harness.supervisor.intake.commission({
      title: "Choose a release date",
      intent: intentOf("investigate and ask"),
    });
    await tick();
    const cardId =
      syncCardId(
        harness.specs[0]?.onCard?.({
          title: "Choose a release date",
          body: "<p>Friday leaves a day for the checks.</p>",
          actions: [
            { id: "friday", label: "Friday", default: true },
            { id: "monday", label: "Monday" },
          ],
        }),
      ) ?? "";
    harness.specs[0]?.onReport?.("Intent: the card is up for the user.");
    helper.finishPrompt();
    await tick();
    const shown = harness.cards().find((card) => card.id === cardId);
    expect(shown && onStage(shown)).toBe(true);
    return { helper, harness, heard, cardId, prompts: helper.promptCalls.length };
  }

  it("goes to the GM and stays in the thread, never to the helper", async () => {
    const { helper, harness, heard, cardId, prompts } = await helperCard();
    const typed = "/feedback the card's buttons jumped while I read it";
    const thread = harness.supervisor.cardActions.replyToCard(cardId, typed);
    await tick();
    expect(heard).toHaveBeenCalledTimes(1);
    expect(heard.mock.calls[0]?.[0]).toBe(cardId);
    expect(thread.messages.at(-1)).toMatchObject({ who: "person", text: typed });
    expect(helper.promptCalls).toHaveLength(prompts);
    expect(helper.steer).not.toHaveBeenCalled();
    // Nobody on the card owes the /feedback line an answer: the card does not
    // wait on its author, so no nudge or whose-turn sort asks the helper.
    expect(harness.supervisor.cards.owed(cardId)).toBe("none");
    expect(harness.cards().find((card) => card.id === cardId)?.awaiting).toBeUndefined();
  });

  it("leaves the question the helper already owes as the one it answers", async () => {
    const { harness, cardId } = await helperCard();
    const thread = harness.supervisor.cardActions.replyToCard(cardId, "why not Monday?");
    const asked = thread.messages.at(-1)?.id ?? 0;
    await tick();
    harness.supervisor.cardActions.replyToCard(cardId, "/feedback the card scrolled away");
    await tick();
    expect(harness.supervisor.cards.owed(cardId)).toBe("author");
    // The helper answers the question it was asked, not the /feedback line.
    expect(
      harness.specs[0]?.onReply?.({
        cardId,
        text: "Monday leaves no day for the checks.",
        answersMessage: asked,
      }),
    ).toContain(`It answers the user's message ${asked}.`);
    // That answer ends the hold: nothing keeps nudging the helper.
    expect(harness.supervisor.cards.owed(cardId)).not.toBe("author");
  });

  it("leaves an ordinary reply with the card's helper", async () => {
    const { helper, heard, harness, cardId, prompts } = await helperCard();
    harness.supervisor.cardActions.replyToCard(cardId, "why not Monday?");
    await tick();
    expect(heard).not.toHaveBeenCalled();
    expect(helper.promptCalls.length).toBeGreaterThan(prompts);
    expect(harness.supervisor.cards.owed(cardId)).toBe("author");
  });
});
