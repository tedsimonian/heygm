import type { CardMessage, CardMessageWho, CardThread } from "@shared/cards";
import { startedLineWords } from "@shared/threadLines";

export type StartedLineCards = {
  thread(cardId: string): CardThread;
  addMessage(cardId: string, who: CardMessageWho, text: string): CardMessage;
};

/** What the line's writing answers: its words, and the person's reply it was written under. */
export type StartedLine = { text: string; reply?: CardMessage };

/**
 * The GM started work from the person's reply under a card
 * (`spawn_helper`'s `from_card`): the app writes a line in that card's
 * thread naming the task, on an open card, an ended one still on the
 * stack, or one already closed. The one fact the host checks is its own:
 * the thread holds a reply from the person. Answers what it did, in words
 * for the GM's tool result, and the person's reply it wrote the
 * line under: the line the action's message was saved as when it was typed
 * under this card (`typedLine`), else his newest there,
 * as on a helper's card, whose replies open no message.
 */
export function writeStartedLine(
  cards: StartedLineCards,
  cardId: string,
  task: { key: string },
  queued: boolean,
  typedLine?: number,
): StartedLine {
  const id = cardId.trim();
  const person = cards.thread(id).messages.filter((message) => message.who === "person");
  const reply =
    (typedLine !== undefined ? person.find((message) => message.id === typedLine) : undefined) ??
    person.at(-1);
  if (!reply)
    return { text: ` No line was written under card ${id}: the user has not replied under it.` };
  cards.addMessage(id, "host", startedLineWords(task.key, queued));
  return { text: ` The app wrote a line under card ${id} naming ${task.key}.`, reply };
}
