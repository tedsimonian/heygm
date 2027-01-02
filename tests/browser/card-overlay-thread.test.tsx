import { POINT_AT } from "@shared/cardNotes";
import { CARD_OVERLAY_ATTRIBUTE } from "@shared/cardOverlay";
import type { CardMessage } from "@shared/cards";
import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { fakeBridge } from "./bridge";
import { draftStandIn, seededHome } from "./freshHome";
import { answerStack, inShown, SHOWN_ENTRY, stageAtRest } from "./stack";
import { openWindow } from "./window";

/**
 * A reply sent through a card in the card overlay shows in the card's thread
 * (docs/card-overlay.md, "The panel"). The person: "the chat thread on cards
 * don't show when i reply through the card in the overlay". The overlay's
 * narrow panel holds a card's thread in place, behind the card's `card` ·
 * `thread · N` control, which stayed on the card after a reply. Escape still
 * sends the overlay away with the card waiting, answering nothing.
 */

const TITLES = ["Merge the login fix", "Turn on nightly backups"];
const CARD_ID = "stays-1";
/** The panel's width (`OVERLAY_WIDTH`, src/shared/cardOverlay.ts) and a laptop display's work area. */
const PANEL = { width: 592, height: 945 };
const REPLY = "Wait until the billing change is in.";
const ANSWER = "Holding it until billing merges.";

const shownMessages = () =>
  [...document.querySelectorAll<HTMLElement>(`${SHOWN_ENTRY} [data-thread-message]`)].map(
    (line) => line.textContent ?? "",
  );

test("a reply in the overlay shows in the card's thread, and so does its answer", async () => {
  const home = await seededHome({ titles: TITLES });
  const bridge = fakeBridge(home);
  answerStack(bridge, home);
  // The core keeps the person's words on the card's thread and answers the thread as it stands.
  const person: CardMessage = { id: 1, cardId: CARD_ID, who: "person", text: REPLY, at: 1 };
  const answer: CardMessage = { id: 2, cardId: CARD_ID, who: "gm", text: ANSWER, at: 2 };
  bridge.answer("gm:cards:reply", () => ({ cardId: CARD_ID, messages: [person] }));
  bridge.answer("gm:cards:draft", draftStandIn([]).change);
  bridge.answer("gm:overlay:start", { cardId: null });
  bridge.answer("gm:overlay:ready", { ok: true });
  bridge.answer("gm:overlay:pointer", { ok: true });
  bridge.answer("gm:overlay:wide", { ok: true });
  bridge.answer("gm:overlay:hide", { ok: true });
  document.documentElement.setAttribute(CARD_OVERLAY_ATTRIBUTE, "");
  await page.viewport(PANEL.width, PANEL.height);
  await openWindow(bridge);
  await expect.element(page.getByRole("region", { name: TITLES[0], exact: true })).toBeVisible();
  await stageAtRest();

  // Section: the reply sent from the card's field shows in its thread at once.
  const field = inShown("[data-card-reply] textarea");
  await userEvent.click(field);
  await userEvent.keyboard(REPLY);
  await userEvent.keyboard("{Enter}");
  await expect.poll(() => bridge.requests("gm:cards:reply").length).toBe(1);
  await expect.poll(shownMessages).toEqual([expect.stringContaining(REPLY)]);
  await expect.element(page.getByRole("button", { name: "thread · 1", exact: true })).toBeVisible();

  // Section: Point at in the card's head shows the card first, whose body it points at (the
  // person's ask, an earlier task, Point at in the head in every state), and turns on.
  const pointAt = page.getByRole("button", { name: POINT_AT, exact: true });
  await userEvent.click(pointAt);
  await expect.element(pointAt).toHaveAttribute("aria-pressed", "true");
  await expect.poll(shownMessages).toEqual([]);
  expect(inShown("[data-thread-segments]").getAttribute("data-thread-segments")).toBe("card");
  await userEvent.click(pointAt);
  await expect.element(pointAt).toHaveAttribute("aria-pressed", "false");
  await userEvent.click(page.getByRole("button", { name: "thread · 1", exact: true }));
  await expect.poll(shownMessages).toEqual([expect.stringContaining(REPLY)]);

  // Section: back on the card, the author's answer brings the thread into view again.
  await userEvent.click(page.getByRole("button", { name: "card", exact: true }));
  await expect.poll(shownMessages).toEqual([]);
  bridge.push("gm:cards:thread", { cardId: CARD_ID, messages: [person, answer] });
  await expect
    .poll(shownMessages)
    .toEqual([expect.stringContaining(REPLY), expect.stringContaining(ANSWER)]);

  // Section: Escape, once out of the field, sends the overlay away with the card still waiting.
  await stageAtRest();
  expect(bridge.requests("gm:overlay:hide")).toEqual([]);
  await userEvent.keyboard("{Escape}");
  await userEvent.keyboard("{Escape}");
  await expect.poll(() => bridge.requests("gm:overlay:hide").length).toBe(1);
  expect(bridge.requests("gm:cards:act")).toEqual([]);
  expect([...new Set(bridge.unanswered)]).toEqual([]);
});
