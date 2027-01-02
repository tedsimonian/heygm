import { CardStore } from "../../../src/core/storage/cardStore";
import { openDatabase } from "../../../src/core/storage/db";
import type { HomeRead } from "../browserFreshHome";

const CARD_ID = "thread-fold";

type Input = { title: string };

/** The card's thread, read when the card shows. */
export const asked: HomeRead[] = [["gm:cards:thread", [CARD_ID]]];

/**
 * The GM's decision with a short thread under it, as the person's
 * reply and the GM's answer leave it: the thread opens beside the
 * card in a wide window.
 */
export default function seed(userDataDir: string, { title }: Input): void {
  const db = openDatabase(userDataDir);
  try {
    const cards = new CardStore(db);
    cards.upsert({
      id: CARD_ID,
      author: "gm",
      meta: "gm",
      priority: 30,
      title,
      body: "<p>Ship the login fix on Tuesday, or wait a week so billing lands with it.</p>",
      status: "ready",
      createdAt: Date.now(),
      actions: [
        { id: "later", label: "Save for later", variant: "secondary" },
        { id: "go", label: "Approve", variant: "primary", default: true },
      ],
    });
    cards.appendMessage({ cardId: CARD_ID, who: "person", text: "Keep them together." });
    cards.appendMessage({ cardId: CARD_ID, who: "gm", text: "Kept beside it." });
  } finally {
    db.close();
  }
}
