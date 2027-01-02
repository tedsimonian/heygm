import { CardStore } from "../../../src/core/storage/cardStore";
import { openDatabase } from "../../../src/core/storage/db";
import type { HomeRead } from "../browserFreshHome";

const CARD_ID = "gm-thread-card";

type Input = { title: string; actions: { id: string; label: string; default?: true }[] };

/** The card's thread, empty until the person replies, read when the card shows. */
export const asked: HomeRead[] = [["gm:cards:thread", [CARD_ID]]];

/**
 * The GM's own decision about how to phrase the welcome, with a
 * setting in its body, as the GM's turn writes it (cards as
 * threads, phase 2): the person answers it in its reply row.
 */
export default function seed(userDataDir: string, { title, actions }: Input): void {
  const db = openDatabase(userDataDir);
  try {
    new CardStore(db).upsert({
      id: CARD_ID,
      author: "gm",
      meta: "gm",
      priority: 30,
      title,
      body: '<p>Lead with the caption, not the chips.</p><p>The chips are still there; they just are not the first thing you read.</p><label for="tone">Tone</label><input id="tone" name="tone" value="calm">',
      status: "ready",
      createdAt: Date.now(),
      actions,
    });
  } finally {
    db.close();
  }
}
