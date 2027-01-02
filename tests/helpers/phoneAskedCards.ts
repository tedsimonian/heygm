import type { Core } from "@core/index";
import { resolveGmCardId } from "@core/pi/cardTool";
import { seedTask } from "@core/tasks/seedTask";

// The person's message the asked card is about: long and in paragraphs,
// as a real message can be, so the phone shows its start and opens the rest on request.
const PHONE_ASKED_MESSAGE = [
  "did something change about how we order the cards in the stack? this morning a card I had replied under jumped behind two newer notes, and then the merge card for the footer fix showed up first.",
  "could you check what changed in the last few days, and whether the order is still the one we agreed on?",
  "if it is a regression, please fix it, but keep minimize as it is.",
].join("\n\n");

/** A card about a long message of the person's, which the phone draws as its "You asked" line. */
export function raiseAskedCard(core: Core) {
  const ask = core.services.tasks.capture.openAsk({
    id: "phone-ask",
    text: PHONE_ASKED_MESSAGE,
  });
  const title = "The stack keeps a card you replied under in its place";
  // The GM's answer is its own question record, which the
  // message attached to; the card reads its line there.
  const asked = core.services.tasks.capture.fileQuestion({
    id: "phone-asked",
    title,
    outcome: "The stack keeps a card you replied under in its place.",
    cardId: resolveGmCardId("phone-asked-card"),
  });
  core.services.tasks.capture.attachAsk(ask.id, asked.id, "tool:emit_card", true);
  core.services.tasks.capture.closeAsk(ask.id, "closed");
  core.services.supervisor.addGmCard({
    id: "phone-asked-card",
    title,
    body: "<p>Nothing else about the order changed.</p>",
    actions: [],
  });
  return { title, words: PHONE_ASKED_MESSAGE };
}

/**
 * Issue #618: a replied card whose source stays open on the stack and a chose card whose
 * source is closed (past card), so the phone tests tapping both to open their source card.
 */
export async function raiseAskedOriginCards(core: Core) {
  const cards = core.services.supervisor.cards;
  const tasks = core.services.tasks;

  const openSourceTitle = "Release notes draft is ready";
  const openSourceId = core.services.supervisor.addGmCard({
    id: "phone-origin-reply-source",
    title: openSourceTitle,
    body: "<p>Review the release notes draft and reply with any edits.</p>",
    actions: [],
  });
  cards.closeOut({ kind: "gm" }, "turn-end");
  const replyWords = "update this with the new keyboard section";
  const replyLine = cards.addMessage(openSourceId, "person", replyWords);
  const replyTitle = "Updated the release notes draft";
  const replyTask = seedTask(tasks, {
    id: "phone-origin-reply-task",
    title: replyTitle,
    status: "completed",
  });
  tasks.capture.openAsk({
    id: "phone-origin-reply-ask",
    text: replyWords,
    typedUnder: { cardId: openSourceId, line: replyLine.id },
  });
  tasks.capture.attachAsk("phone-origin-reply-ask", replyTask.id, "tool:spawn_helper", true);
  tasks.capture.closeAsk("phone-origin-reply-ask", "closed");
  tasks.capture.recordStartedFromCard(replyTask.id, {
    cardId: openSourceId,
    reply: replyLine.id,
  });
  cards.emitHelperCard(
    replyTask.id,
    {
      id: "phone-origin-reply-card",
      title: replyTitle,
      body: "<p>Added the keyboard section to the release notes draft.</p>",
      actions: [],
    },
    replyTask.title,
  );
  cards.closeOut({ kind: "helper", taskId: replyTask.id }, "idle");

  const closedSourceTitle = "Plan for clearer cards";
  const closedSourceId = core.services.supervisor.addGmCard({
    id: "phone-origin-chose-source",
    title: closedSourceTitle,
    body: "<p>Pick the improvements you want filed.</p>",
    actions: [{ id: "file", label: "File the picked improvements", default: true }],
  });
  cards.closeOut({ kind: "gm" }, "turn-end");
  await core.dispatch("gm:cards:act", [closedSourceId, "file", "chrome"]);
  if (!(await core.dispatch("gm:cards:past", [closedSourceId]))) {
    throw new Error(`Chose source card ${closedSourceId} did not end as a past card`);
  }
  const choseTitle = "Filed the picked card improvements";
  const choseTask = seedTask(tasks, {
    id: "phone-origin-chose-task",
    title: choseTitle,
    status: "completed",
  });
  tasks.capture.saveOrigin(choseTask.id, {
    kind: "chose",
    cardId: closedSourceId,
    card: closedSourceTitle,
    choice: "File the picked improvements",
    written: "start them later, not now",
  });
  cards.emitHelperCard(
    choseTask.id,
    {
      id: "phone-origin-chose-card",
      title: choseTitle,
      body: "<p>Filed the selected improvements.</p>",
      actions: [],
    },
    choseTask.title,
  );
  cards.closeOut({ kind: "helper", taskId: choseTask.id }, "idle");
  cards.flushBroadcast();
  return { replyTitle, openSourceTitle, choseTitle, closedSourceTitle };
}
