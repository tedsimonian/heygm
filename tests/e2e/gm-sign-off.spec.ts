import { expect, test } from "@playwright/test";
import { ANSWER_MISSING_OPENING } from "../../src/core/orchestrator/personWakes";
import { scratchDir } from "../helpers/scratchDirs";
import { launchApp } from "./launch";
import { REACT_PROMPT_MARKER } from "./mockProvider";
import { promptInput } from "./prompt";
import { latestServedTurn } from "./providerRequest";
import {
  GM_SIGN_OFF_ANSWER,
  GM_SIGN_OFF_CARD_TITLE,
  GM_SIGN_OFF_PERSON_LINE,
  GM_SIGN_OFF_PROMPT_MARKER,
  gmSignOff,
} from "./scenarios/gmSignOff";
import { cardReply, closeEndedCard, expectCardSeen, expectEndedCard, shownCard } from "./stack";
import { waitForGmIdle } from "./studio";

/**
 * Saying you are done under the GM's own card answers the message it
 * was shown for (the person's "figure out why it didn't
 * count the earlier card interactions as answer to my message"). Before, the
 * GM could only withdraw its card, and the app then told the person
 * it had not answered that message. The test launches its own app, so it
 * owns every prerequisite. The real GM turn, card thread, answer
 * delivery and window run; the mock provider supplies only the model's words.
 */
test("the GM's signed-off line under its own card ends it and answers the message it was shown for", async () => {
  const launched = await launchApp({
    withMockProvider: true,
    scenarios: [gmSignOff],
    userDataDir: scratchDir("heygm-gm-sign-off-"),
  });
  const { page } = launched;
  const say = async (text: string) => {
    await promptInput(page).fill(text);
    await promptInput(page).press("Enter");
  };
  try {
    await say(`${GM_SIGN_OFF_PROMPT_MARKER}?`);
    await expect(shownCard(page, GM_SIGN_OFF_CARD_TITLE)).toBeVisible({ timeout: 30_000 });
    const card = (await page.evaluate(() => window.heygm.cards.list())).find(
      (entry) => entry.title === GM_SIGN_OFF_CARD_TITLE,
    );
    if (!card) throw new Error("the answering card never reached the stack");
    await waitForGmIdle(page);
    // The card stays up, ended, only for a person who had seen it; on a slow
    // Mac the GM's sign-off can land before the window records the
    // sighting.
    await expectCardSeen(page, GM_SIGN_OFF_CARD_TITLE);
    await page.screenshot({ path: test.info().outputPath("gm-sign-off-before.png") });

    const box = cardReply(page).field;
    await box.click();
    await box.fill(GM_SIGN_OFF_PERSON_LINE);
    await cardReply(page).send.click();

    // The GM's mark ends the card the person was reading: it stays,
    // ended, with one Close, as a helper's signed-off answer does.
    await expectEndedCard(page, GM_SIGN_OFF_CARD_TITLE);
    await page.screenshot({ path: test.info().outputPath("gm-sign-off-after.png") });

    // The mark on a line naming another message was refused and wrote
    // nothing; only the signed-off answer stands under the person's line.
    const thread = await page.evaluate((id) => window.heygm.cards.thread(id), card.id);
    expect(thread.messages.map((line) => [line.who, line.text])).toEqual([
      ["person", GM_SIGN_OFF_PERSON_LINE],
      ["gm", GM_SIGN_OFF_ANSWER],
    ]);

    // A message the mock answers with a reaction: every earlier turn, and
    // any retry or notice their endings raise, has finished first.
    await say(`${REACT_PROMPT_MARKER}: thanks`);
    await waitForGmIdle(page);
    const cards = await page.evaluate(() => window.heygm.cards.list());
    expect(cards.filter((entry) => entry.id.startsWith("card-ask-"))).toEqual([]);
    const retries = (launched.mockProvider?.requestBodies() ?? []).filter((body) =>
      latestServedTurn(body)?.segments.some((segment) =>
        segment.body.includes(ANSWER_MISSING_OPENING),
      ),
    );
    expect(retries).toEqual([]);
    await test.info().attach("signed-off-thread", {
      body: JSON.stringify({ card, thread: thread.messages, cards }, null, 2),
      contentType: "application/json",
    });

    await closeEndedCard(page, GM_SIGN_OFF_CARD_TITLE);
  } finally {
    await launched.close();
  }
});
