import type { CardAction } from "@shared/cards";
import { CardStore } from "../../../src/core/storage/cardStore";
import { openDatabase } from "../../../src/core/storage/db";
import type { HomeRead } from "../browserFreshHome";

const CARD_ID = "harbour";

/** The card's thread, read when it shows. */
export const asked: HomeRead[] = [["gm:cards:thread", [CARD_ID]]];

/** What the test reads back: the card's title, its body and its one button. */
type Input = { title: string; body: string; actions: CardAction[] };

/** The GM's own ready card, as the GM's computer holds it. */
export default function seed(userDataDir: string, { title, body, actions }: Input): void {
  const db = openDatabase(userDataDir);
  try {
    new CardStore(db).upsert({
      id: CARD_ID,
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
