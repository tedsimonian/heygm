import type { CardAction } from "@shared/cards";
import { CardStore } from "../../../src/core/storage/cardStore";
import { openDatabase } from "../../../src/core/storage/db";
import type { HomeRead } from "../browserFreshHome";

type Input = { cardId: string; title: string; body: string; actions: CardAction[] };

export const asked: HomeRead[] = [["gm:cards:thread", ["card-question-send"]]];

/** One GM card that takes replies, its body asking three questions. */
export default function seed(userDataDir: string, { cardId, title, body, actions }: Input): void {
  const db = openDatabase(userDataDir);
  try {
    new CardStore(db).upsert({
      id: cardId,
      title,
      author: "gm",
      priority: 50,
      meta: "gm",
      body,
      status: "ready",
      createdAt: Date.now(),
      actions,
    });
  } finally {
    db.close();
  }
}
