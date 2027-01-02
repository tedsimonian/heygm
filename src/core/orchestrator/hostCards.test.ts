import type { Card } from "@shared/cards";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { setup } from "../../../tests/helpers/cardServiceHarness";

describe("CardService", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("applies the same short-note rule to host cards and their revisions", () => {
    const { make } = setup();
    const cards = make();
    const hostCard: Card = {
      id: "card-host-width",
      author: "host",
      priority: 0,
      title: "A short notice",
      meta: "",
      body: "<p>All set.</p>",
      actions: [],
      status: "ready",
      createdAt: 1000,
    };
    cards.put(hostCard);
    expect(cards.get(hostCard.id)?.width).toBe("regular");
    cards.put({ ...hostCard, body: `<p>${"x".repeat(600)}</p>` });
    expect(cards.get(hostCard.id)?.width).toBeUndefined();
    cards.put({ ...hostCard, body: '<svg viewBox="0 0 750 40"></svg>' });
    expect(cards.get(hostCard.id)?.width).toBeUndefined();
    cards.put(hostCard);
    expect(cards.get(hostCard.id)?.width).toBe("regular");
    expect(make().stored(hostCard.id)?.width).toBe("regular");
  });

  it("files an operation row for a host decision with no task, and drops it when the card goes", () => {
    const { tasks, make } = setup();
    const cards = make();
    cards.hostCards.raiseHostCard({
      id: "card-consent",
      title: "Add the plugin?",
      meta: "gm",
      body: "<p>It asks to read your tasks.</p>",
      actions: [{ id: "add", label: "Add it", variant: "primary" }],
    });
    expect(tasks.capture.openCardTaskFor("card-consent")?.kind).toBe("operation");

    cards.hostCards.withdrawHostCard("card-consent", "gone");
    expect(cards.has("card-consent")).toBe(false);
    expect(tasks.capture.openCardTaskFor("card-consent")).toBeUndefined();
  });

  it("files each paused-seat card's operation row, gated on the card, and drops it when the card leaves (W1 S9)", () => {
    const { tasks, make } = setup();
    const cards = make();
    const gatedOn = (id: string) => {
      const row = tasks.capture.openCardTaskFor(id);
      expect(row?.kind).toBe("operation");
      expect(row?.gate).toEqual({ kind: "person", ref: id });
    };
    cards.hostCards.addGmPauseCard({
      pause: "refused",
      body: "Claude is not answering your GM right now.",
      accountId: "acct_claude",
      providerName: "Claude",
    });
    cards.hostCards.addGmPauseCard({
      pause: "signed_out",
      body: "Claude needs you to sign in again.",
      accountId: "acct_claude",
      providerName: "Claude",
    });
    cards.hostCards.addGmPauseCard({
      pause: "no_headroom",
      body: "Move?",
      providerName: "Claude",
      move: { providerId: "openai-codex", providerName: "Codex" },
    });
    cards.hostCards.addGmMoveBackCard({
      providerId: "anthropic-claude",
      providerName: "Claude",
      body: "Claude can serve your GM again.",
    });
    const ids = [
      "card-gm-refused",
      "card-gm-no-headroom",
      "card-gm-flagship-move",
      "card-gm-move-back",
    ];
    for (const id of ids) gatedOn(id);
    expect(cards.get("card-gm-no-headroom")?.title).toBe("Your GM needs you to sign in again");

    // The pause is over: its three cards and their rows go; the way back's card stays.
    cards.hostCards.withdrawGmPauseCards("serves again");
    for (const id of ids.slice(0, 3)) {
      expect(cards.has(id)).toBe(false);
      expect(tasks.capture.openCardTaskFor(id)).toBeUndefined();
    }
    gatedOn("card-gm-move-back");
    cards.hostCards.withdrawHostCard("card-gm-move-back", "moved");
    expect(tasks.capture.openCardTaskFor("card-gm-move-back")).toBeUndefined();
  });

  // The design skill's footer rule: the card's one primary is its default,
  // drawn at the right edge, so ⌘1 finds it.
  it("marks each paused-seat card's one primary as its default", () => {
    const { make } = setup();
    const cards = make();
    cards.hostCards.addGmPauseCard({
      pause: "refused",
      body: "Claude is not answering your GM right now.",
      accountId: "acct_claude",
      providerName: "Claude",
    });
    cards.hostCards.addGmPauseCard({
      pause: "signed_out",
      body: "Move?",
      accountId: "acct_claude",
      providerName: "Claude",
      move: { providerId: "openai-codex", providerName: "Codex" },
    });
    cards.hostCards.addGmPauseCard({
      pause: "no_headroom",
      body: "Out.",
      providerName: "Codex",
    });
    const defaults = (id: string) =>
      cards
        .get(id)
        ?.actions.filter((action) => action.default)
        .map((action) => [action.id, action.variant]);
    expect(defaults("card-gm-refused")).toEqual([["try-again", "primary"]]);
    expect(defaults("card-gm-flagship-move")).toEqual([["move-flagship", "primary"]]);
    expect(defaults("card-gm-no-headroom")).toEqual([["open-settings", "primary"]]);
  });

  it("revises a paused-seat card in place when its words change, and never re-raises a dismissed one on revise (review S3)", () => {
    const { tasks, make } = setup();
    const cards = make();
    cards.hostCards.addGmPauseCard({
      pause: "no_headroom",
      body: "Out.",
      providerName: "Codex",
    });
    const row = tasks.capture.openCardTaskFor("card-gm-no-headroom");
    cards.hostCards.addGmPauseCard({
      pause: "signed_out",
      body: "Personal needs you to sign in again.",
      accountId: "acct",
      providerName: "Codex",
    });
    const revised = cards.get("card-gm-no-headroom");
    expect(revised?.title).toBe("Your GM needs you to sign in again");
    expect(revised?.actions.map((action) => action.id)).toEqual(["sign-in"]);
    // One question, revised: its row is the same row.
    expect(tasks.capture.openCardTaskFor("card-gm-no-headroom")?.id).toBe(row?.id);

    cards.hostCards.withdrawGmPauseCards("dismissed");
    cards.hostCards.addGmPauseCard(
      { pause: "no_headroom", body: "Out.", providerName: "Codex" },
      { reviseOnly: true },
    );
    expect(cards.has("card-gm-no-headroom")).toBe(false);
  });

  // Intent: The move-back offer declares Move back as its
  // primary default and Stay on <current provider> as its declines choice.
  it("gives the move-back card both Move back and Stay on the current provider", () => {
    const { make } = setup();
    const cards = make();
    cards.hostCards.addGmMoveBackCard({
      providerId: "openai-codex",
      providerName: "Codex",
      currentProviderName: "Claude",
      body: "Codex can serve your GM again. Your GM stays on Claude until you choose.",
    });
    const card = cards.get("card-gm-move-back");
    expect(card?.title).toBe("Move your GM back to Codex?");
    expect(card?.actions).toEqual([
      {
        id: "move-flagship",
        label: "Move back to Codex",
        variant: "primary",
        default: true,
        effect: { kind: "host", op: "move-flagship", arg: "openai-codex" },
      },
      {
        id: "decline-move-back",
        label: "Stay on Claude",
        variant: "secondary",
        declines: true,
        effect: { kind: "host", op: "decline-move-back" },
      },
    ]);

    cards.hostCards.withdrawHostCard("card-gm-move-back", "done");
    cards.hostCards.addGmMoveBackCard({
      providerId: "openai-codex",
      providerName: "Codex",
      body: "Codex can serve your GM again.",
    });
    expect(cards.get("card-gm-move-back")?.actions[1]?.label).toBe("Stay on current provider");
  });
});
